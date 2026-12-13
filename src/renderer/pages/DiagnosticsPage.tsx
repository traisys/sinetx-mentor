import {
  DiagnosticsView,
  type DiagnosticBanner,
  type DiagnosticsViewProps
} from '../../modules/diagnostics';

export type DiagnosticsPageProps = DiagnosticsViewProps;
export type { DiagnosticBanner };

/**
 * Thin host wrapper connecting the pluggable `src/modules/diagnostics` module
 * to the Diagnostics tab in `AppShell`.
 */
export function DiagnosticsPage(props: DiagnosticsPageProps) {
  return <DiagnosticsView {...props} />;
}
