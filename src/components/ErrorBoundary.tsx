import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred in the facility interface.',
    };
  }

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <div className="min-h-screen bg-[#080A0D] text-[#F2F4F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#10151A] border border-[#1E2731] rounded-lg p-8 space-y-4">
            <p className="font-mono text-xs tracking-wider uppercase text-[#FF5555]">
              Protocol Interrupt
            </p>
            <h1 className="font-display text-2xl font-semibold">
              Facility Interface Recovery
            </h1>
            <p className="text-sm text-[#89939D] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c6ff7a] transition-colors"
            >
              Reload Session
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
