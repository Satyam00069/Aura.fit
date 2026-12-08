import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Intentionally avoid exposing internal stack details to UI
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.assign('/dashboard');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg p-6 text-text">
          <div className="aura-panel max-w-md p-7 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-card border border-error/30 bg-error/10 text-error">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-text">Something went wrong</h1>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              AURA.FIT encountered an unexpected display error. Reload to recover cleanly—your saved
              sessions remain safe.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="aura-btn-primary mt-5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
