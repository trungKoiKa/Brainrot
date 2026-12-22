export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/**
 * Chạy đồng bộ trong <head>, trước khi vẽ: theme đã lưu (không có thì theo hệ điều hành), và Chủ nhật thì đánh dấu để gáy
 * lịch đổi sang đỏ. Ngày đổi lúc 4:00 giờ Việt Nam như màn Hôm nay (`workdayVN`): UTC+7 trừ 4 giờ = UTC+3.
 * Giữ ES5 thuần vì chạy trước khi bundle được nạp.
 */
export const THEME_INIT_SCRIPT = `(function(){var h=document.documentElement;try{if(new Date(Date.now()+108e5).getUTCDay()===0)h.setAttribute("data-day","cn");var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}h.setAttribute("data-theme",t)}catch(e){}})()`;

export function readStoredTheme(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // localStorage bị chặn (chế độ riêng tư…) → chỉ đổi trong phiên hiện tại
  }
}

export function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Đặt lại data-theme, data-day trên <html>: chế độ dev vẽ lại trang làm mất giá trị do script đặt; production là no-op. */
export function applyPage(theme: Theme = readStoredTheme() ?? systemTheme()) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  if (new Date(Date.now() + 3 * 3_600_000).getUTCDay() === 0) root.setAttribute("data-day", "cn");
}
