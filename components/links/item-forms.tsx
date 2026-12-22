"use client";

// Nhật ký của một ngày, viết và sửa trong ngăn chi tiết.

import { useEffect, useRef, useState, useTransition } from "react";
import { saveDailyLogAction } from "@/app/actions/capture";
import { LogFields, isBlank } from "@/components/journal/log-fields";
import { Button } from "@/components/ui/button";
import { logDraftKey, writeJson } from "@/lib/local-store";
import type { LogText } from "@/lib/journal";
import type { DailyLog } from "@/lib/types";
import { reach } from "@/lib/reach";
import { undoable } from "./item-fields";

export function DayLogForm({ owner, day, log, today, onClose, reload }: { owner?: string; day: string; log: DailyLog | null; today: boolean; onClose: () => void; reload: () => Promise<void> }) {
  const saved: LogText = { done: log?.done ?? "", dropped: log?.dropped ?? "", learned: log?.learned ?? "" };
  const [values, setValues] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const now = useRef(values);
  useEffect(() => {
    now.current = values;
  }, [values]);

  const write = (text: LogText) => {
    const form = new FormData();
    form.set("day", day);
    for (const [key, value] of Object.entries(text)) form.set(key, value);
    return saveDailyLogAction({}, form);
  };

  const save = () =>
    start(async () => {
      setError(null);
      const res = await reach(() => write(values));
      if (!res.ok) return setError(res.message ?? "Chưa lưu được.");
      if (owner) writeJson(logDraftKey(owner, day), null); // bản nháp cũ của ngày này ở trang Nhật ký không còn đúng nữa
      undoable("Đã lưu nhật ký", async () => {
        const back = await write(saved);
        return back.ok ? { ok: true } : { ok: false, error: back.message ?? "" };
      });
      await reload();
      // Gõ thêm trong lúc lưu thì form ở lại, bấm Lưu lần nữa
      if (now.current === values) onClose();
    });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <LogFields values={values} onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))} question={today ? "Hôm nay thế nào?" : "Hôm đó thế nào?"} autoFocus />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending || (isBlank(values) && isBlank(saved))}>
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}
