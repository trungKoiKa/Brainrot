/**
 * Đầu trang: tên trang chữ lớn, việc phụ (lọc, đổi cách xem) căn phải cùng hàng. Không có câu phụ: nhìn là biết trang để làm gì.
 * `children` đứng ngay sau tên (nút lùi / tới kỳ).
 */
export function PageHeader({ title, aside, children }: { title: React.ReactNode; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-1.5 md:mb-7">
      {/* Điện thoại: nút lùi / tới luôn ở mép phải, tên kỳ dài hay ngắn cũng không xê dịch */}
      <div className={`mr-auto flex min-w-0 flex-wrap items-center gap-x-1.5 ${children ? "max-md:w-full" : ""}`}>
        <h1 className={`display text-[2.375rem] text-balance md:text-[3.25rem] ${children ? "max-md:min-w-0 max-md:flex-1" : ""}`}>{title}</h1>
        {children}
      </div>
      {aside}
    </header>
  );
}
