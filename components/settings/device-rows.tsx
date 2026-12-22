"use client";

// Ba dòng Cài đặt gắn với máy đang dùng: cài như ứng dụng, nhắc mỗi ngày, tải dữ liệu về (SPEC.md mục 5.5).

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { reminderHourAction, saveReminderAction, stopReminderAction } from "@/app/actions/remind";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, hourVN, workdayVN } from "@/lib/date";
import { install, installState, subscribeInstall } from "@/lib/install";
import { currentEndpoint, notifyState, subscribe, unsubscribe } from "@/lib/notify";
import { reach } from "@/lib/reach";
import { FIRST_HOUR, LAST_HOUR, dailyReminderIcs, isTime } from "@/lib/reminder";
import { SettingRow } from "./settings-forms";

/** Chỉ hiện khi máy này cài được. */
export function InstallRow() {
  const state = useSyncExternalStore(subscribeInstall, installState, () => "none" as const);
  if (state === "none") return null;
  return (
    <SettingRow title="Cài lên máy này">
      {state === "ready" ? (
        <Button onClick={() => void install()}>Cài Brainrot</Button>
      ) : (
        <p className="max-w-md text-pretty">Trong Safari, bấm nút Chia sẻ rồi chọn “Thêm vào MH chính”. Brainrot sẽ nằm cạnh các ứng dụng khác.</p>
      )}
    </SettingRow>
  );
}

const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => String(FIRST_HOUR + i));
const hourLabels = Object.fromEntries(HOURS.map((h) => [h, `${h} giờ`]));

/** Nhắc bằng thông báo của máy này; máy không có thông báo thì dùng ứng dụng Lịch. */
export function ReminderRow({ publicKey }: { publicKey: string }) {
  const can = useSyncExternalStore(noSubscribe, notifyState, () => "none" as const);
  /** Giờ đang bật trên máy này; undefined = đang xem */
  const [on, setOn] = useState<number | null | undefined>(undefined);
  const [hour, setHour] = useState("20");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  useEffect(() => {
    if (can !== "ready") return;
    let here = true;
    (async () => {
      const endpoint = await currentEndpoint();
      const saved = endpoint ? (await reach(() => reminderHourAction(endpoint))) : null;
      if (!here) return;
      const h = saved && "hour" in saved ? saved.hour : null;
      setOn(h);
      if (h) setHour(String(h));
    })().catch(() => here && setOn(null));
    return () => {
      here = false;
    };
  }, [can]);

  const save = (h: string) =>
    startTransition(async () => {
      setError("");
      const endpoint = await subscribe(publicKey).catch(() => null);
      if (!endpoint) return setError(notifyState() === "blocked" ? "" : "Chưa bật được. Khi trình duyệt hỏi, bạn bấm Cho phép nhé.");
      const res = await reach(() => saveReminderAction(endpoint, Number(h)));
      if (res.ok) setOn(Number(h));
      else setError(res.error);
    });
  const stop = () =>
    startTransition(async () => {
      setError("");
      const endpoint = await currentEndpoint();
      const res = endpoint ? await reach(() => stopReminderAction(endpoint)) : { ok: true as const };
      if (!res.ok) return setError(res.error);
      await unsubscribe();
      setOn(null);
    });

  return (
    <SettingRow title="Nhắc mỗi ngày" value={on ? `${on} giờ` : undefined}>
      <div className="max-w-md">
        {can === "ready" && (
          <>
            <p className="mb-4 text-pretty">Mỗi ngày một thông báo trên máy này: hôm nay còn việc gì, thói quen nào chưa tích.</p>
            <div className="flex flex-wrap items-center gap-2">
              <NativeSelect
                label="Giờ nhắc"
                value={hour}
                options={HOURS}
                labels={hourLabels}
                onChange={(h) => {
                  setHour(h);
                  if (on) save(h);
                }}
              />
              {on ? (
                <Button variant="secondary" className="h-12" disabled={busy} onClick={stop}>
                  Tắt
                </Button>
              ) : (
                <Button className="h-12" disabled={busy || on === undefined} onClick={() => save(hour)}>
                  {busy ? "Đang bật…" : "Bật thông báo"}
                </Button>
              )}
            </div>
            <p role="status" className="mt-3 text-pretty text-muted-foreground empty:hidden">
              {on && !error ? `Đang bật. Thông báo tới trong khoảng ${on}:00 đến ${on}:15.` : ""}
            </p>
            {error && (
              <p role="alert" className="mt-3 text-pretty text-danger">
                {error}
              </p>
            )}
          </>
        )}
        {can === "blocked" && <p className="text-pretty">Trình duyệt đang chặn thông báo của Brainrot. Bấm biểu tượng cạnh địa chỉ trang, cho phép Thông báo rồi mở lại trang này.</p>}
        {can === "install-first" && <p className="text-pretty">Trên iPhone và iPad, thêm Brainrot vào màn hình chính rồi mở từ đó thì mới bật được thông báo.</p>}
        <CalendarReminder first={can === "none"} />
      </div>
    </SettingRow>
  );
}

const noSubscribe = () => () => {};

/** Tải một sự kiện lặp mỗi ngày, có chuông, vào ứng dụng Lịch của máy. */
function CalendarReminder({ first }: { /** Cách nhắc duy nhất trên máy này */ first: boolean }) {
  const [at, setAt] = useState("21:00");
  const [saved, setSaved] = useState(false);

  function download() {
    const now = new Date();
    const today = workdayVN(now);
    const day = hourVN(now) >= Number(at.slice(0, 2)) ? addDays(today, 1) : today;
    const ics = dailyReminderIcs({ title: "Mở Brainrot", at, day, url: `${location.origin}/today`, uid: `${crypto.randomUUID()}@brainrot`, stamp: now });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    link.download = "brainrot-nhac-moi-ngay.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setSaved(true);
  }

  return (
    <div className={first ? "" : "mt-7"}>
      <p className="mb-4 text-pretty">{first ? "Ứng dụng Lịch trên máy bạn sẽ báo chuông mỗi ngày vào giờ này." : "Hoặc để ứng dụng Lịch báo chuông:"}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="time"
          aria-label="Giờ báo chuông trong Lịch"
          value={at}
          onChange={(e) => {
            setAt(e.target.value);
            setSaved(false);
          }}
          className="w-36"
        />
        <Button variant={first ? "default" : "secondary"} className="h-12" disabled={!isTime(at)} onClick={download}>
          Thêm vào Lịch
        </Button>
      </div>
      <p role="status" className="mt-3 text-pretty text-muted-foreground">
        {saved && "Mở file vừa tải để thêm vào Lịch. Muốn bỏ hay đổi giờ thì sửa sự kiện “Mở Brainrot” ngay trong Lịch."}
      </p>
    </div>
  );
}

export function ExportRow() {
  return (
    <SettingRow title="Tải dữ liệu về">
      <div className="flex flex-wrap gap-2">
        <Button nativeButton={false} render={<a href="/api/export" download />}>
          Bản để đọc
        </Button>
        <Button variant="secondary" nativeButton={false} render={<a href="/api/export?type=json" download />}>
          Bản cho máy (JSON)
        </Button>
      </div>
    </SettingRow>
  );
}
