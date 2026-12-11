import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('READORA ErrorBoundary caught error:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const friendlyMessage = this.state.error instanceof Error ? this.state.error.message : 'An unexpected application error occurred. Please reload READORA.';
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F4EF] px-4 py-12">
          <div className="w-full max-w-lg rounded-md border border-[#E5E3DC] bg-white p-7 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBECEB] text-[#B6534C]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[#172B3A]">
              Something went wrong in READORA
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5C615D]">{friendlyMessage}</p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reload READORA</span>
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
