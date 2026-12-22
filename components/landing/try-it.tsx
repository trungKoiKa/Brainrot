"use client";

// Phần dùng thử ở trang giới thiệu: đúng danh sách việc của app, gõ được ngay mà chưa cần tài khoản.

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AddLine } from "@/components/add-line";
import { ReadDate } from "@/components/tasks/use-add-task";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { workdayVN } from "@/lib/date";
import { MAX_TEXT } from "@/lib/quick-capture";
import { readQuickDate, sayDay } from "@/lib/quick-date";
import { MAX_TRY, readTryTasks, writeTryTasks } from "@/lib/try-tasks";

const SAMPLE = ["Nộp bài tập lớn trước ngày mai", "Gọi cho mẹ", "Chạy bộ 30 phút"];
const noSubscribe = () => () => {};
const NONE: string[] = [];
let saved: string[] | null = null;
const readSaved = () => (saved ??= readTryTasks());

const useToday = () =>
  useSyncExternalStore(
    noSubscribe,
    () => workdayVN(),
    () => null,
  );

export function TryIt() {
  const today = useToday();
  const before = useSyncExternalStore(noSubscribe, readSaved, () => NONE);
  const [mine, setMine] = useState<string[] | null>(null);
  const [text, setText] = useState("");
  const [asIs, setAsIs] = useState(false);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const own = mine ?? before;
  const read = today && !asIs ? readQuickDate(text, today) : null;
  const full = own.length >= MAX_TRY;

  function add() {
    const next = [...own, text.trim()];
    saved = next;
    setMine(next);
    writeTryTasks(next);
    setText("");
    setAsIs(false);
  }

  const toggle = (key: string) =>
    setDone((d) => {
      const next = new Set(d);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const rows = [...SAMPLE.map((t, i) => ({ key: `s${i}`, text: t })), ...own.map((t, i) => ({ key: `m${i}`, text: t }))];

  return (
    <div>
      <ul aria-label="Việc hôm nay" className="border-t-2 border-foreground">
        {rows.map((r) => {
          const hit = today ? readQuickDate(r.text, today) : null;
          const title = hit?.title ?? r.text;
          const on = done.has(r.key);
          return (
            <li key={r.key} className="border-b border-line">
              <label className="flex min-h-13.5 cursor-pointer items-center gap-5 py-2">
                <Checkbox checked={on} onCheckedChange={() => toggle(r.key)} />
                <span className={`min-w-0 flex-1 break-words ${on ? "text-muted-foreground line-through" : ""}`}>{title}</span>
                {hit && today && (
                  <span className="shrink-0 text-[0.9375rem] whitespace-nowrap text-muted-foreground">{hit.deadline ? `hạn ${sayDay(hit.deadline, today)}` : sayDay(hit.day!, today)}</span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      {!full && (
        <AddLine
          label="Gõ thử một việc"
          value={text}
          onChange={(v) => {
            if (!v.trim()) setAsIs(false);
            setText(v);
          }}
          onSubmit={add}
          maxLength={MAX_TEXT}
        >
          {read && today && <ReadDate read={read} today={today} onKeep={() => setAsIs(true)} />}
        </AddLine>
      )}
      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button className="h-13.5 px-7 max-md:w-full" nativeButton={false} render={<Link href="/signup" />}>
          {own.length ? `Tạo tài khoản, giữ ${own.length === 1 ? "việc này" : `${own.length} việc này`}` : "Tạo tài khoản"}
        </Button>
        <p className="text-muted-foreground">Miễn phí, chỉ cần email.</p>
      </div>
    </div>
  );
}

const PHRASES = ["Nộp báo cáo thứ 6", "Khám răng 2 tuần nữa", "Đóng tiền nhà cuối tháng", "Làm slide mai, hạn thứ 7"];

/** Bên trái là câu gõ, bên phải là ngày app đọc ra, tính thật theo hôm nay. */
export function DatePhrases() {
  const today = useToday();
  return (
    <dl className="border-t border-line">
      {PHRASES.map((p) => {
        const hit = today ? readQuickDate(p, today) : null;
        return (
          <div key={p} className="grid gap-x-8 border-b border-line py-3 md:grid-cols-2 md:py-4">
            <dt>{p}</dt>
            <dd className="min-h-[1.45em] font-semibold text-primary first-letter:uppercase">
              {hit && today && [hit.day && sayDay(hit.day, today), hit.deadline && `hạn ${sayDay(hit.deadline, today)}`].filter(Boolean).join(", ")}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
