// Runtime smoke test: exercises the real main-process modules inside an actual
// Electron process. Run with: npx electron scripts/runtime-smoke.cjs
const path = require('node:path');
const fs = require('node:fs');
const { app } = require('electron');

const root = path.resolve(__dirname, '..');

async function main() {
  const results = [];
  const record = (name, ok, detail) => {
    results.push({ name, ok, detail });
    console.log(`${ok ? 'PASSED' : 'FAILED'} | ${name} | ${detail}`);
  };

  try {
    record(
      'Electron runtime',
      Boolean(process.versions.electron),
      `electron=${process.versions.electron} node=${process.versions.node} chromium=${process.versions.chrome}`
    );

    const wasm = path.join(root, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    const { AppDatabase } = require(path.join(root, 'dist-electron-test', 'database.cjs'));
    const dir = path.join(root, '.smoke-data');
    const database = await AppDatabase.open(dir, wasm);
    const diag = database.runDiagnostic();
    record('SQLite write/read', diag.ok, diag.message);

    const before = database.recordLaunch();
    database.setTheme('dark');
    database.close();

    const reopened = await AppDatabase.open(dir, wasm);
    const after = reopened.getState();
    record(
      'SQLite persistence',
      after.launchCount === before.launchCount && after.theme === 'dark',
      `launchCount=${after.launchCount} theme=${after.theme}`
    );
    reopened.close();

    const { collectSystemInformation } = require(
      path.join(root, 'dist-electron-test', 'systemInfo.cjs')
    );
    const system = await collectSystemInformation(root);
    record(
      'System information',
      Boolean(system.computerName) &&
        system.totalRamBytes > 0 &&
        Boolean(system.processorModel) &&
        system.processorModel !== 'Windows_NT',
      `${system.osName} | cpu=${system.processorModel} | arch=${system.architecture} | ram=${system.totalRamBytes}`
    );

    const { runPowerShellDiagnostic } = require(
      path.join(root, 'dist-electron-test', 'powershell.cjs')
    );
    const powershell = await runPowerShellDiagnostic();
    record('PowerShell', powershell.status === 'PASSED', powershell.message.split('\n')[0]);

    const { buildReport, serializeReport, parseReportText } = require(
      path.join(root, 'dist-electron-test', 'report.cjs')
    );
    const report = buildReport(
      '0.1.0',
      system,
      {
        applicationVersion: '0.1.0',
        electronVersion: process.versions.electron,
        embeddedNodeVersion: process.versions.node,
        chromiumVersion: process.versions.chrome,
        executionMode: 'Development',
        developmentNodeVersion: process.version,
        platform: process.platform
      },
      [powershell]
    );
    const parsed = parseReportText(serializeReport(report));
    record('JSON report round trip', parsed.ok, parsed.ok ? 'parsed' : parsed.error);
  } catch (error) {
    record('Smoke test', false, error && error.stack ? error.stack : String(error));
  }

  const failed = results.filter((item) => !item.ok).length;
  fs.writeFileSync(
    path.join(root, '.smoke-result.json'),
    JSON.stringify({ failed, results }, null, 2)
  );
  app.exit(failed === 0 ? 0 : 1);
}

app.whenReady().then(main);
