import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Marketplace ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this section.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'You do not have permission to perform this action with the current account.';
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Daily database quota has been reached. Quota resets at midnight Pacific time.';
      }

      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E2D9] p-8 space-y-4">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#111113]">
              Unable to complete request
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-[#000000] text-white text-sm font-medium hover:bg-[#1D1D21] transition-colors cursor-pointer"
            >
              Reload Marketplace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
