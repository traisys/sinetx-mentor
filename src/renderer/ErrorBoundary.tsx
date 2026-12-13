import React from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Prevents a renderer exception from leaving a blank white window. The user
 * sees the message and can reload the interface without restarting the app.
 */
export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('Renderer error:', error);
  }

  private handleReload = (): void => {
    this.setState({ error: null });
    window.location.reload();
  };

  render(): React.ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 3 }}>
        <Paper sx={{ p: 4, maxWidth: 640 }}>
          <Typography variant="h6" gutterBottom>
            The interface stopped unexpectedly
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {error.message || 'An unknown rendering error occurred.'}
          </Typography>
          <Button variant="contained" onClick={this.handleReload}>
            Reload interface
          </Button>
        </Paper>
      </Box>
    );
  }
}
