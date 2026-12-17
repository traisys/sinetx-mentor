import type { SecurityEventRecord, TechnicalReportBundle } from './securityTypes';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Exports structured technical report as pretty-printed JSON (`sinetx/technical-report` v1). */
export function serializeTechnicalReportJson(bundle: TechnicalReportBundle): string {
  return JSON.stringify(bundle, null, 2);
}

/**
 * Exports structured AI-ready incident dataset (`sinetx/incident-dataset` v1)
 * designed for Stage 7a/7b local RAG & LLM fine-tuning corpora.
 */
export function serializeIncidentDatasetJson(
  events: SecurityEventRecord[],
  appVersion: string
): string {
  return JSON.stringify(
    {
      schema: 'sinetx/incident-dataset',
      schemaVersion: 1,
      applicationVersion: appVersion,
      exportedAt: new Date().toISOString(),
      incidentCount: events.length,
      incidents: events.map((ev) => ({
        incidentId: `INC-${ev.id}`,
        fingerprint: ev.fingerprint,
        timestamp: ev.lastSeenAt,
        severity: ev.severity,
        category: ev.category,
        status: ev.status,
        sourceModule: ev.sourceModule,
        affectedEntity: ev.affectedEntity,
        summary: ev.title,
        observations: ev.description,
        remediation: ev.recommendation,
        occurrences: ev.occurrenceCount,
        evidence: ev.evidence
      }))
    },
    null,
    2
  );
}

