import { unstable_rethrow } from "next/navigation";

/** Câu báo khi không gọi được máy chủ. */
export const OFFLINE = "Mất kết nối, thử lại sau.";

/**
 * Gọi Server Action; mất mạng thì trả lỗi thường thay vì ném ra ngoài. Lỗi ném trong transition làm cả trang rơi vào
 * error.tsx, trong khi người dùng chỉ cần biết thao tác vừa rồi chưa được lưu.
 */
export async function reach<T extends object>(call: () => Promise<T>): Promise<T | { ok: false; error: string; message: string }> {
  try {
    return await call();
  } catch (e) {
    unstable_rethrow(e); // redirect() trong action (đăng nhập, đăng ký, xoá tài khoản) cũng ném ra ngoài: để Next xử lý
    return { ok: false, error: OFFLINE, message: OFFLINE };
  }
}
