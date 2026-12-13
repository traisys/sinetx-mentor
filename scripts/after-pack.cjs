// Stamps the packaged executable with the application icon and version
// metadata. electron-builder skips this when signAndEditExecutable is false
// (the default here, because winCodeSign extraction needs symlink privileges),
// which would otherwise leave the Electron icon and "Electron" product name.
//
// Runs as electron-builder's afterPack hook. rcedit ships inside the
// winCodeSign cache that electron-builder already downloads.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');

function findRcedit() {
  const explicit = process.env.RCEDIT_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;

  const cacheRoot = path.join(
    process.env.LOCALAPPDATA || '',
    'electron-builder',
    'Cache',
    'winCodeSign'
  );
  if (!fs.existsSync(cacheRoot)) return undefined;
  const candidates = [];
  for (const entry of fs.readdirSync(cacheRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const name of ['rcedit-x64.exe', 'rcedit-ia32.exe']) {
      const candidate = path.join(cacheRoot, entry.name, name);
      if (fs.existsSync(candidate)) candidates.push(candidate);
    }
  }
  return candidates[0];
}

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const productName = context.packager.appInfo.productFilename;
  const executable = path.join(context.appOutDir, `${productName}.exe`);
  if (!fs.existsSync(executable)) {
    throw new Error(`afterPack: packaged executable not found at ${executable}`);
  }

  const rcedit = findRcedit();
  const icon = path.join(root, 'build', 'icon.ico');
  if (!rcedit) {
    if (process.env.ALLOW_UNSTAMPED_EXE === '1') {
      console.warn('afterPack: rcedit not found; continuing without stamping (ALLOW_UNSTAMPED_EXE=1).');
      return;
    }
    throw new Error(
      'afterPack: rcedit not found in RCEDIT_PATH or electron-builder winCodeSign cache. ' +
        'Set RCEDIT_PATH or set ALLOW_UNSTAMPED_EXE=1 to allow an unstamped build.'
    );
  }
  if (!fs.existsSync(icon)) {
    throw new Error(`afterPack: icon not found at ${icon}. Run "npm run icon" first.`);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const version = pkg.version;
  // Reuse electron-builder's resolved metadata and package.json so the stamped
  // executable and installer wrapper always stay in sync with zero hardcoded names.
  const displayProductName =
    (pkg.build && pkg.build.productName) || context.packager.appInfo.productName || pkg.name;
  const authorName =
    typeof pkg.author === 'string'
      ? pkg.author
      : pkg.author && typeof pkg.author.name === 'string'
        ? pkg.author.name
        : '';
  const companyName = context.packager.appInfo.companyName || authorName || displayProductName;
  const legalCopyright = (pkg.build && pkg.build.copyright) || companyName;
  const fileDescription = (pkg.build && pkg.build.fileDescription) || displayProductName;

  execFileSync(
    rcedit,
    [
      executable,
      '--set-icon',
      icon,
      '--set-file-version',
      version,
      '--set-product-version',
      version,
      '--set-version-string',
      'FileDescription',
      fileDescription,
      '--set-version-string',
      'ProductName',
      displayProductName,
      '--set-version-string',
      'CompanyName',
      companyName,
      '--set-version-string',
      'LegalCopyright',
      legalCopyright
    ],
    { stdio: 'inherit' }
  );

  console.log(`afterPack: stamped ${path.basename(executable)} with icon and version ${version}.`);
};
