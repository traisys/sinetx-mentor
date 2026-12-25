// Verifies the real SiNETx v0.4.0 application renders under the production CSP,
// runs all 6 self-test diagnostics, switches EN/RU language, collects live
// Dashboard telemetry, runs Network Diagnostics (Ping, Traceroute, DNS, Port
// Check, IP Config, ARP & Routing tables), runs a live dumpcap-tee capture +
// Frame #1 PDML/HEX dissection + Wireshark -Y filters, and exits with zero
// orphan processes.
// Run with: npx.cmd electron scripts/renderer-check.cjs
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const { app, BrowserWindow } = require('electron');

const root = path.resolve(__dirname, '..');
const report = {
  consoleErrors: [],
  rendered: false,
  renderedLength: 0,
  suite: null,
  languageRoundTrip: null,
  dashboard: null,
  ping: null,
  traceroute: null,
  dns: null,
  portCheck: null,
  tables: null,
  scanner: null,
  connections: null,
  wireless: null,
  topology: null,
  httpAnalyzer: null,
  securityReports: null,
  documentationUi: null,
  knowledgeBase: null,
  liveCapture: null,
  inspection: null,
  displayFilterValid: null,
  ok: false
};

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-renderer-check-')));

async function waitForWindow(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const windows = BrowserWindow.getAllWindows();
    if (windows.length > 0) return windows[0];
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The application window did not appear.');
}

