import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra sự cố không mong muốn.'
    };
  }

  override componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FBF6EC] p-6 text-[#3B2A20]">
          <div className="w-full max-w-lg rounded-2xl border border-[#C8963E]/50 bg-white p-8 shadow-sm">
            <div className="mb-4 flex items-center gap-3 text-[#B3261E]">
              <AlertTriangle className="h-7 w-7 shrink-0" />
              <h1 className="font-display text-2xl font-bold">
                Ứng dụng tạm thời gặp gián đoạn
              </h1>
            </div>
            <p className="mb-6 text-base leading-relaxed text-[#3B2A20]/85">
              Có thể kết nối mạng hoặc quyền truy cập dữ liệu đang bị gián đoạn. Bạn có thể tải lại trang để tiếp tục trình chiếu ở chế độ an toàn.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B3261E] px-5 py-3 text-base font-semibold text-white hover:bg-[#961f18]"
            >
              <RotateCcw className="h-5 w-5" />
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
