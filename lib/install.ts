// Cài Brainrot như một ứng dụng (SPEC.md mục 5.5). Trình duyệt báo "cài được" một lần lúc mở trang, giữ lại để dòng trong Cài đặt dùng.

type InstallPrompt = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> };
export type InstallState =
  /** Có sẵn hộp cài của trình duyệt */
  | "ready"
  /** iPhone, iPad: chỉ cài được từ nút Chia sẻ */
  | "ios"
  /** Đang chạy như ứng dụng, hoặc trình duyệt không cài được */
  | "none";

let waiting: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Gọi một lần khi app mở: nhận lời báo cài được và bật trang báo mất mạng. */
export function watchInstall(): () => void {
  const ready = (e: Event) => {
    e.preventDefault(); // không để trình duyệt tự bật dải mời
    waiting = e as InstallPrompt;
    changed();
  };
  const installed = () => {
    waiting = null;
    changed();
  };
  window.addEventListener("beforeinstallprompt", ready);
  window.addEventListener("appinstalled", installed);
  if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  return () => {
    window.removeEventListener("beforeinstallprompt", ready);
    window.removeEventListener("appinstalled", installed);
  };
}

export const subscribeInstall = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function installState(): InstallState {
  if (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "none";
  if (waiting) return "ready";
  // iPad tự nhận là Mac nhưng có cảm ứng
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "ios" : "none";
}

export async function install() {
  const p = waiting;
  if (!p) return;
  waiting = null; // mỗi lời báo chỉ dùng được một lần
  await p.prompt();
  await p.userChoice;
  changed();
}
