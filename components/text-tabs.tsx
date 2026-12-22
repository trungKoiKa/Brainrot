"use client";

/** Chọn một trong vài giá trị, vẽ bằng chữ: mục đang chọn đậm và có gạch chân (DESIGN.md → Lọc). */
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
    <div role="group" aria-label={label} className={`-ml-2 flex flex-wrap items-center gap-x-1 text-sm ${className}`}>
      {!hideLabel && <span className="mr-2 ml-2 text-ink-3">{label}</span>}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-8 rounded-md px-2 transition-colors max-md:min-h-10 ${
              on
                ? "font-semibold text-foreground underline decoration-foreground decoration-2 underline-offset-[6px]"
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