app.whenReady().then(async () => {
  require(path.join(root, 'dist-electron', 'main', 'index.cjs'));

  const win = await waitForWindow(20000);

  win.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) report.consoleErrors.push(message);
  });

  await new Promise((resolve) => setTimeout(resolve, 3500));

  const rendered = await win.webContents.executeJavaScript(
    "(() => { const el = document.querySelector('#root'); return el ? el.innerText.length : 0; })()"
  );
  report.renderedLength = rendered;
  report.rendered = rendered > 80;

  // 1. Self-test suite (6 checks).
  const suiteRaw = await win.webContents.executeJavaScript(
    'window.bava.runDiagnosticSuite().then((r) => JSON.stringify(r)).catch((e) => JSON.stringify({ error: String(e) }))'
  );
  report.suite = JSON.parse(suiteRaw);

  // 2. Bilingual EN/RU persistence.
  const langRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const s1 = await window.bava.setLanguage('ru');
      const s2 = await window.bava.getPersistedState();
      const s3 = await window.bava.setLanguage('en');
      return JSON.stringify({ setRu: s1.language, readBackRu: s2.language, restoredEn: s3.language });
    })()
  `);
  report.languageRoundTrip = JSON.parse(langRaw);

  // 3. Dashboard live telemetry.
  const dashRaw = await win.webContents.executeJavaScript(
    'window.bava.getDashboardTelemetry(true).then((d) => JSON.stringify({ interfaces: d.interfaces.length, active: d.activeInterfacesCount, tcpTotal: d.tcpTotal, arpDynamic: d.arpDynamicCount, gateway: d.defaultGateway })).catch((e) => JSON.stringify({ error: String(e) }))'
  );
  report.dashboard = JSON.parse(dashRaw);

  // 4. Network Diagnostics: Ping (127.0.0.1), Traceroute (127.0.0.1), DNS, Port Check, IP/ARP/Routes.
  const diagRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const pingSamples = [];
      let pingDone = false;
      const unsubP = window.bava.onPingEvent((ev) => {
        if (ev.kind === 'sample' && ev.sample) pingSamples.push(ev.sample.status);
        if (ev.kind === 'done') pingDone = true;
      });
      await window.bava.startPing({ host: '127.0.0.1', continuous: false, count: 2 });
      for (let i = 0; i < 40 && !pingDone; i++) await new Promise((r) => setTimeout(r, 150));
      unsubP();

      const traceHops = [];
      let traceDone = false;
      const unsubT = window.bava.onTracerouteEvent((ev) => {
        if (ev.kind === 'hop' && ev.hop) traceHops.push(ev.hop.hop);
        if (ev.kind === 'done') traceDone = true;
      });
      await window.bava.startTraceroute({ host: '127.0.0.1', maxHops: 2, resolveHostnames: false });
      for (let i = 0; i < 40 && !traceDone; i++) await new Promise((r) => setTimeout(r, 150));
      unsubT();

      const dnsRes = await window.bava.runDnsLookup('localhost');
      const portRes = await window.bava.runPortCheck({ host: '127.0.0.1', portsSpec: '1', timeoutMs: 400 });
      const [ipCfg, arpTbl, routeTbl] = await Promise.all([
        window.bava.getIpConfiguration(),
        window.bava.getArpTable(),
        window.bava.getRoutingTable()
      ]);

      return JSON.stringify({
        ping: { count: pingSamples.length, done: pingDone, statuses: pingSamples },
        traceroute: { hops: traceHops, done: traceDone },
        dns: { ok: dnsRes.ok, records: dnsRes.records.length },
        portCheck: { ok: portRes.ok, count: portRes.results.length },
        tables: { ipConfigs: ipCfg.length, arp: arpTbl.length, routes: routeTbl.length }
      });
    })()
  `);
  const diag = JSON.parse(diagRaw);
  report.ping = diag.ping;
  report.traceroute = diag.traceroute;
  report.dns = diag.dns;
  report.portCheck = diag.portCheck;
  report.tables = diag.tables;

  // 4b. Network Scanner: detect subnets, scan local IP, verify SQLite registry + history + CRUD.
  const scanRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const subnets = await window.bava.getLocalSubnets();
      const targetIp = subnets.length > 0 ? subnets[0].ip : '127.0.0.1';
      let completed = false;
      let onlineCount = 0;
      const unsub = window.bava.onScanEvent((ev) => {
        if (ev.kind === 'complete') {
          completed = true;
          onlineCount = ev.historyRecord ? ev.historyRecord.hostsOnline : 0;
        }
      });
      await window.bava.startNetworkScan({ targetRange: targetIp, portProfile: 'none' });
      for (let i = 0; i < 60 && !completed; i++) await new Promise((r) => setTimeout(r, 150));
      unsub();

      const devicesAfterScan = await window.bava.listNetworkDevices();
      const historyAfterScan = await window.bava.listScanHistory();
      const manual = await window.bava.upsertNetworkDevice({
        ip: '192.168.99.99',
        mac: '14:cc:20:00:00:01',
        customName: 'Test Switch',
        deviceType: 'switch',
        notes: 'smoke test',
        isManual: true
      });
      const delRes = await window.bava.deleteNetworkDevice(manual.id);
      return JSON.stringify({
        subnetsCount: subnets.length,
        targetIp,
        completed,
        onlineCount,
        devicesCount: devicesAfterScan.length,
        historyCount: historyAfterScan.length,
        manualVendor: manual.vendor,
        deletedManual: delRes.ok
      });
    })()
  `);
  report.scanner = JSON.parse(scanRaw);

  // 4c. Connection Monitor: live snapshot, app summary, SQLite connection history & clear.
  const connRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const snap = await window.bava.getConnectionsSnapshot(true);
      const historyBefore = await window.bava.listConnectionHistory();
      const cleared = await window.bava.clearConnectionHistory();
      const historyAfter = await window.bava.listConnectionHistory();
      return JSON.stringify({
        totalCount: snap.totalCount,
        tcpCount: snap.tcpCount,
        udpCount: snap.udpCount,
        appsCount: snap.byApplication.length,
        historyBeforeCount: Array.isArray(historyBefore) ? historyBefore.length : -1,
        clearedOk: Boolean(cleared && cleared.ok),
        historyAfterCount: Array.isArray(historyAfter) ? historyAfter.length : -1
      });
    })()
  `);
  report.connections = JSON.parse(connRaw);

  // 4d. Wireless Analyzer & Interactive Network Topology (v0.7.0).
  const v07Raw = await win.webContents.executeJavaScript(`
    (async () => {
      const wifi = await window.bava.scanWirelessNetworks();
      const imported = await window.bava.importTopologyFromScanner();
      const customNode = await window.bava.upsertTopologyNode({
        label: 'Smoke Switch',
        ip: '10.99.0.2',
        mac: '14:cc:20:01:02:03',
        deviceType: 'switch',
        vlan: '99',
        status: 'online',
        x: 320,
        y: 220
      });
      const moved = await window.bava.moveTopologyNode(customNode.id, 360, 250);
      let edgeCreated = false;
      if (imported.nodes.length > 0) {
        const edge = await window.bava.upsertTopologyEdge({
          sourceId: imported.nodes[0].id,
          targetId: customNode.id,
          linkType: 'uplink',
          label: '1G'
        });
        edgeCreated = Boolean(edge && edge.id);
      }
      const laidOut = await window.bava.applyTopologyLayout('radial');
      const deleted = await window.bava.deleteTopologyNode(customNode.id);
      return JSON.stringify({
        wireless: {
          status: wifi.status,
          interfaces: wifi.interfaces.length,
          bssids: wifi.totalBssids,
          ch24: wifi.channelOccupancy24.length
        },
        topology: {
          importedNodes: imported.nodes.length,
          importedEdges: imported.edges.length,
          customVendor: customNode.vendor,
          movedOk: Boolean(moved && moved.ok),
          edgeCreated,
          radialNodes: laidOut.nodes.length,
          deletedOk: Boolean(deleted && deleted.ok)
        }
      });
    })()
  `);
  const v07 = JSON.parse(v07Raw);
  report.wireless = v07.wireless;
  report.topology = v07.topology;

  // 4e. HTTP & API Analyzer (v0.8.0): API client against local test server, SQLite redaction, loopback proxy.
  const localApiServer = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, app: 'SiNETx' }));
  });
  await new Promise((resolve) => localApiServer.listen(0, '127.0.0.1', resolve));
  const localApiPort = localApiServer.address().port;
  const httpRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const apiRes = await window.bava.sendApiRequest({
        method: 'GET',
        url: 'http://127.0.0.1:${localApiPort}/health',
        headers: [{ name: 'Authorization', value: 'Bearer secret-value' }]
      });
      const hist = await window.bava.listApiHistory();
      const authHeader = hist[0]?.requestHeaders?.find((h) => h.name === 'Authorization')?.value || null;
      const cleared = await window.bava.clearApiHistory();
      const pStart = await window.bava.startLocalProxy(18945);
      const pStop = await window.bava.stopLocalProxy();
      return JSON.stringify({
        apiOk: apiRes.ok,
        statusCode: apiRes.statusCode,
        bodyFormat: apiRes.bodyFormat,
        historyCount: hist.length,
        redactedAuth: authHeader,
        clearedOk: Boolean(cleared && cleared.ok),
        proxyStarted: pStart.running,
        proxyPort: pStart.port,
        proxyStopped: !pStop.running
      });
    })()
  `);
  await new Promise((resolve) => localApiServer.close(resolve));
  report.httpAnalyzer = JSON.parse(httpRaw);

  // 4f. Security, History & Technical Reports (v0.9.0) + native Electron printToPDF smoke check.
  const secRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const audit = await window.bava.runSecurityAudit();
      const bundle = await window.bava.getTechnicalReportBundle();
      let statusUpdated = true;
      if (audit.events.length > 0) {
        const res = await window.bava.setSecurityEventStatus(audit.events[0].id, 'acknowledged');
        statusUpdated = Boolean(res && res.ok);
      }
      const cleared = await window.bava.clearSecurityEvents(false);
      return JSON.stringify({
        score: audit.score,
        eventsCount: audit.events.length,
        bundleSchema: bundle.schema,
        statusUpdated,
        clearedOk: Boolean(cleared && cleared.ok)
      });
    })()
  `);
  const secResult = JSON.parse(secRaw);

  // Verify real native Electron printToPDF works inside a sandboxed hidden window.
  const pdfWin = new BrowserWindow({
    show: false,
    width: 800,
    height: 1000,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await pdfWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<html><body><h1>SiNETx PDF Check</h1></body></html>'));
  const pdfBuf = await pdfWin.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
  pdfWin.destroy();
  secResult.pdfOk = pdfBuf.subarray(0, 5).toString('ascii') === '%PDF-' && pdfBuf.byteLength > 500;
  secResult.pdfBytes = pdfBuf.byteLength;
  report.securityReports = secResult;

  // 4g. Built-in Documentation & Contextual `?` Help button check (v1.1.0).
  const docUiRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const helpBtn = document.querySelector('button[aria-label*="documentation"], button[aria-label*="документацию"]');
      const langRuBtn = document.querySelector('button[aria-label="Русский"]');
      const langEnBtn = document.querySelector('button[aria-label="English"]');
      if (!helpBtn) return JSON.stringify({ foundHelpBtn: false, hasTopLangToggle: Boolean(langRuBtn && langEnBtn), loadedTextLen: 0 });
      helpBtn.click();
      await new Promise((r) => setTimeout(r, 800));
      const rootText = document.querySelector('#root')?.innerText || '';
      return JSON.stringify({
        foundHelpBtn: true,
        hasTopLangToggle: Boolean(langRuBtn && langEnBtn),
        loadedTextLen: rootText.length,
        hasDocsHeading: rootText.includes('Documentation & Guide') || rootText.includes('Документация и обучение'),
        hasDashboardArticle:
          rootText.includes('Welcome to') ||
          rootText.includes('Добро пожаловать') ||
          rootText.includes('Reading Live Throughput') ||
          rootText.includes('Как читать графики трафика')
      });
    })()
  `);
  report.documentationUi = JSON.parse(docUiRaw);

  // 4h. Network Knowledge Base (v1.2.0): UI navigation + seed list, favorite toggle, custom entry CRUD.
  const kbRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const initial = await window.bava.listKnowledgeEntries();
      const fav = await window.bava.toggleKnowledgeFavorite('kb-net-adapter');
      const created = await window.bava.upsertKnowledgeEntry({
        category: 'dns',
        shell: 'powershell',
        riskLevel: 'read-only',
        titleEn: 'Smoke DNS Check',
        titleRu: 'Проверка DNS',
        summaryEn: 'Smoke test command',
        commandTemplate: 'Resolve-DnsName <domain>',
        tags: ['smoke']
      });
      const afterAdd = await window.bava.listKnowledgeEntries();
      const deleted = await window.bava.deleteKnowledgeEntry(created.id);
      await window.bava.toggleKnowledgeFavorite('kb-net-adapter');

      const navBtns = Array.from(document.querySelectorAll('[role="button"], button'));
      const kbNav = navBtns.find((el) => /Knowledge Hub|Центр знаний|Knowledge Base|База знаний/.test(el.textContent || ''));
      let uiRendered = false;
      if (kbNav) {
        kbNav.click();
        await new Promise((r) => setTimeout(r, 700));
        const tabs = Array.from(document.querySelectorAll('[role="tab"], button'));
        const cmdTab = tabs.find((el) => /Command Library|Библиотека команд/.test(el.textContent || ''));
        if (cmdTab) {
          cmdTab.click();
          await new Promise((r) => setTimeout(r, 700));
        }
        const txt = document.querySelector('#root')?.innerText || '';
        uiRendered = (txt.includes('Network Knowledge Base') || txt.includes('База сетевых знаний')) && txt.includes('Get-NetAdapter');
      }
      return JSON.stringify({
        initialCount: initial.length,
        favToggledTrue: fav.isFavorite,
        createdId: created.id,
        afterAddCount: afterAdd.length,
        deletedOk: Boolean(deleted && deleted.ok),
        uiRendered
      });
    })()
  `);
  report.knowledgeBase = JSON.parse(kbRaw);

  // 4i. Integrated PowerShell Console (v1.3.0): KB -> Console handoff, live streaming execution, SQLite history.
  const consoleRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const status = await window.bava.getConsoleStatus();
      const chunks = [];
      const unsub = window.bava.onConsoleOutput((ev) => {
        if (ev.kind === 'stdout' && ev.text) chunks.push(ev.text);
      });
      const runRes = await window.bava.runConsoleCommand({
        command: 'Write-Output "SiNETx-Console-Live-Привет"',
        shell: 'powershell',
        timeoutSec: 20,
        sourceTitle: 'Renderer Smoke'
      });
      unsub();
      const histBefore = await window.bava.listConsoleHistory();
      await window.bava.clearConsoleHistory();
      const histAfter = await window.bava.listConsoleHistory();

      // Click "Open in Console" button inside currently open KnowledgeBaseView
      const btns = Array.from(document.querySelectorAll('button'));
      const openConsoleBtn = btns.find((b) => /Open in Console|Открыть в консоли/.test(b.textContent || ''));
      let handoffUiOk = false;
      if (openConsoleBtn) {
        openConsoleBtn.click();
        await new Promise((r) => setTimeout(r, 900));
        const txt = document.querySelector('#root')?.innerText || '';
        const textareaVal = document.querySelector('textarea')?.value || '';
        handoffUiOk =
          (txt.includes('PowerShell Console') || txt.includes('Консоль PowerShell')) &&
          textareaVal.length > 3;
      }

      return JSON.stringify({
        psVersion: status.powershellVersion,
        isElevated: status.isElevated,
        runOk: runRes.ok,
        exitCode: runRes.exitCode,
        streamMatched: chunks.join('').includes('SiNETx-Console-Live-Привет'),
        histBeforeCount: histBefore.length,
        histAfterCount: histAfter.length,
        handoffUiOk
      });
    })()
  `);
  report.powershellConsole = JSON.parse(consoleRaw);

  // 4j. Windows Admin & Network Tools Hub (v1.4.0): catalog availability, favorites, custom shortcut CRUD & UI render.
  const winToolsRaw = await win.webContents.executeJavaScript(`
    (async () => {
      const initial = await window.bava.listWindowsTools();
      const fav = await window.bava.toggleWindowsToolFavorite('win-ncpa');
      const created = await window.bava.upsertCustomWindowsTool({
        titleEn: 'Smoke Notepad Tool',
        titleRu: 'Тестовый ярлык',
        category: 'custom',
        targetPath: 'C:\\\\Windows\\\\System32\\\\notepad.exe',
        summaryEn: 'Smoke test custom shortcut',
        tags: ['smoke']
      });
      const afterAdd = await window.bava.listWindowsTools();
      const deleted = await window.bava.deleteCustomWindowsTool(created.id);
      await window.bava.toggleWindowsToolFavorite('win-ncpa');

      const navBtns = Array.from(document.querySelectorAll('[role="button"], button'));
      const wtNav = navBtns.find((el) => /Windows Tools|Инструменты Windows/.test(el.textContent || ''));
      let uiRendered = false;
      if (wtNav) {
        wtNav.click();
        await new Promise((r) => setTimeout(r, 900));
        const txt = document.querySelector('#root')?.innerText || '';
        uiRendered =
          (txt.includes('Windows Admin Tools') || txt.includes('Инструменты Windows')) &&
          txt.includes('ncpa.cpl') &&
          txt.includes('wf.msc');
      }

      return JSON.stringify({
        initialCount: initial.length,
        availableCount: initial.filter((t) => t.available).length,
        dynamicNicCount: initial.filter((t) => t.isDynamicAdapter).length,
        registryCount: initial.filter((t) => Boolean(t.registryKey)).length,
        favToggledTrue: fav.isFavorite,
        createdId: created.id,
        afterAddCount: afterAdd.length,
        deletedOk: Boolean(deleted && deleted.ok),
        uiRendered
      });
    })()
  `);
  report.windowsTools = JSON.parse(winToolsRaw);

  // 5. Packet Analyzer regression check (live dumpcap tee + Frame #1 dissection + -Y filter).
  const envRaw = await win.webContents.executeJavaScript(
    'window.bava.getCaptureEnvironment().then((r) => JSON.stringify(r))'
  );
  const captureEnv = JSON.parse(envRaw);
  const adapters = JSON.parse(
    await win.webContents.executeJavaScript('window.bava.listNetworkAdapters().then((r) => JSON.stringify(r))')
  );
  if (captureEnv.ready && adapters.length > 0) {
    const chosen = adapters.find((a) => a.status === 'Up') || adapters[0];
    const capFlow = JSON.parse(
      await win.webContents.executeJavaScript(`
        (async () => {
          await window.bava.startCapture({
            interfaceId: ${JSON.stringify(chosen.id)},
            adapterLabel: ${JSON.stringify(chosen.friendlyName)}
          });
          await new Promise((r) => setTimeout(r, 3000));
          const stopped = await window.bava.stopCapture();
          let inspection = null;
          let displayFilterValid = null;
          if (stopped.hasCaptureFile && stopped.totalCaptured > 0) {
            const insp = await window.bava.inspectPacket(1);
            inspection = { ok: insp.ok, layerCount: insp.layers.length, byteLength: insp.byteLength };
            displayFilterValid = await window.bava.applyDisplayFilter('frame.number == 1');
            const pcapHttp = await window.bava.extractHttpFromPcap();
            return JSON.stringify({
              liveCapture: { stoppedState: stopped.state, hasCaptureFile: stopped.hasCaptureFile, totalCaptured: stopped.totalCaptured },
              inspection,
              displayFilterValid,
              pcapHttp: { ok: pcapHttp.ok, sourceFile: pcapHttp.sourceFile, httpCount: pcapHttp.httpEntries.length, tlsCount: pcapHttp.tlsEntries.length }
            });
          }
          return JSON.stringify({
            liveCapture: { stoppedState: stopped.state, hasCaptureFile: stopped.hasCaptureFile, totalCaptured: stopped.totalCaptured },
            inspection,
            displayFilterValid,
            pcapHttp: null
          });
        })()
      `)
    );
    report.liveCapture = capFlow.liveCapture;
    report.inspection = capFlow.inspection;
    report.displayFilterValid = capFlow.displayFilterValid;
    report.httpAnalyzer.pcapHttp = capFlow.pcapHttp;
  }

  report.ok =
    report.rendered &&
    Array.isArray(report.suite) &&
    report.suite.length === 6 &&
    report.languageRoundTrip?.readBackRu === 'ru' &&
    Boolean(report.dashboard && report.dashboard.interfaces > 0) &&
    Boolean(report.ping && report.ping.done && report.ping.count === 2) &&
    Boolean(report.traceroute && report.traceroute.done && report.traceroute.hops.length >= 1) &&
    Boolean(report.portCheck && report.portCheck.ok && report.portCheck.count === 1) &&
    Boolean(report.tables && report.tables.ipConfigs > 0 && report.tables.routes > 0) &&
    Boolean(report.scanner && report.scanner.completed && report.scanner.onlineCount >= 1 && report.scanner.historyCount >= 1 && report.scanner.manualVendor === 'TP-Link' && report.scanner.deletedManual) &&
    Boolean(report.connections && report.connections.totalCount > 0 && report.connections.appsCount > 0 && report.connections.historyBeforeCount >= 0 && report.connections.clearedOk && report.connections.historyAfterCount === 0) &&
    Boolean(report.wireless && ['ready', 'no_adapter', 'service_stopped', 'location_denied'].includes(report.wireless.status) && report.wireless.ch24 === 13) &&
    Boolean(report.topology && report.topology.importedNodes >= 1 && report.topology.customVendor === 'TP-Link' && report.topology.movedOk && report.topology.edgeCreated && report.topology.deletedOk) &&
    Boolean(report.httpAnalyzer && report.httpAnalyzer.apiOk && report.httpAnalyzer.statusCode === 200 && report.httpAnalyzer.bodyFormat === 'json' && report.httpAnalyzer.redactedAuth === '[REDACTED]' && report.httpAnalyzer.clearedOk && report.httpAnalyzer.proxyStarted && report.httpAnalyzer.proxyStopped && report.httpAnalyzer.pcapHttp && report.httpAnalyzer.pcapHttp.ok) &&
    Boolean(report.securityReports && report.securityReports.score >= 0 && report.securityReports.score <= 100 && report.securityReports.bundleSchema === 'sinetx/technical-report' && report.securityReports.statusUpdated && report.securityReports.clearedOk && report.securityReports.pdfOk) &&
    Boolean(report.documentationUi && report.documentationUi.foundHelpBtn && report.documentationUi.hasTopLangToggle && report.documentationUi.hasDocsHeading && report.documentationUi.hasDashboardArticle) &&
    Boolean(report.knowledgeBase && report.knowledgeBase.initialCount === 44 && report.knowledgeBase.favToggledTrue && report.knowledgeBase.afterAddCount === 45 && report.knowledgeBase.deletedOk && report.knowledgeBase.uiRendered) &&
    Boolean(report.powershellConsole && report.powershellConsole.runOk && report.powershellConsole.exitCode === 0 && report.powershellConsole.streamMatched && report.powershellConsole.histBeforeCount >= 1 && report.powershellConsole.histAfterCount === 0 && report.powershellConsole.handoffUiOk) &&
    Boolean(report.windowsTools && report.windowsTools.initialCount >= 48 && report.windowsTools.availableCount >= 45 && report.windowsTools.dynamicNicCount >= 1 && report.windowsTools.registryCount >= 15 && report.windowsTools.favToggledTrue && report.windowsTools.afterAddCount === report.windowsTools.initialCount + 1 && report.windowsTools.deletedOk && report.windowsTools.uiRendered) &&
    Boolean(report.liveCapture && report.liveCapture.stoppedState === 'idle' && report.liveCapture.hasCaptureFile) &&
    Boolean(report.inspection && report.inspection.ok && report.inspection.layerCount >= 2) &&
    Boolean(report.displayFilterValid && report.displayFilterValid.ok) &&
    report.consoleErrors.length === 0;

  fs.writeFileSync(path.join(root, '.renderer-check.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  app.exit(report.ok ? 0 : 1);
});
