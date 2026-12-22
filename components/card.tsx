// Khối nội dung (DESIGN.md → Khối): nền trắng trên nền trang, viền mảnh, bo 16. Mỗi màn tối đa ba khối, không lồng khối.

export function Card({
  title,
  action,
  className = "",
  children,
}: {
  title?: React.ReactNode;
  /** Tối đa một hành động, bên phải tiêu đề */
  action?: React.ReactNode;
  className?: string;
  /** Không còn tác dụng; giữ để nơi gọi cũ không lỗi. */
  focal?: boolean;
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-surface p-4 md:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {title && <h2 className="text-lg leading-[1.625rem] font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Khối trống: một câu nói mục này để làm gì; nút hành động đặt ngay dưới. */
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="max-w-[60ch] text-[0.9375rem] text-pretty text-muted-foreground">{children}</p>;
}
