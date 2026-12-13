import { describe, expect, it } from 'vitest';
import {
  REPORT_SCHEMA,
  buildReport,
  parseReportText,
  serializeReport,
  validateReport
} from '../src/shared/report';
import type { RuntimeInformation, SystemInformation } from '../src/shared/types';

const system: SystemInformation = {
  osName: 'Windows 10 Pro',
  osVersion: '10.0.19045',
  computerName: 'TEST-PC',
  architecture: 'x64',
  processorModel: 'CPU',
  totalRamBytes: 1,
  availableRamBytes: 1,
  systemDriveFreeBytes: 1,
  applicationDriveFreeBytes: 1,
  collectedAt: '2026-01-01T00:00:00.000Z'
};

const runtime: RuntimeInformation = {
  applicationVersion: '0.1.0',
  electronVersion: '33.2.1',
  embeddedNodeVersion: '20.18.1',
  chromiumVersion: '130.0.6723.137',
  executionMode: 'Development',
  developmentNodeVersion: 'v26.7.0',
  platform: 'win32'
};

describe('report serialization', () => {
  it('round-trips a report through serialization and parsing', () => {
    const report = buildReport('0.1.0', system, runtime, []);
    const text = serializeReport(report);
    const parsed = parseReportText(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.report.schema).toBe(REPORT_SCHEMA);
      expect(parsed.report.createdAt).toBe(report.createdAt);
    }
  });
});

describe('report validation', () => {
  it('rejects non-JSON text without throwing', () => {
    const result = parseReportText('{ not json');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not valid JSON/);
  });

  it('rejects a wrong schema and version', () => {
    expect(validateReport({ schema: 'other' }).ok).toBe(false);
    const report = buildReport('0.1.0', system, runtime, []);
    expect(validateReport({ ...report, schemaVersion: 99 }).ok).toBe(false);
  });

  it('rejects malformed diagnostic entries', () => {
    const report = buildReport('0.1.0', system, runtime, []);
    const broken = {
      ...report,
      diagnostics: [{ id: 'ipc', label: 'IPC', status: 'PASSED', message: 'ok', durationMs: 'x' }]
    };
    expect(validateReport(broken).ok).toBe(false);
  });

  it('rejects an unknown diagnostic status', () => {
    const report = buildReport('0.1.0', system, runtime, []);
    const broken = {
      ...report,
      diagnostics: [
        { id: 'ipc', label: 'IPC', status: 'MADE UP', message: 'ok', durationMs: 1 }
      ]
    };
    expect(validateReport(broken).ok).toBe(false);
  });

  it('rejects malformed nested systemInformation and runtimeInformation', () => {
    const report = buildReport('0.1.4', system, runtime, []);
    expect(validateReport({ ...report, systemInformation: {} }).ok).toBe(false);
    expect(
      validateReport({
        ...report,
        systemInformation: { ...system, totalRamBytes: -5 }
      }).ok
    ).toBe(false);
    expect(
      validateReport({
        ...report,
        runtimeInformation: { ...runtime, executionMode: 'Staging' }
      }).ok
    ).toBe(false);
  });

  it('rejects unknown diagnostic ids and strips unexpected fields', () => {
    const report = buildReport('0.1.4', system, runtime, [
      { id: 'ipc', label: 'IPC communication', status: 'PASSED', message: 'ok', durationMs: 2 }
    ]);
    const unknownId = {
      ...report,
      diagnostics: [
        { id: 'arbitrary', label: 'Unknown', status: 'PASSED', message: 'ok', durationMs: 1 }
      ]
    };
    expect(validateReport(unknownId).ok).toBe(false);

    const withExtra = {
      ...report,
      extraField: 'should-be-dropped',
      systemInformation: { ...system, extraNested: 123 }
    };
    const validated = validateReport(withExtra);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect('extraField' in validated.report).toBe(false);
      expect('extraNested' in validated.report.systemInformation).toBe(false);
    }
  });

  it('accepts a well-formed report', () => {
    const report = buildReport('0.1.4', system, runtime, [
      { id: 'ipc', label: 'IPC communication', status: 'PASSED', message: 'ok', durationMs: 2 }
    ]);
    expect(validateReport(report).ok).toBe(true);
  });
});
