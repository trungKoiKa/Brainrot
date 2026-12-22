// Giữ con trỏ bàn phím ở chỗ hợp lý sau khi React vẽ lại (không để rơi về đầu trang, WCAG 2.4.3).

/** Focus phần tử đầu tiên khớp `selector` ở khung hình kế tiếp. */
export const focusSoon = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());

const newestUndo = () => document.querySelector<HTMLElement>('[data-sonner-toast][data-front="true"] [data-button]');

/**
 * Focus nút "Hoàn tác" của toast vừa gọi (sau khi dòng vừa thao tác biến mất). Toast hiện muộn vài khung hình, nên chờ tới khi
 * có nút khác với nút của toast cũ; quá nửa giây thì thôi.
 */
export function focusUndo() {
  const old = newestUndo();
  const wait = (left: number) =>
    requestAnimationFrame(() => {
      const now = newestUndo();
      if (now && now !== old) now.focus();
      else if (left > 0) wait(left - 1);
    });
  wait(30);
}
