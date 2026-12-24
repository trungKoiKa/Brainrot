"use client";

// Mất mạng vẫn dùng được (SPEC.md mục 5.5): tự lưu các trang chính vào máy, dải báo đang mất mạng, và gửi những gì đã thêm, đã tích.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useDataStamp } from "@/components/links/data-stamp";
import { workdayVN } from "@/lib/date";
import { unsubscribe } from "@/lib/notify";
import { forgetPages, savePages } from "@/lib/offline";
import { flush, forgetSent, useOutbox } from "@/lib/outbox";

/** Lưu sau khi dữ liệu đổi hoặc sang trang khác, đợi người dùng ngơi tay để không giành mạng. Không vẽ gì. */
export function OfflineSaver() {
  const stamp = useDataStamp();
  const pathname = usePathname();
  useEffect(() => {
    const t = setTimeout(() => void savePages(pathname), 6000);
    return () => clearTimeout(t);
  }, [stamp, pathname]);
  return null;
}

/** Đặt ở các trang chưa đăng nhập: người dùng máy sau không xem được bản lưu của người trước. Không vẽ gì. */
export function ForgetSaved() {
  useEffect(() => {
    void forgetPages();
    // Tự đăng xuất hay xoá tài khoản thì thôi nhắc trên máy này; chỉ hết phiên thì vẫn nhắc
    const out = new URLSearchParams(location.search).get("out") ?? "";
    forgetSent(out === "xoa");
    if (!["1", "xoa"].includes(out)) return;
    void unsubscribe();
    sessionStorage.removeItem("note-draft");
  }, []);
  return null;
}

const root = () => document.documentElement;
const watch = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  const o = new MutationObserver(cb);
  o.observe(root(), { attributeFilter: ["data-saved"] });
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
    o.disconnect();
  };
};
/** saved: đang xem bản lưu (public/sw.js đánh dấu); offline: trang vẫn là bản mới nhưng vừa mất mạng */
const read = () => (root().hasAttribute("data-saved") ? "saved" : navigator.onLine ? "" : "offline");

/**
 * Hôm nay là ngày nào. Có mạng thì theo server; mất mạng thì trang có thể là bản lưu từ hôm trước, nên lấy ngày của máy nếu mới hơn:
 * việc thêm và thói quen tích lúc đó phải vào đúng hôm nay.
 */
export function useToday(server: string): string {
  return useSyncExternalStore(
    watch,
    () => (read() && workdayVN() > server ? workdayVN() : server),
    () => server,
  );
}

const time = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" });

/** Đang có mạng mà chưa gửi được (máy chủ lỗi, mạng chập chờn) thì thử lại sau ngần này */
const RETRY = 20_000;

export function OfflineBar() {
  const state = useSyncExternalStore(watch, read, () => "");
  const stamp = useDataStamp();
  const router = useRouter();
  const ops = useOutbox();
  const waiting = ops.filter((o) => !o.sent).length;
  const [stuck, setStuck] = useState<"login" | "failed" | null>(null);

  const send = useCallback(async () => {
    const { sent, problems, stuck: why } = await flush();
    setStuck(why);
    for (const p of problems) toast.error(p, { duration: Infinity });
    if (sent) toast(`Đã gửi ${sent} thay đổi làm lúc mất mạng.`);
    // Vừa nói chuyện được với máy chủ nên refresh() không làm tải lại cả trang: chữ đang gõ dở còn nguyên
    if (sent || problems.length) {
      root().removeAttribute("data-saved");
      router.refresh();
    }
  }, [router]);

  useEffect(() => {
    if (!waiting) return;
    const go = () => navigator.onLine && document.visibilityState === "visible" && void send();
    go();
    const timer = setInterval(go, RETRY);
    document.addEventListener("visibilitychange", go);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", go);
    };
  }, [waiting, send]);

  // Có mạng lại: gửi những gì đang chờ rồi lấy dữ liệu mới, không tải lại trang
  useEffect(() => {
    const back = async () => {
      const saved = root().hasAttribute("data-saved");
      // Báo có mạng chưa chắc đã tới được máy chủ, mà refresh() hỏng thì Next tải lại cả trang
      if (!(await fetch("/manifest.webmanifest", { cache: "no-store" }).catch(() => null))?.ok) return;
      await send();
      if (!saved || !root().hasAttribute("data-saved")) return;
      root().removeAttribute("data-saved");
      router.refresh();
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [router, send]);

  const link = "relative font-semibold text-primary underline underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-2.5";
  return (
    <div role="status" className="sticky top-0 z-20 bg-accent-soft">
      {state ? (
        <p className="mx-auto max-w-[79rem] px-4 py-2 md:px-8">
          {state === "saved" && stamp > 0 ? `Mất mạng, đây là bản lúc ${time.format(stamp)}. ` : "Mất mạng. "}
          {waiting ? `${waiting}\u00a0thay đổi sẽ gửi khi có mạng. ` : "Vẫn thêm và tích việc được. "}
          {state === "saved" && (
            <button type="button" onClick={() => location.reload()} className={link}>
              Thử lại
            </button>
          )}
        </p>
      ) : (
        waiting > 0 &&
        stuck && (
          <p className="mx-auto max-w-[79rem] px-4 py-2 md:px-8">
            {`${waiting} thay đổi làm lúc mất mạng chưa gửi được. `}
            {stuck === "login" ? (
              // Thẻ a thường: phải qua server để nó kiểm lại phiên
              <a href="/today" className={link}>
                Đăng nhập lại để gửi
              </a>
            ) : (
              <button type="button" onClick={() => void send()} className={link}>
                Gửi lại
              </button>
            )}
          </p>
        )
      )}
    </div>
  );
}
