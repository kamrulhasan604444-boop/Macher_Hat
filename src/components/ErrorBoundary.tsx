import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'অপ্রত্যাশিত সমস্যা হয়েছে।',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught app error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F7F9] flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-white rounded-[24px] p-6 shadow-lg text-center">
            <h1 className="text-[20px] font-bold text-[#181B24]">কিছু একটা সমস্যা হয়েছে</h1>
            <p className="text-[13px] text-[#64748B] mt-2 leading-relaxed">
              দয়া করে পেজটি আবার রিলোড করুন অথবা পুনরায় লগইন করে চেষ্টা করুন।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-[44px] px-6 rounded-[14px] bg-[#007664] text-white text-[14px] font-bold"
            >
              আবার লোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
