import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');

function walkSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('SiNETx v1.0.0 Electron & Windows security audit', () => {
  it('enforces a strict Content-Security-Policy in index.html', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("script-src 'self'");
    expect(html).toContain("object-src 'none'");
    expect(html).toContain("base-uri 'none'");
    expect(html).toContain("form-action 'none'");
    expect(html).not.toContain('unsafe-eval');
  });

  it('enforces mandatory BrowserWindow sandbox, contextIsolation, single-instance lock, and navigation deny', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'src', 'main', 'index.ts'), 'utf8');
    expect(mainSrc).toContain('contextIsolation: true');
    expect(mainSrc).toContain('nodeIntegration: false');
    expect(mainSrc).toContain('sandbox: true');
    expect(mainSrc).toContain('webSecurity: true');
    expect(mainSrc).toContain('allowRunningInsecureContent: false');
    expect(mainSrc).toContain('requestSingleInstanceLock');
    expect(mainSrc).toContain("setWindowOpenHandler(() => ({ action: 'deny' }))");
    expect(mainSrc).toContain("will-navigate");

    const pdfSrc = fs.readFileSync(
      path.join(ROOT, 'src', 'main', 'engines', 'security', 'pdfExport.ts'),
      'utf8'
    );
    expect(pdfSrc).toContain('contextIsolation: true');
    expect(pdfSrc).toContain('nodeIntegration: false');
    expect(pdfSrc).toContain('sandbox: true');
  });

  it('binds the opt-in local proxy strictly to 127.0.0.1 loopback', () => {
    const proxySrc = fs.readFileSync(
      path.join(ROOT, 'src', 'main', 'engines', 'http', 'localProxy.ts'),
      'utf8'
    );
    expect(proxySrc).toContain("server.listen(requestedPort, '127.0.0.1')");
    expect(proxySrc).not.toContain("'0.0.0.0'");
  });

  it('contains zero forbidden patterns (wmic, ExecutionPolicy Bypass, shell: true, eval, new Function) across src/', () => {
    const files = walkSourceFiles(path.join(ROOT, 'src'));
    expect(files.length).toBeGreaterThan(30);

    const forbidden: Array<{ label: string; regex: RegExp }> = [
      { label: 'wmic.exe', regex: /\bwmic(?:\.exe)?\b/i },
      { label: '-ExecutionPolicy Bypass', regex: /ExecutionPolicy\s+Bypass/i },
      { label: 'shell: true', regex: /shell\s*:\s*true/ },
      { label: 'eval()', regex: /\beval\s*\(/ },
      { label: 'new Function()', regex: /\bnew\s+Function\s*\(/ },
      { label: 'child_process.exec()', regex: /\bchild_process['"].*\bexec\b/ }
    ];

    const violations: string[] = [];
    for (const file of files) {
      const raw = fs.readFileSync(file, 'utf8');
      // Strip block and line comments so explanatory docstrings do not trigger false positives.
      const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      for (const rule of forbidden) {
        if (rule.regex.test(code)) {
          violations.push(`${path.relative(ROOT, file)} matched ${rule.label}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
