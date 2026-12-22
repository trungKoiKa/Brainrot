"use client";

// Nhật ký ở trang Ghi chép (SPEC.md mục 13.3): ô viết của hôm nay luôn mở sẵn; ngày cũ bấm vào là mở ngăn để đọc đủ và sửa.

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { saveDailyLogAction, type CaptureState } from "@/app/actions/capture";
import { Button } from "@/components/ui/button";
import type { LogText } from "@/lib/journal";
import { openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { logDraftKey, readJson, writeJson } from "@/lib/local-store";
import { reach } from "@/lib/reach";
import { LogFields, isBlank } from "./log-fields";

const EMPTY: LogText = { done: "", dropped: "", learned: "" };
const KEYS = ["done", "dropped", "learned"] as const;
const same = (a: LogText, b: LogText) => KEYS.every((k) => a[k].trim() === b[k].trim());

const asLog = (v: unknown): LogText | null => {
  const d = v as Partial<LogText> | null;
  return d && typeof d.done === "string" && typeof d.dropped === "string" && typeof d.learned === "string"
    ? { done: d.done, dropped: d.dropped, learned: d.learned }
    : null;
};

/** Ô viết của hôm nay. Nút Lưu chỉ hiện khi có chữ chưa lưu. */
export function TodayLog({ userId, day, log }: { userId: string; day: string; log: LogText | null }) {
  const server = log ?? EMPTY;
  // Trang Nhật ký và Hôm nay dùng chung ô này và chung khoá, nên gõ dở bên nào cũng còn
  const draftKey = logDraftKey(userId, day);
  const box = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<LogText>(server);
  const [base, setBase] = useState<LogText>(server);
  const [restored, setRestored] = useState(false);
  // Nhật ký vừa đổi ở nơi khác (ngăn chi tiết): lấy bản mới, trừ khi ở đây đang gõ dở
  if (!same(base, server)) {
    setBase(server);
    if (same(values, base)) setValues(server);
  }
  useEffect(() => {
    const draft = readJson(draftKey, asLog);
    if (!draft || same(draft, server)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(draft);
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const focusBox = () => box.current?.querySelector("textarea")?.focus();
  const change = (key: keyof LogText, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    writeJson(draftKey, same(next, server) ? null : next);
  };
  const [state, action, pending] = useActionState(async (prev: CaptureState, form: FormData): Promise<CaptureState> => {
    const next = await reach(() => saveDailyLogAction(prev, form));
    if (next.ok) {
      writeJson(draftKey, null);
      setRestored(false);
      toast("Đã lưu nhật ký.");
      box.current?.focus({ preventScroll: true }); // nút Lưu sắp biến mất
    }
    return next;
  }, {});

  const dirty = !same(values, server);
  return (
    <form ref={box} tabIndex={-1} action={action} aria-label="Nhật ký hôm nay" className="flex flex-col gap-3 outline-none">
      <input type="hidden" name="day" value={day} />
      <LogFields values={values} onChange={change} question="Hôm nay thế nào?" settled={!dirty && !pending} />
      {restored && dirty && (
        <p role="status" className="text-[0.9375rem] text-muted-foreground">
          Đã lấy lại phần bạn viết dở.
        </p>
      )}
      {state.message && !state.ok && (
        <p role="alert" className="text-danger">
          {state.message}
        </p>
      )}
      {(dirty || pending) && (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
          {(restored || !isBlank(server)) && (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setValues(server);
                setRestored(false);
                writeJson(draftKey, null);
                focusBox();
              }}
            >
              Bỏ thay đổi
            </Button>
          )}
        </div>
      )}
    </form>
  );
}

/**
 * Chữ của một ngày đã qua: bấm vào đâu trong đoạn cũng mở ngày đó, như bấm số ngày ở lề (đường cho bàn phím và trình đọc
 * màn hình là số ngày). Bấm link trong chữ hay đang bôi đen để chép thì không mở.
 */
export function OpenDay({ day, children }: { day: string; children: ReactNode }) {
  return (
    <div
      className="cursor-pointer"
      onClick={(e) => {
        if ((e.target as Element).closest("a, button") || window.getSelection()?.toString()) return;
        openItem(itemRef("day", day));
      }}
    >
      {children}
    </div>
  );
}
