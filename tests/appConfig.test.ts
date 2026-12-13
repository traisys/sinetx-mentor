import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../src/shared/appConfig';

describe('single-point application branding (APP_CONFIG <-> package.json)', () => {
  const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
    name: string;
    version: string;
    build: { appId: string; productName: string };
  };

  it('keeps version, productName and appId aligned with package.json', () => {
    expect(APP_CONFIG.version).toBe(pkg.version);
    expect(APP_CONFIG.productName).toBe(pkg.build.productName);
    expect(APP_CONFIG.appId).toBe(pkg.build.appId);
  });

  it('defines non-empty storage, log, report and window defaults', () => {
    expect(APP_CONFIG.appName.length).toBeGreaterThan(0);
    expect(APP_CONFIG.databaseFileName.endsWith('.sqlite')).toBe(true);
    expect(APP_CONFIG.logFileName.endsWith('.log')).toBe(true);
    expect(APP_CONFIG.reportSchema.includes('/report')).toBe(true);
    expect(APP_CONFIG.window.width).toBeGreaterThanOrEqual(APP_CONFIG.window.minWidth);
    expect(APP_CONFIG.window.height).toBeGreaterThanOrEqual(APP_CONFIG.window.minHeight);
  });
});
