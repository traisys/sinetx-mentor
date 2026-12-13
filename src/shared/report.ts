import { APP_CONFIG } from './appConfig';
import type {
  DiagnosticId,
  DiagnosticResult,
  DiagnosticStatus,
  ExecutionMode,
  RuntimeInformation,
  SystemInformation,
  TestReport
} from './types';

export const REPORT_SCHEMA = APP_CONFIG.reportSchema;
export const REPORT_SCHEMA_VERSION = 1;
export const MAX_REPORT_BYTES = 2 * 1024 * 1024;

const VALID_DIAGNOSTIC_IDS = new Set<DiagnosticId>([
  'electronRuntime',
  'ipc',
  'sqlite',
  'powershell',
  'json',
  'captureEngine'
]);

export type ValidationResult =
  | { ok: true; report: TestReport }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isExecutionMode(value: unknown): value is ExecutionMode {
  return value === 'Development' || value === 'Production';
}

function isDiagnosticId(value: unknown): value is DiagnosticId {
  return typeof value === 'string' && VALID_DIAGNOSTIC_IDS.has(value as DiagnosticId);
}

function isDiagnosticStatus(value: unknown): value is DiagnosticStatus {
  return (
    value === 'NOT TESTED' || value === 'RUNNING' || value === 'PASSED' || value === 'FAILED'
  );
}

function validateSystemInformation(input: unknown): SystemInformation | null {
  if (!isRecord(input)) return null;
  if (
    !isString(input.osName) ||
    !isString(input.osVersion) ||
    !isString(input.computerName) ||
    !isString(input.architecture) ||
    !isString(input.processorModel) ||
    !isNonNegativeNumber(input.totalRamBytes) ||
    !isNonNegativeNumber(input.availableRamBytes) ||
    !isNonNegativeNumber(input.systemDriveFreeBytes) ||
    !isNonNegativeNumber(input.applicationDriveFreeBytes) ||
    !isString(input.collectedAt)
  ) {
    return null;
  }
  return {
    osName: input.osName,
    osVersion: input.osVersion,
    computerName: input.computerName,
    architecture: input.architecture,
    processorModel: input.processorModel,
    totalRamBytes: input.totalRamBytes,
    availableRamBytes: input.availableRamBytes,
    systemDriveFreeBytes: input.systemDriveFreeBytes,
    applicationDriveFreeBytes: input.applicationDriveFreeBytes,
    collectedAt: input.collectedAt
  };
}

function validateRuntimeInformation(input: unknown): RuntimeInformation | null {
  if (!isRecord(input)) return null;
  if (
    !isString(input.applicationVersion) ||
    !isString(input.electronVersion) ||
    !isString(input.embeddedNodeVersion) ||
    !isString(input.chromiumVersion) ||
    !isExecutionMode(input.executionMode) ||
    !isString(input.developmentNodeVersion) ||
    !isString(input.platform)
  ) {
    return null;
  }
  return {
    applicationVersion: input.applicationVersion,
    electronVersion: input.electronVersion,
    embeddedNodeVersion: input.embeddedNodeVersion,
    chromiumVersion: input.chromiumVersion,
    executionMode: input.executionMode,
    developmentNodeVersion: input.developmentNodeVersion,
    platform: input.platform
  };
}

function validateDiagnosticResult(item: unknown): DiagnosticResult | null {
  if (!isRecord(item)) return null;
  if (
    !isDiagnosticId(item.id) ||
    !isString(item.label) ||
    !isDiagnosticStatus(item.status) ||
    !isString(item.message) ||
    !isNonNegativeNumber(item.durationMs)
  ) {
    return null;
  }
  return {
    id: item.id,
    label: item.label,
    status: item.status,
    message: item.message,
    durationMs: item.durationMs
  };
}

/**
 * Validates untrusted imported JSON (F07). Pure and side-effect free: imported
 * content is only inspected as data and never executed.
 */
export function validateReport(input: unknown): ValidationResult {
  if (!isRecord(input)) {
    return { ok: false, error: 'Report must be a JSON object.' };
  }
  if (input.schema !== REPORT_SCHEMA) {
    return { ok: false, error: `Unsupported report schema: ${String(input.schema)}.` };
  }
  if (input.schemaVersion !== REPORT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported report version: ${String(input.schemaVersion)}.`
    };
  }
  if (!isString(input.applicationVersion)) {
    return { ok: false, error: 'Report is missing the application version.' };
  }
  if (!isString(input.createdAt)) {
    return { ok: false, error: 'Report is missing the creation timestamp.' };
  }
  const systemInformation = validateSystemInformation(input.systemInformation);
  if (!systemInformation) {
    return { ok: false, error: 'Report contains missing or malformed system information.' };
  }
  const runtimeInformation = validateRuntimeInformation(input.runtimeInformation);
  if (!runtimeInformation) {
    return { ok: false, error: 'Report contains missing or malformed runtime information.' };
  }
  if (!Array.isArray(input.diagnostics)) {
    return { ok: false, error: 'Report is missing diagnostic results.' };
  }
  const diagnostics: DiagnosticResult[] = [];
  for (const item of input.diagnostics) {
    const validated = validateDiagnosticResult(item);
    if (!validated) {
      return { ok: false, error: 'Report contains malformed diagnostic results.' };
    }
    diagnostics.push(validated);
  }
  return {
    ok: true,
    report: {
      schema: REPORT_SCHEMA,
      schemaVersion: REPORT_SCHEMA_VERSION,
      applicationVersion: input.applicationVersion,
      createdAt: input.createdAt,
      systemInformation,
      runtimeInformation,
      diagnostics
    }
  };
}

/** Parses report text and validates it; invalid input never throws. */
export function parseReportText(text: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The selected file is not valid JSON.' };
  }
  return validateReport(parsed);
}

export function serializeReport(report: TestReport): string {
  return JSON.stringify(report, null, 2);
}

export function buildReport(
  applicationVersion: string,
  systemInformation: TestReport['systemInformation'],
  runtimeInformation: TestReport['runtimeInformation'],
  diagnostics: DiagnosticResult[],
  createdAt: string = new Date().toISOString()
): TestReport {
  return {
    schema: REPORT_SCHEMA,
    schemaVersion: REPORT_SCHEMA_VERSION,
    applicationVersion,
    createdAt,
    systemInformation,
    runtimeInformation,
    diagnostics
  };
}
