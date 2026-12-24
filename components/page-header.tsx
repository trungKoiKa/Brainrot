/**
 * Đầu trang: tên trang chữ lớn, việc phụ (lọc, đổi cách xem) căn phải cùng hàng. Không có câu phụ: nhìn là biết trang để làm gì.
 * `children` đứng ngay sau tên, điện thoại thì xuống dòng (kỳ đang xem và nút lùi / tới).
 */
export function PageHeader({ title, aside, children }: { title: React.ReactNode; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-1.5 md:mb-7">
      <div className={`mr-auto flex min-w-0 flex-wrap items-center gap-x-1.5 ${children ? "max-md:w-full" : ""}`}>
        <h1 className="display text-[2.375rem] text-balance md:text-[3.25rem]">{title}</h1>
        {children}
      </div>
      {aside}
    </header>
  );
}
