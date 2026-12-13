import React from "react";

/**
 * Global React ErrorBoundary preventing blank white screens on unexpected runtime errors.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected application error.",
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary]", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.assign("/");
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isVi = (localStorage.getItem("lang") || "vi") === "vi";

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#ECEEF2] px-4 text-[#09090B] dark:bg-[#09090B] dark:text-[#F4F4F5]">
        <div className="w-full max-w-md rounded-2xl border border-[#D4D7DF] bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-[#18181B] space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <span className="material-symbols-outlined text-[22px]">error</span>
            </span>
            <div>
              <h1 className="text-base font-extrabold">
                {isVi ? "Đã xảy ra sự cố hiển thị" : "Something went wrong"}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isVi
                  ? "Ứng dụng vừa gặp lỗi ngoài ý muốn. Dữ liệu của bạn vẫn an toàn."
                  : "An unexpected rendering error occurred. Your data remains safe."}
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-[11px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="flex-1 rounded-xl border border-[#D4D7DF] bg-white px-4 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {isVi ? "Về trang chủ" : "Back to Home"}
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 cursor-pointer"
            >
              {isVi ? "Tải lại trang" : "Reload Page"}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
