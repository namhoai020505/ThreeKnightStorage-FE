import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import { getDefaultRouteForUser } from "../constants/roles";

export default function NotFoundPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const homePath = getDefaultRouteForUser(user);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ECEEF2] px-4 text-[#09090B] dark:bg-[#09090B] dark:text-[#F4F4F5]">
      <div className="w-full max-w-md rounded-2xl border border-[#D4D7DF] bg-white p-7 text-center shadow-sm dark:border-zinc-800 dark:bg-[#121216] space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[#D4D7DF] bg-[#F4F5F8] font-mono text-lg font-black text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100">
          404
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-extrabold tracking-tight">
            {isVi ? "Không tìm thấy trang" : "Page Not Found"}
          </h1>
          <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {isVi
              ? "Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển sang mục khác."
              : "The page you are looking for does not exist or has been moved."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex-1 rounded-md border border-[#D4D7DF] bg-white px-4 py-2 text-xs font-bold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {isVi ? "Quay lại" : "Go Back"}
          </button>
          <button
            type="button"
            onClick={() => navigate(homePath, { replace: true })}
            className="flex-1 rounded-md bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
          >
            {isVi ? "Về trang chính" : "Back to Home"}
          </button>
        </div>
      </div>
    </div>
  );
}
