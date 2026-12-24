"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { sendLogDrafts } from "@/components/journal/use-log";
import { dayPhase } from "@/lib/date";

/** Cứ ngần này lại xem đã sang ngày mới chưa, cho trang mở sẵn trên màn hình */
const DAY_CHECK = 60_000;

/**
 * Trang để mở qua đêm: quay lại thì lấy bản của ngày mới, không thì việc và thói quen bị ghi vào hôm qua. Cũng gửi các bản nháp
 * nhật ký còn sót trong máy. Không vẽ gì.
 */
export function DayWatch({ user, value }: { user: string; /** Lúc máy chủ vẽ trang này */ value: number }) {
  const router = useRouter();
  /** Đã lấy bản mới cho mốc này rồi mà vẫn lệch thì là đồng hồ của máy sai: không lấy đi lấy lại */
  const asked = useRef("");
  useEffect(() => {
    let checking = false;
    const check = async () => {
      const now = dayPhase();
      if (checking || document.visibilityState !== "visible" || now === dayPhase(new Date(value)) || now === asked.current) return;
      checking = true;
      // refresh() lúc không tới được máy chủ thì Next tải lại cả trang
      const reachable = (await fetch("/manifest.webmanifest", { cache: "no-store" }).catch(() => null))?.ok;
      checking = false;
      if (!reachable) return;
      asked.current = now;
      router.refresh();
    };
    const run = () => void check();
    run();
    const timer = setInterval(run, DAY_CHECK);
    document.addEventListener("visibilitychange", run);
    for (const e of ["focus", "pageshow", "online"]) window.addEventListener(e, run);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
      for (const e of ["focus", "pageshow", "online"]) window.removeEventListener(e, run);
    };
  }, [router, value]);
  useEffect(() => {
    const go = () => navigator.onLine && void sendLogDrafts(user);
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [user]);
  return null;
}
