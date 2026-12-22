"use client";

// Mất mạng vẫn xem được (SPEC.md mục 5.5): tự lưu các trang chính vào máy, và dải báo đang mất mạng.

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDataStamp } from "@/components/links/data-stamp";
import { unsubscribe } from "@/lib/notify";
import { forgetPages, savePages } from "@/lib/offline";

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
    if (["1", "xoa"].includes(new URLSearchParams(location.search).get("out") ?? "")) void unsubscribe();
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

const time = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" });

export function OfflineBar() {
  const state = useSyncExternalStore(watch, read, () => "");
  const stamp = useDataStamp();
  const router = useRouter();
  const saved = useRef(false);
  useEffect(() => {
    saved.current = state === "saved";
  }, [state]);

  // Có mạng lại: lấy dữ liệu mới mà không tải lại trang, để chữ đang gõ dở còn nguyên
  useEffect(() => {
    const back = async () => {
      if (!saved.current) return;
      // Báo có mạng chưa chắc đã tới được máy chủ, mà refresh() hỏng thì Next tải lại cả trang
      if (!(await fetch("/manifest.webmanifest", { cache: "no-store" }).catch(() => null))?.ok) return;
      root().removeAttribute("data-saved");
      router.refresh();
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [router]);

  return (
    <div role="status" className="sticky top-0 z-20 bg-accent-soft">
      {state && (
        <p className="mx-auto max-w-[79rem] px-4 py-2 md:px-8">
          {state === "saved" && stamp > 0 ? `Mất mạng, chỉ xem được bản lúc ${time.format(stamp)}. ` : "Mất mạng, chỉ xem được. "}
          {state === "saved" && (
            <button type="button" onClick={() => location.reload()} className="relative font-semibold text-primary underline underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-2.5">
              Thử lại
            </button>
          )}
        </p>
      )}
    </div>
  );
}
