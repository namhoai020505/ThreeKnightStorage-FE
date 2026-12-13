import React, { useState, useRef, useEffect, useId, useMemo, useCallback } from "react";
import { ChevronDown, Check } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

export interface SelectOption {
  value: string | number;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface SelectDropdownProps {
  id?: string;
  name?: string;
  label?: string;
  ariaLabel?: string;
  "aria-label"?: string;
  value?: string | number | null;
  defaultValue?: string | number | null;
  options?: SelectOption[];
  onChange?: (val: any) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  children?: React.ReactNode;
}

export const SelectDropdown: React.FC<SelectDropdownProps> = ({
  id,
  name,
  label,
  ariaLabel,
  "aria-label": nativeAriaLabel,
  value,
  defaultValue,
  options = [],
  onChange,
  placeholder,
  disabled = false,
  required = false,
  className = "",
  triggerClassName = "",
  menuClassName = "",
  children,
}) => {
  const { t } = useLanguage();
  const effectivePlaceholder = placeholder ?? t("common.select_option", "Chọn một tùy chọn...");
  const generatedId = useId();
  const selectId = id || generatedId;
  const labelId = `${selectId}-label`;
  const listboxId = `${selectId}-listbox`;

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [uncontrolledValue, setUncontrolledValue] = useState<string | number>(
    defaultValue ?? ""
  );

  const isControlled = value !== undefined && value !== null;
  const currentValue = isControlled ? value : uncontrolledValue;

  // Extract options from props or children (<option value="xyz">Label</option>)
  const parsedOptions: SelectOption[] = useMemo(() => {
    if (options && options.length > 0) {
      return options;
    }
    const extracted: SelectOption[] = [];
    React.Children.forEach(children, (child) => {
      if (
        React.isValidElement(child) &&
        (child.type === "option" || (child.props && "value" in (child.props as object)))
      ) {
        const props = child.props as any;
        const val = props.value;
        const lbl = props.children || props.label || String(val);
        extracted.push({
          value: val,
          label: lbl,
          disabled: Boolean(props.disabled),
        });
      }
    });
    return extracted;
  }, [options, children]);

  const selectedIndex = useMemo(
    () => parsedOptions.findIndex((opt) => String(opt.value) === String(currentValue)),
    [parsedOptions, currentValue]
  );

  const selectedOption = selectedIndex >= 0 ? parsedOptions[selectedIndex] : undefined;

  const findNextEnabledIndex = useCallback(
    (startIndex: number, step: 1 | -1) => {
      const len = parsedOptions.length;
      if (len === 0) return -1;
      for (let i = 1; i <= len; i += 1) {
        const idx = (startIndex + step * i + len) % len;
        if (!parsedOptions[idx]?.disabled) return idx;
      }
      return -1;
    },
    [parsedOptions]
  );

  const findEdgeEnabledIndex = useCallback(
    (fromEnd: boolean) => {
      const len = parsedOptions.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const idx = fromEnd ? len - 1 - i : i;
        if (!parsedOptions[idx]?.disabled) return idx;
      }
      return -1;
    },
    [parsedOptions]
  );

