import { useId, useState } from "react";
import { useLanguage } from "../context/LanguageContext";

function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileIcon(file) {
  const mime = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic)$/.test(name)) return "image";
  if (mime.startsWith("video/") || /\.(mp4|mov|webm|mkv)$/.test(name)) return "movie";
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "picture_as_pdf";
  return "description";
}

function mergeUniqueFiles(existing, incoming, multiple, maxFiles) {
  if (!multiple) {
    return incoming.slice(0, 1);
  }
  const seen = new Set(existing.map((f) => `${f.name}:${f.size}:${f.lastModified}`));
  const merged = [...existing];
  for (const file of incoming) {
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(file);
    }
  }
  return maxFiles ? merged.slice(0, maxFiles) : merged;
}

export default function FileUploadDropzone({
  files = [],
  onChange,
  multiple = true,
  maxFiles = 8,
  maxSizeMb = 10,
  accept = "image/*,video/*,application/pdf",
  compact = false,
  disabled = false,
  buttonLabel,
  helperText,
  className = "",
}) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  const handleFilesSelected = (fileList) => {
    const incoming = Array.from(fileList || []).filter(Boolean);
    if (incoming.length === 0) return;
    onChange?.(mergeUniqueFiles(files, incoming, multiple, maxFiles));
  };

  const handleInputChange = (e) => {
    handleFilesSelected(e.target.files);
    // Reset value so picking the same file again after removing still fires onChange
    e.target.value = "";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFilesSelected(e.dataTransfer?.files);
  };

  const handleRemove = (idx) => {
    onChange?.(files.filter((_, i) => i !== idx));
  };

  const ctaText =
    buttonLabel ||
    (multiple
      ? tr("Chọn tệp từ thiết bị", "Choose Files")
      : tr("Chọn tệp đính kèm", "Choose File"));

  const defaultHint = multiple
    ? tr(
        `Ảnh, Video, PDF • Tối đa ${maxFiles} tệp (≤ ${maxSizeMb}MB/tệp)`,
        `Images, Video, PDF • Up to ${maxFiles} files (≤ ${maxSizeMb}MB each)`
      )
    : tr(
        `Ảnh, PDF • Tối đa 1 tệp (≤ ${maxSizeMb}MB)`,
        `Image or PDF • 1 file max (≤ ${maxSizeMb}MB)`
      );

  return (
    <div className={`space-y-2.5 ${className}`}>
      <label
        htmlFor={inputId}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition focus-within:ring-2 focus-within:ring-[#2563EB] focus-within:ring-offset-1 dark:focus-within:ring-offset-[#121216] ${
          compact ? "px-3.5 py-3" : "px-4 py-5"
        } ${
          disabled
            ? "cursor-not-allowed opacity-50 border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B]"
            : dragging
              ? "border-[#2563EB] bg-[#EFF6FF] dark:border-[#3B82F6] dark:bg-[#2563EB]/15"
              : "border-[#B9BECB] bg-white hover:border-[#2563EB] hover:bg-[#F8FAFC] dark:border-zinc-700 dark:bg-[#121216] dark:hover:border-[#3B82F6] dark:hover:bg-[#18181B]"
        }`}
      >
        <input
          id={inputId}
          type="file"
          multiple={multiple}
          accept={accept}
          disabled={disabled}
          onChange={handleInputChange}
          className="sr-only"
        />

        <div className={`flex items-center justify-center gap-3 ${compact ? "flex-wrap" : "flex-col"}`}>
          {!compact && (
            <span className="flex h-10 w-10 items-center justify-center rounded-md border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] transition group-hover:scale-105 dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#60A5FA]">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                cloud_upload
              </span>
            </span>
          )}

          <div className={compact ? "flex flex-wrap items-center justify-center gap-2.5" : "space-y-1.5"}>
            <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#18181B] bg-[#18181B] px-3.5 py-1.5 text-xs font-bold text-white transition group-hover:border-[#2563EB] group-hover:bg-[#2563EB] dark:border-[#3B82F6] dark:bg-[#2563EB] dark:group-hover:bg-[#3B82F6]">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                upload_file
              </span>
              <span>{ctaText}</span>
            </span>

            <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              {dragging
                ? tr("Thả tệp vào đây để đính kèm", "Drop files here to attach")
                : tr("hoặc kéo thả tệp trực tiếp vào khung này", "or drag & drop files directly here")}
            </p>
          </div>
        </div>

        <p className="mt-2 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
          {helperText || defaultHint}
        </p>
      </label>

      {files.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              {tr(`Đã chọn ${files.length} tệp`, `${files.length} file(s) selected`)}
            </span>
            {files.length > 1 && !disabled && (
              <button
                type="button"
                onClick={() => onChange?.([])}
                className="font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
              >
                {tr("Xóa tất cả", "Clear all")}
              </button>
            )}
          </div>

          <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
            {files.map((file, idx) => (
              <li
                key={`${file.name}-${file.size}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-md border border-[#D4D7DF] bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-700 dark:bg-[#121216]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-[#60A5FA] shrink-0"
                    aria-hidden="true"
                  >
                    {getFileIcon(file)}
                  </span>
                  <span className="truncate font-semibold text-zinc-900 dark:text-zinc-100" title={file.name}>
                    {file.name}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    {formatFileSize(file.size)}
                  </span>
                </div>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={tr(`Gỡ tệp ${file.name}`, `Remove ${file.name}`)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">close</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
