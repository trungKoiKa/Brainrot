import { toast } from "sonner";

/** Gọi Server Action; lỗi (kể cả mất mạng) thì báo bằng toast và trả null. */
export async function attempt<T extends { ok: true }>(call: () => Promise<T | { ok: false; error: string }>): Promise<T | null> {
  try {
    const res = await call();
    if (res.ok) return res;
    toast.error(res.error);
  } catch {
    toast.error("Mất kết nối, thử lại sau.");
  }
  return null;
}
