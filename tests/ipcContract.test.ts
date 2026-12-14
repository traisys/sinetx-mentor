import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  IPC_CHANNELS,
  IPC_CHANNEL_LIST,
  IPC_EVENTS,
  IPC_EVENT_LIST
} from '../src/shared/ipcChannels';

/**
 * Guards IPC channel pairing between preload and main process (both
 * request/response `IPC_CHANNELS` and push streaming `IPC_EVENTS`).
 */
describe('IPC contract', () => {
  const root = join(__dirname, '..');
  const preload = readFileSync(join(root, 'src/preload/index.ts'), 'utf8');
  const main = [
    readFileSync(join(root, 'src/main/ipc.ts'), 'utf8'),
    readFileSync(join(root, 'src/main/engines/ai/aiIpcHandlers.ts'), 'utf8')
  ].join('\n');

  const channelEntries = Object.entries(IPC_CHANNELS);
  const eventEntries = Object.entries(IPC_EVENTS);

  it('the preload bridge references every declared invoke channel', () => {
    expect(channelEntries.length).toBe(IPC_CHANNEL_LIST.length);
    for (const [key] of channelEntries) {
      expect(preload).toContain(`IPC_CHANNELS.${key}`);
    }
  });

  it('the main process registers every declared invoke channel', () => {
    for (const [key] of channelEntries) {
      expect(main).toContain(`IPC_CHANNELS.${key}`);
    }
  });

  it('both sides reference every declared streaming event channel', () => {
    expect(eventEntries.length).toBe(IPC_EVENT_LIST.length);
    for (const [key] of eventEntries) {
      expect(preload).toContain(`IPC_EVENTS.${key}`);
      expect(main).toContain(`IPC_EVENTS.${key}`);
    }
  });

  it('never bypasses shared channel constants with raw string literals', () => {
    expect(preload).not.toMatch(/invoke\(\s*['"]/);
    expect(preload).not.toMatch(/\.on\(\s*['"]/);
    expect(main).not.toMatch(/handle\(\s*['"]/);
    expect(main).not.toMatch(/\.send\(\s*['"]/);
  });
});
