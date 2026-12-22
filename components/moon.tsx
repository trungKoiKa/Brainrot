// Vầng trăng đầy dần: cách vẽ duy nhất cho mọi tiến độ (DESIGN.md → Trăng). Phần sáng tỉ lệ đúng với `value` (0..1).
// Luôn đặt cạnh số ("6/30 ngày"); màu không bao giờ là thông tin duy nhất.

export function Moon({ value, size = 40, label, future = false, className = "" }: { value: number; size?: number; /** Chữ cho trình đọc màn hình; bỏ trống nếu số đã ghi ngay cạnh */ label?: string; /** Kỳ chưa tới: chỉ vẽ vòng nét đứt */ future?: boolean; className?: string }) {
  const k = Math.min(1, Math.max(0, value));
  const r = 48;
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className={`shrink-0 ${className}`} {...a11y}>
      {future ? (
        <circle r={r - 1} fill="none" className="stroke-input-border" strokeWidth={100 / size} strokeDasharray="8 8" />
      ) : (
        <>
          <circle r={r} className="fill-moon-empty stroke-input-border" strokeWidth={100 / size} />
          {k > 0 && (
            <path
              d={k === 1 ? `M0,${-r} A${r},${r} 0 1 1 0,${r} A${r},${r} 0 1 1 0,${-r}` : `M0,${-r} A${r},${r} 0 0 1 0,${r} A${r * Math.abs(1 - 2 * k)},${r} 0 0 ${k > 0.5 ? 1 : 0} 0,${-r}`}
              className="fill-moon stroke-moon-edge"
              strokeWidth={150 / size}
              strokeLinejoin="round"
            />
          )}
          {/* Vài miệng hố mờ để nhìn ra là trăng, kể cả lúc chưa sáng; cỡ nhỏ thì bỏ cho khỏi bẩn */}
          {size >= 32 && (
            <g className="fill-foreground" opacity={0.08}>
              <circle cx={-16} cy={-18} r={11} />
              <circle cx={18} cy={6} r={8} />
              <circle cx={-8} cy={22} r={6} />
            </g>
          )}
        </>
      )}
    </svg>
  );
}
