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
  className = "",
  children,
}: {
  /** "22", "1/5", hoặc chữ ngắn "Trễ" (kèm `word`) */
  mark: React.ReactNode;
  word?: boolean;
  /** Dòng nhỏ dưới con số: "Hôm nay", "Thứ Hai" */
  note?: React.ReactNode;
  /** day = mực của hôm nay (Chủ nhật thành đỏ) */
  tone?: "text" | "ink" | "day" | "danger";
  /** Tên nhóm cho trình đọc màn hình khi con số tự nó chưa đủ nghĩa: "Thứ Ba, 22/12, hôm nay" */
  label?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const color = { text: "", ink: "text-primary", day: "text-day", danger: "text-danger" }[tone];
  return (
    <section className={`grid gap-x-8.5 pt-6 md:grid-cols-[9.375rem_minmax(0,1fr)] md:pt-7.5 ${className}`}>
      <h2 className="flex items-baseline gap-3 pb-2 md:block md:pt-3 md:pb-0">
        {label && <span className="sr-only">{label}</span>}
        <span aria-hidden={label ? true : undefined} className={`${color} ${word ? "display text-[2.0625rem] md:text-[2.5rem]" : "num text-[2.875rem] md:text-[4.75rem]"} md:block`}>
          {mark}
        </span>
        {note && (
          <span aria-hidden={label ? true : undefined} className={`text-base md:mt-3 md:block ${tone === "day" ? "font-semibold" : "text-muted-foreground"}`}>
            {note}
          </span>
        )}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
