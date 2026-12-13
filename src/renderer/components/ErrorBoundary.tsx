import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Alert, AlertTitle, Box, Button, Card, CardContent, Stack } from '@mui/material';

export interface ErrorBoundaryProps {
  resetKey: string;
  title: string;
  description: string;
  reloadLabel: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Isolates unexpected render exceptions inside an individual workspace view
 * so the surrounding SiNETx AppShell and other modules remain usable.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || String(error) };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error details are captured in component state for safe local display.
  }

  override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Alert severity="error">
              <AlertTitle>{this.props.title}</AlertTitle>
              {this.props.description}
            </Alert>
            {this.state.message && (
              <Box
                component="pre"
                sx={{
                  m: 0,
                  p: 1.5,
                  borderRadius: 1,
                  bgcolor: 'action.hover',
                  fontFamily: '"Cascadia Mono", "Consolas", monospace',
                  fontSize: '0.78rem',
                  overflowX: 'auto'
                }}
              >
                {this.state.message}
              </Box>
            )}
            <Box>
              <Button
                size="small"
                variant="contained"
                onClick={() => this.setState({ hasError: false, message: '' })}
              >
                {this.props.reloadLabel}
              </Button>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    );
  }
}
