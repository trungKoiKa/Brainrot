// Mục của trang (DESIGN.md): tiêu đề + nội dung trên nền trang, không khung, không nền riêng. Các mục cách nhau 40px.

export function Card({
  title,
  action,
  className = "",
  focal = false,
  children,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** Mục tiêu điểm của trang: tiêu đề lớn hơn một bậc. */
  focal?: boolean;
  /** Không còn tác dụng (thời có khung); giữ để nơi gọi cũ không lỗi. */
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`min-w-0 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {title && <h2 className={`font-bold ${focal ? "text-xl" : "text-base"}`}>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-pretty text-muted-foreground">{children}</p>;
}
