import { toast } from "sonner";
import { reach } from "@/lib/reach";

/** Toast "Hoàn tác" hiện 8 giây (SPEC.md mục 6), ở lại lâu hơn khi đang rê chuột hay có con trỏ bàn phím ở trong. */
export const UNDO_MS = 8000;

/** Tên dài trong câu báo thì cắt bớt: dải báo không được che nửa màn hình điện thoại */
const brief = (message: string) => message.replace(/“([^”]{41,})”/g, (_, name: string) => `“${name.slice(0, 39).trimEnd()}…”`);

/** Báo một thao tác vừa làm kèm nút "Hoàn tác". Không có `onUndo` thì chỉ báo (vẫn giữ 8 giây cho đồng bộ). */
export function undoToast(message: string, onUndo?: () => void) {
  const click = () => {
    // Dải báo sắp mất cùng nút đang giữ con trỏ. Chỗ gọi tự đưa con trỏ tới chỗ khác thì chạy sau dòng này.
    requestAnimationFrame(() => (document.querySelector<HTMLElement>("[role=dialog]") ?? document.querySelector<HTMLElement>("main"))?.focus({ preventScroll: true }));
    onUndo?.();
  };
  // sonner chỉ dừng đếm khi rê chuột, nên tự đếm: đang dùng tới dải báo thì xem lại sau một lúc
  const id = toast(brief(message), { duration: Infinity, action: onUndo ? { label: "Hoàn tác", onClick: click } : undefined });
  const close = () => {
    const busy = document.querySelector("[data-sonner-toaster]:hover") ?? document.activeElement?.closest("[data-sonner-toaster]");
    if (busy) setTimeout(close, 2000);
    else toast.dismiss(id);
  };
  setTimeout(close, UNDO_MS);
  return id;
}

/**
 * Chữ người dùng vừa gõ mà lưu lỗi, lúc ô nhập không còn giữ được nó nữa: câu báo ở lại tới khi "Thử lại" lưu được hoặc bấm đóng.
 * `start`: "Chưa lưu được “…”.". `call` lưu xong thì tự báo, không thì truyền `done`.
 */
export function retryToast(start: string, reason: string, call: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) {
  toast.error(`${start} ${reason}`, {
    duration: Infinity,
    action: {
      label: "Thử lại",
      onClick: async () => {
        const res = await reach(call);
        if (!res.ok) retryToast(start, res.error, call, done);
        else if (done) toast(done);
      },
    },
  });
}
