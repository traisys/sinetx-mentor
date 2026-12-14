// Guards the packaging contract of the built Electron bundles.
// A sandboxed preload can only require('electron'); a shared chunk emitted by
// Rollup (../assets/*.cjs) would make the bridge fail at runtime.
// Run with: node scripts/verify-bundles.cjs
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const preloadPath = path.join(root, 'dist-electron', 'preload', 'index.cjs');
const mainPath = path.join(root, 'dist-electron', 'main', 'index.cjs');
const failures = [];

function read(file) {
  if (!fs.existsSync(file)) {
    failures.push(`Missing bundle: ${path.relative(root, file)}`);
    return '';
  }
  return fs.readFileSync(file, 'utf8');
}

const preload = read(preloadPath);
const main = read(mainPath);

const requires = [...preload.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
const forbidden = requires.filter((id) => id !== 'electron');
if (forbidden.length > 0) {
  failures.push(`Preload requires modules a sandbox cannot load: ${forbidden.join(', ')}`);
}
if (!preload.includes('exposeInMainWorld')) {
  failures.push('Preload does not expose the contextBridge API.');
}

const channelNames = [
  'system:get',
  'diagnostics:run',
  'database:state',
  'theme:set',
  'settings:language:set',
  'settings:wiresharkPath:set',
  'settings:maxPacketBuffer:set',
  'report:save',
  'report:load',
  'app:snapshot',
  'capture:env',
  'capture:adapters',
  'capture:start',
  'capture:stop',
  'capture:status',
  'capture:inspect',
  'capture:filter',
  'capture:savePcap',
  'capture:openPcap',
  'net:dashboard',
  'net:pingStart',
  'net:pingStop',
  'net:tracerouteStart',
  'net:tracerouteStop',
  'net:dnsLookup',
  'net:portCheck',
  'net:ipConfig',
  'net:arpTable',
  'net:routingTable',
  'scanner:subnets',
  'scanner:start',
  'scanner:stop',
  'scanner:devices:list',
  'scanner:devices:upsert',
  'scanner:devices:delete',
  'scanner:history:list',
  'connections:snapshot',
  'connections:history:list',
  'connections:history:clear',
  'wireless:scan',
  'topology:get',
  'topology:import',
  'topology:layout',
  'topology:node:upsert',
  'topology:node:move',
  'topology:node:delete',
  'topology:edge:upsert',
  'topology:edge:delete',
  'topology:export',
  'http:request:send',
  'http:history:list',
  'http:history:clear',
  'http:pcap:extract',
  'http:proxy:start',
  'http:proxy:stop',
  'http:proxy:status',
  'http:proxy:clear',
  'security:audit:run',
  'security:events:list',
  'security:event:status',
  'security:events:clear',
  'security:report:bundle',
  'security:report:export',
  'knowledge:list',
  'knowledge:upsert',
  'knowledge:delete',
  'knowledge:favorite:toggle',
  'knowledge:export',
  'knowledge:import',
  'console:status',
  'console:run',
  'console:stop',
  'console:runElevated',
  'console:history:list',
  'console:history:clear',
  'wintools:list',
  'wintools:launch',
  'wintools:favorite:toggle',
  'wintools:custom:upsert',
  'wintools:custom:delete',
  'wintools:browse',
  'ai:settings:get',
  'ai:settings:save',
  'ai:models:list',
  'ai:connection:test',
  'ai:chat:send',
  'ai:loupe:capture',
  'ai:wiki:list',
  'ai:wiki:upsert',
  'ai:wiki:delete',
  'ai:wiki:favorite',
  'ai:history:list',
  'ai:history:get',
  'ai:history:save',
  'ai:history:delete',
  'ai:dataset:export',
  'capture:packets',
  'capture:state',
  'net:pingEvent',
  'net:tracerouteEvent',
  'scanner:event',
  'console:output'
];
for (const channel of channelNames) {
  if (!preload.includes(channel)) failures.push(`Preload is missing channel ${channel}.`);
  if (!main.includes(channel)) failures.push(`Main bundle is missing channel ${channel}.`);
}

for (const removed of ['runtime:get', 'ipc:diagnostic', 'hardware:get', 'hardware:devices']) {
  if (preload.includes(removed) || main.includes(removed)) {
    failures.push(`Removed channel ${removed} is still present.`);
  }
}

if (failures.length > 0) {
  console.error('Bundle verification FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `Bundle verification PASSED | preload requires: [${requires.join(', ')}] | channels: ${channelNames.length}`
);
