/**
 * Nhóm có "lề số" (DESIGN.md → Lề số): con số hoặc chữ lớn đứng ở lề trái, nội dung bên phải; điện thoại thì nằm trên nội dung.
 * Dùng cho nhóm việc theo ngày, mục tiêu kèm tiến độ, ngày trong nhật ký. Đây là cách nhóm duy nhất, không có khung hay thẻ.
 */
export function MarginSection({
  mark,
  word = false,
  note,
  tone = "text",
  label,
  heading = true,
  className = "",
  children,
}: {
  /** "22", "1/5", hoặc chữ ngắn "Trễ" (kèm `word`) */
  mark: React.ReactNode;
  word?: boolean;
  /** Dòng nhỏ dưới con số: "Hôm nay", "Thứ Hai" */
  note?: React.ReactNode;
  /** ink = hôm nay. Đỏ chỉ để báo trễ: Chủ nhật đỏ nằm ở gáy và tờ lịch, không ở đây */
  tone?: "text" | "ink" | "danger";
  /** Tên nhóm cho trình đọc màn hình khi con số tự nó chưa đủ nghĩa: "Thứ Ba, 22/12, hôm nay" */
  label?: string;
  /** false: tiêu đề nhóm nằm trong nội dung (tên mục tiêu), lề chỉ là con số hay ô tích */
  heading?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const color = { text: "", ink: "text-primary", danger: "text-danger" }[tone];
  const Margin = heading ? "h2" : "div";
  return (
    <section className={`lane-grid pt-6 md:pt-7.5 ${className}`}>
      <Margin className="flex items-baseline gap-3 pb-2 md:block md:pt-3 md:pb-0">
        {label && <span className="sr-only">{label}</span>}
        <span aria-hidden={label ? true : undefined} className={`${color} ${word ? "display text-[2.0625rem] md:text-[2.125rem]" : "num text-[2.875rem] md:text-[4.75rem]"} md:block`}>
          {mark}
        </span>
        {note && (
          <span aria-hidden={label ? true : undefined} className={`text-[0.9375rem] md:mt-3 md:text-[1.0625rem] md:block ${tone === "ink" ? "font-semibold" : "text-muted-foreground"}`}>
            {note}
          </span>
        )}
      </Margin>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