/** Exports security events as RFC 4180 CSV with UTF-8 BOM for clean Excel opening on Windows. */
export function serializeSecurityEventsCsv(events: SecurityEventRecord[]): string {
  const header = [
    'ID',
    'LastSeenAt',
    'Severity',
    'Category',
    'Status',
    'SourceModule',
    'AffectedEntity',
    'Title',
    'Occurrences',
    'Recommendation'
  ];
  const rows = events.map((ev) =>
    [
      ev.id,
      ev.lastSeenAt,
      ev.severity,
      ev.category,
      ev.status,
      ev.sourceModule,
      ev.affectedEntity,
      ev.title,
      ev.occurrenceCount,
      ev.recommendation
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return `\uFEFF${header.join(',')}\r\n${rows.join('\r\n')}\r\n`;
}

function severityBadgeBg(severity: string): string {
  switch (severity) {
    case 'critical':
      return '#DC2626';
    case 'high':
      return '#EA580C';
    case 'medium':
      return '#D97706';
    case 'low':
      return '#2563EB';
    default:
      return '#64748B';
  }
}

/** Renders a clean, self-contained HTML technical report (also used for native PDF generation). */
export function renderTechnicalReportHtml(bundle: TechnicalReportBundle): string {
  const openCount = bundle.securityEvents.filter((e) => e.status === 'open').length;
  const scoreColor =
    bundle.securityScore >= 80 ? '#16A34A' : bundle.securityScore >= 50 ? '#D97706' : '#DC2626';

  const eventRows =
    bundle.securityEvents.length === 0
      ? '<tr><td colspan="6" style="text-align:center;color:#64748B;padding:16px;">No security anomalies recorded.</td></tr>'
      : bundle.securityEvents
          .map(
            (ev) => `
          <tr>
            <td><span class="badge" style="background:${severityBadgeBg(ev.severity)}">${escapeHtml(ev.severity.toUpperCase())}</span></td>
            <td class="mono">${escapeHtml(ev.status)}</td>
            <td><strong>${escapeHtml(ev.title)}</strong><div class="sub">${escapeHtml(ev.description)}</div></td>
            <td class="mono">${escapeHtml(ev.affectedEntity)}</td>
            <td>${escapeHtml(ev.recommendation)}</td>
            <td class="mono">${ev.occurrenceCount}</td>
          </tr>`
          )
          .join('\n');

  const deviceRows =
    bundle.devices.length === 0
      ? '<tr><td colspan="6" style="text-align:center;color:#64748B;padding:14px;">No LAN devices recorded in SQLite registry yet.</td></tr>'
      : bundle.devices
          .slice(0, 100)
          .map(
            (d) => `
          <tr>
            <td class="mono">${escapeHtml(d.ip)}</td>
            <td class="mono">${escapeHtml(d.mac || '—')}</td>
            <td>${escapeHtml(d.vendor || '—')}</td>
            <td>${escapeHtml(d.name || '—')}</td>
            <td class="mono">${escapeHtml(d.deviceType)}</td>
            <td class="mono">${d.openPorts.length > 0 ? escapeHtml(d.openPorts.join(', ')) : '—'}</td>
          </tr>`
          )
          .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Mentorium Technical Security Report</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0F172A; background: #FFFFFF; margin: 0; padding: 28px; font-size: 12px; line-height: 1.45; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #2563EB; padding-bottom: 14px; margin-bottom: 20px; }
  .brand { font-size: 22px; font-weight: 800; color: #0F172A; letter-spacing: 0.4px; }
  .brand span { color: #D926A9; }
  .meta { color: #475569; font-size: 11px; text-align: right; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
  .kpi { border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; background: #F8FAFC; }
  .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748B; letter-spacing: 0.5px; }
  .kpi-val { font-size: 22px; font-weight: 800; margin-top: 4px; font-family: Consolas, monospace; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.6px; color: #1E293B; border-bottom: 1px solid #CBD5E1; padding-bottom: 6px; margin: 22px 0 10px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th { text-align: left; background: #F1F5F9; color: #334155; font-size: 11px; padding: 8px; border-bottom: 1px solid #CBD5E1; }
  td { padding: 8px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
  .mono { font-family: Consolas, "Courier New", monospace; font-size: 11px; }
  .sub { color: #475569; font-size: 11px; margin-top: 3px; }
  .badge { display: inline-block; padding: 2px 7px; border-radius: 4px; color: #FFFFFF; font-size: 10px; font-weight: 700; font-family: Consolas, monospace; }
  .footer { margin-top: 26px; padding-top: 10px; border-top: 1px solid #E2E8F0; color: #64748B; font-size: 10px; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">MENTOR<span>IUM</span> — Technical Security &amp; Network Report</div>
      <div style="color:#475569;font-size:11px;">Intelligent IT Learning Studio · BavaNET / AI BavaAgents</div>
    </div>
    <div class="meta">
      <div><strong>Host:</strong> ${escapeHtml(bundle.hostComputerName)}</div>
      <div><strong>OS:</strong> ${escapeHtml(bundle.osSummary)}</div>
      <div><strong>Generated:</strong> ${escapeHtml(bundle.generatedAt)}</div>
      <div><strong>Version:</strong> v${escapeHtml(bundle.applicationVersion)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Security Score</div>
      <div class="kpi-val" style="color:${scoreColor}">${bundle.securityScore} / 100</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Open Findings</div>
      <div class="kpi-val">${openCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">LAN Devices (Online / Total)</div>
      <div class="kpi-val">${bundle.onlineDeviceCount} / ${bundle.deviceCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Topology (Nodes / Links)</div>
      <div class="kpi-val">${bundle.topologySummary.nodeCount} / ${bundle.topologySummary.edgeCount}</div>
    </div>
  </div>

  <h2>Security Findings &amp; Anomaly Log (${bundle.securityEvents.length})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:78px">Severity</th>
        <th style="width:86px">Status</th>
        <th>Finding &amp; Evidence</th>
        <th style="width:120px">Entity</th>
        <th>Recommendation</th>
        <th style="width:48px">Hits</th>
      </tr>
    </thead>
    <tbody>
      ${eventRows}
    </tbody>
  </table>

  <h2>LAN Device Inventory (${bundle.devices.length})</h2>
  <table>
    <thead>
      <tr>
        <th>IPv4</th>
        <th>MAC Address</th>
        <th>Vendor (OUI)</th>
        <th>Name / Hostname</th>
        <th>Type</th>
        <th>Open Ports</th>
      </tr>
    </thead>
    <tbody>
      ${deviceRows}
    </tbody>
  </table>

  <div class="footer">
    <span>Generated locally by Mentorium v${escapeHtml(bundle.applicationVersion)} (zero external telemetry).</span>
    <span>Schema: sinetx/technical-report v1</span>
  </div>
</body>
</html>`;
}
