/** Năm mục, cùng tên và thứ tự ở gáy lịch (máy tính) và thanh dưới (điện thoại). `also`: trang con thuộc mục đó. */
export type NavItem = { href: string; label: string; also?: string };

export const NAV: readonly NavItem[] = [
  { href: "/today", label: "Hôm nay" },
  { href: "/tasks", label: "Việc" },
  { href: "/habits", label: "Thói quen" },
  { href: "/goals", label: "Mục tiêu" },
  { href: "/journal", label: "Ghi chép", also: "/knowledge" },
];

export const isCurrent = (item: NavItem, pathname: string) => pathname.startsWith(item.href) || (item.also ? pathname.startsWith(item.also) : false);
