const { execFileSync } = require('node:child_process');
const { existsSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

/**
 * Ensures node_modules/electron/dist contains a usable Electron runtime.
 * npm may skip postinstall scripts in restricted environments, and extract-zip
 * on newer Node.js versions can exit before completing extraction.
 * Writes only inside node_modules/electron.
 */
function electronDistLooksValid(electronDir, dist) {
  const pathTxt = join(electronDir, 'path.txt');
  const hasPathTxt =
    existsSync(pathTxt) && readFileSync(pathTxt, 'utf8').trim() === 'electron.exe';
  return (
    hasPathTxt &&
    existsSync(join(dist, 'electron.exe')) &&
    existsSync(join(dist, 'icudtl.dat')) &&
    existsSync(join(dist, 'resources', 'default_app.asar'))
  );
}

function findCachedElectronZip(version, arch) {
  const expected = `electron-v${version}-win32-${arch}.zip`;
  const roots = [
    process.env.electron_config_cache,
    join(process.env.LOCALAPPDATA || '', 'electron', 'Cache')
  ].filter(Boolean);

  for (const cacheRoot of roots) {
    if (!existsSync(cacheRoot)) continue;
    const direct = join(cacheRoot, expected);
    if (existsSync(direct)) return direct;
    for (const entry of readdirSync(cacheRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const nested = join(cacheRoot, entry.name, expected);
      if (existsSync(nested)) return nested;
    }
  }
  return undefined;
}

function main() {
  const root = process.cwd();
  const electronDir = join(root, 'node_modules', 'electron');
  const dist = join(electronDir, 'dist');
  if (!existsSync(electronDir)) {
    console.error('electron package is not installed.');
    process.exit(1);
  }
  if (electronDistLooksValid(electronDir, dist)) {
    console.log('Electron distribution looks complete.');
    return;
  }

  console.log('Electron distribution incomplete, running the official installer...');
  execFileSync(process.execPath, [join(electronDir, 'install.js')], {
    cwd: electronDir,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_SKIP_BINARY_DOWNLOAD: '' }
  });

  if (!electronDistLooksValid(electronDir, dist) && process.platform === 'win32') {
    const pkg = JSON.parse(readFileSync(join(electronDir, 'package.json'), 'utf8'));
    const zipPath = findCachedElectronZip(pkg.version, process.arch);
    if (zipPath) {
      console.log(`Fallback: extracting cached archive ${zipPath} via Expand-Archive...`);
      const escapedZip = zipPath.replace(/'/g, "''");
      const escapedDist = dist.replace(/'/g, "''");
      const psCommand = `$ProgressPreference = 'SilentlyContinue'; Expand-Archive -LiteralPath '${escapedZip}' -DestinationPath '${escapedDist}' -Force`;
      const encoded = Buffer.from(psCommand, 'utf16le').toString('base64');
      execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
        { stdio: 'inherit' }
      );
      writeFileSync(join(electronDir, 'path.txt'), 'electron.exe', 'utf8');
    }
  }

  if (!electronDistLooksValid(electronDir, dist)) {
    console.error('Electron distribution is still incomplete after reinstall.');
    process.exit(1);
  }
  console.log('Electron distribution repaired.');
}

main();
