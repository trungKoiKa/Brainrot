// Bật, tắt thông báo nhắc trên máy này (phía trình duyệt). Phía máy chủ: lib/push.ts.

export type NotifyState =
  | "ready"
  /** iPhone, iPad: phải thêm vào màn hình chính rồi mở từ đó mới có thông báo */
  | "install-first"
  /** Người dùng đã chặn thông báo của trang này */
  | "blocked"
  | "none";

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function notifyState(): NotifyState {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return isIos() ? "install-first" : "none";
  return Notification.permission === "denied" ? "blocked" : "ready";
}

/** `serviceWorker.ready` chờ mãi nếu trình duyệt không đăng ký được sw.js. */
async function push(): Promise<PushManager | null> {
  const reg = await navigator.serviceWorker?.getRegistration();
  return reg?.active ? reg.pushManager : null;
}

/** Địa chỉ đang bật trên máy này, null nếu chưa. */
export async function currentEndpoint(): Promise<string | null> {
  return (await (await push())?.getSubscription())?.endpoint ?? null;
}

/** Xin quyền rồi lấy địa chỉ. null = người dùng không cho hoặc trình duyệt không hỗ trợ. */
export async function subscribe(publicKey: string): Promise<string | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const manager = await push();
  if (!manager) return null;
  const options = { userVisibleOnly: true, applicationServerKey: publicKey };
  try {
    return (await manager.subscribe(options)).endpoint;
  } catch {
    // Còn địa chỉ cũ tạo bằng khoá khác (đã đổi AUTH_SECRET): bỏ rồi xin lại
    await (await manager.getSubscription())?.unsubscribe();
    return manager.subscribe(options).then((s) => s.endpoint, () => null);
  }
}

export async function unsubscribe(): Promise<void> {
  await (await (await push())?.getSubscription())?.unsubscribe().catch(() => false);
}
