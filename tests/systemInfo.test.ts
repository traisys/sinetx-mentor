import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { type } from 'node:os';
import { join } from 'node:path';
import { collectSystemInformation } from '../src/main/systemInfo';

describe('system information and PowerShell policy', () => {
  it('reports an actual processor model rather than the OS kernel type', async () => {
    const info = await collectSystemInformation(process.cwd());
    expect(info.processorModel.length).toBeGreaterThan(0);
    expect(info.processorModel).not.toBe(type());
    expect(info.totalRamBytes).toBeGreaterThan(0);
    expect(info.computerName.length).toBeGreaterThan(0);
  });

  it('does not bypass PowerShell execution policy in read-only diagnostic modules', () => {
    const root = join(__dirname, '..');
    const systemInfoSource = readFileSync(join(root, 'src/main/systemInfo.ts'), 'utf8');
    const powershellSource = readFileSync(join(root, 'src/main/powershell.ts'), 'utf8');
    expect(systemInfoSource).not.toMatch(/ExecutionPolicy/i);
    expect(powershellSource).not.toMatch(/ExecutionPolicy/i);
  });
});
