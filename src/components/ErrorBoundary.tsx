import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RotateCcw, Bug, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
  onErrorLogged?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorCount: number;
}

/**
 * ErrorBoundary Component
 * 
 * Production-grade React error boundary providing:
 * 1. Declarative error isolation for real-time visualization & charting components
 * 2. Automatic stack trace extraction and error telemetry logging
 * 3. Graceful user-facing fallback card with manual recovery & reset actions
 * 4. Resilient error clearing without requiring a full page refresh
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorCount: 0,
    };
  }

  /**
   * Catches errors in descendant components during render or lifecycle.
   * Updates state to render fallback UI on subsequent render.
   */
  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  /**
   * Logs caught error details for diagnostics and telemetry.
   */
  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary caught error]:', error, errorInfo);
    this.setState((prev) => ({
      errorInfo,
      errorCount: prev.errorCount + 1,
    }));

    if (this.props.onErrorLogged) {
      this.props.onErrorLogged(error, errorInfo);
    }
  }

  /**
   * Resets error state to attempt re-rendering children.
   */
  public handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-slate-900/90 border border-rose-500/40 rounded-xl shadow-xl text-slate-200 my-4 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <AlertOctagon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-rose-200">
                  {this.props.fallbackTitle || 'Component Render Anomaly Caught'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  The React Error Boundary caught an unhandled exception and prevented a fatal application crash.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 text-[11px] font-mono bg-rose-500/10 text-rose-300 border border-rose-500/30 rounded-full">
              Fault Isolated
            </span>
          </div>

          {/* Error Message Details */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs font-mono space-y-1">
            <div className="text-rose-400 font-semibold flex items-center gap-1.5">
              <Bug className="w-3.5 h-3.5" />
              <span>{this.state.error?.name || 'Error'}: {this.state.error?.message || 'Unknown runtime error'}</span>
            </div>
            {this.state.error?.stack && (
              <pre className="text-[10px] text-slate-500 overflow-x-auto max-h-32 pt-2 border-t border-slate-900 whitespace-pre-wrap">
                {this.state.error.stack.split('\n').slice(0, 5).join('\n')}
              </pre>
            )}
          </div>

          {/* Recovery Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Telemetry recorded (Incident count: {this.state.errorCount})</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Recover & Re-render</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