  const openMenu = useCallback(
    (initialIdx?: number) => {
      if (disabled) return;
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        setOpenUpward(spaceBelow < 240 && spaceAbove > spaceBelow);
      }
      const targetIdx =
        initialIdx !== undefined
          ? initialIdx
          : selectedIndex >= 0 && !parsedOptions[selectedIndex]?.disabled
          ? selectedIndex
          : findEdgeEnabledIndex(false);
      setActiveIndex(targetIdx);
      setIsOpen(true);
    },
    [disabled, selectedIndex, parsedOptions, findEdgeEnabledIndex]
  );

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    setActiveIndex(-1);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  // Scroll highlighted option into view during keyboard navigation
  useEffect(() => {
    if (isOpen && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [isOpen, activeIndex]);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return undefined;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleSelect = useCallback(
    (opt: SelectOption) => {
      if (opt.disabled) return;
      if (!isControlled) {
        setUncontrolledValue(opt.value);
      }
      setIsOpen(false);
      setActiveIndex(-1);
      if (onChange) {
        onChange({
          target: {
            value: opt.value,
            name: name || "",
            id: selectId,
          },
          currentTarget: {
            value: opt.value,
            name: name || "",
            id: selectId,
          },
          value: opt.value,
        });
      }
      triggerRef.current?.focus();
    },
    [isControlled, onChange, name, selectId]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        openMenu(selectedIndex >= 0 ? selectedIndex : findEdgeEnabledIndex(false));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        openMenu(selectedIndex >= 0 ? selectedIndex : findEdgeEnabledIndex(true));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const base = activeIndex >= 0 ? activeIndex : selectedIndex;
        setActiveIndex(findNextEnabledIndex(base, 1));
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        const base = activeIndex >= 0 ? activeIndex : selectedIndex;
        setActiveIndex(findNextEnabledIndex(base >= 0 ? base : 0, -1));
        break;
      }
      case "Home": {
        e.preventDefault();
        setActiveIndex(findEdgeEnabledIndex(false));
        break;
      }
      case "End": {
        e.preventDefault();
        setActiveIndex(findEdgeEnabledIndex(true));
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        if (activeIndex >= 0 && parsedOptions[activeIndex]) {
          handleSelect(parsedOptions[activeIndex]);
        } else {
          closeMenu(true);
        }
        break;
      }
      case "Escape": {
        e.preventDefault();
        closeMenu(true);
        break;
      }
      case "Tab": {
        closeMenu(false);
        break;
      }
      default:
        break;
    }
  };

  const resolvedAriaLabel = ariaLabel || nativeAriaLabel || (!label ? effectivePlaceholder : undefined);
  const activeOptionId =
    isOpen && activeIndex >= 0 ? `${selectId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label
          id={labelId}
          htmlFor={selectId}
          className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
        >
          {label}
          {required && <span className="ml-0.5 text-red-600 dark:text-red-400">*</span>}
        </label>
      )}

      {/* Hidden input for native HTML form submissions */}
      {name && (
        <input
          type="hidden"
          name={name}
          value={String(currentValue ?? "")}
          required={required}
        />
      )}

      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        role="combobox"
        disabled={disabled}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : resolvedAriaLabel}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-[#D4D7DF] bg-white px-3.5 text-xs font-medium text-zinc-950 transition-colors hover:border-[#B9BECB] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:border-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB]/20 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-900 dark:focus-visible:border-[#3B82F6] dark:focus-visible:ring-[#3B82F6]/25 cursor-pointer ${
          disabled ? "opacity-50 cursor-not-allowed" : ""
        } ${
          isOpen
            ? "border-[#2563EB] ring-2 ring-[#2563EB]/20 dark:border-[#3B82F6] dark:ring-[#3B82F6]/25"
            : ""
        } ${triggerClassName}`}
      >
        <span
          className={`truncate ${
            selectedOption
              ? "text-zinc-900 dark:text-zinc-100 font-medium"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          {selectedOption ? selectedOption.label : effectivePlaceholder}
        </span>

        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`shrink-0 text-zinc-500 transition-transform duration-150 dark:text-zinc-400 ${
            isOpen ? "rotate-180 text-zinc-900 dark:text-zinc-100" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : resolvedAriaLabel}
          tabIndex={-1}
          className={`absolute left-0 z-[99999] max-h-64 min-w-full w-max max-w-[min(92vw,24rem)] overflow-y-auto overscroll-contain rounded-lg border border-[#D4D7DF] bg-white p-1.5 shadow-[0_16px_36px_rgba(9,9,11,0.14)] dark:border-zinc-800 dark:bg-[#18181B] dark:shadow-[0_16px_36px_rgba(0,0,0,0.68)] ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } ${menuClassName}`}
        >
          {parsedOptions.length === 0 ? (
            <div className="px-3 py-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {t("common.no_options", "Không có tùy chọn nào")}
            </div>
          ) : (
            parsedOptions.map((opt, idx) => {
              const isSelected = String(opt.value) === String(currentValue);
              const isActive = idx === activeIndex;
              return (
                <div
                  key={String(opt.value)}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  id={`${selectId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  onMouseEnter={() => {
                    if (!opt.disabled) setActiveIndex(idx);
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(opt);
                  }}
                  className={`flex items-center justify-between rounded-md px-3 py-2 text-xs transition-colors ${
                    opt.disabled
                      ? "cursor-not-allowed opacity-40"
                      : isSelected
                      ? "cursor-pointer bg-[#EFF6FF] font-semibold text-[#1D4ED8] dark:bg-[#2563EB]/20 dark:text-[#93C5FD]"
                      : isActive
                      ? "cursor-pointer bg-[#F4F5F8] font-medium text-zinc-950 dark:bg-zinc-800 dark:text-white"
                      : "cursor-pointer text-zinc-700 hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                  }`}
                >
                  <span className="truncate pr-2">{opt.label}</span>
                  {isSelected && (
                    <Check
                      size={14}
                      aria-hidden="true"
                      className="ml-2 shrink-0 text-blue-600 dark:text-blue-400"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default SelectDropdown;
