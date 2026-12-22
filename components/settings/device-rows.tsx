"use client";

// Ba dòng Cài đặt không ghi vào database: cài như ứng dụng, nhắc mỗi ngày, tải dữ liệu về (SPEC.md mục 5.5).

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, hourVN, workdayVN } from "@/lib/date";
import { install, installState, subscribeInstall } from "@/lib/install";
import { dailyReminderIcs, isTime } from "@/lib/reminder";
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

/** Tải một sự kiện lặp mỗi ngày, có chuông, vào ứng dụng Lịch của máy. */
export function ReminderRow() {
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
    <SettingRow title="Nhắc mỗi ngày">
      <div className="max-w-md">
        <p className="mb-4 text-pretty">Ứng dụng Lịch trên máy bạn sẽ báo chuông mỗi ngày vào giờ này.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="time"
            aria-label="Giờ nhắc"
            value={at}
            onChange={(e) => {
              setAt(e.target.value);
              setSaved(false);
            }}
            className="w-36"
          />
          <Button className="h-12" disabled={!isTime(at)} onClick={download}>
            Thêm vào Lịch
          </Button>
        </div>
        <p role="status" className="mt-3 text-pretty text-muted-foreground">
          {saved && "Mở file vừa tải để thêm vào Lịch. Muốn bỏ hay đổi giờ thì sửa sự kiện “Mở Brainrot” ngay trong Lịch."}
        </p>
      </div>
    </SettingRow>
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
