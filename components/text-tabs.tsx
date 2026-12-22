"use client";

/** Chọn một trong vài giá trị, vẽ bằng chữ: mục đang chọn có nền (DESIGN.md → Lọc). */
export function TextTabs<T extends string | number>({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
  className = "",
}: {
  label: string;
  hideLabel?: boolean;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-1 text-[0.9375rem] ${className}`}>
      {!hideLabel && <span className="mr-2 text-muted-foreground">{label}</span>}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-9 rounded-full px-3.5 transition-colors max-md:min-h-11 ${
              on
                ? "bg-selected font-semibold text-primary"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
