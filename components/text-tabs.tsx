/** Gạch chân chỉ dài bằng chữ, nên mục đầu và cuối thẳng mép nội dung */
export const underline = "after:absolute after:bottom-0 after:h-[3px] after:bg-primary";

export const textTab = (on: boolean) =>
  `relative flex min-h-11 items-center gap-2 px-3 transition-colors ${on ? `font-semibold ${underline} after:inset-x-3` : "text-muted-foreground hover:text-foreground"}`;

/** Chọn một trong vài giá trị, vẽ bằng chữ: mục đang chọn đậm và có gạch chân (DESIGN.md → Lọc). */
export function TextTabs<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className = "",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={textTab(o.value === value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
