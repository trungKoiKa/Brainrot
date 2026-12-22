"use client";

// Cuối ngày (từ 18:00, SPEC.md mục 5.1): hai nút chữ dưới danh sách việc, bấm mới mở ô nhật ký và chọn việc cho ngày mai.

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { saveDailyLogAction, type CaptureState } from "@/app/actions/capture";
import { Status } from "@/components/form-bits";
import { isBlank, LogFields } from "@/components/journal/log-fields";
import { AddTask } from "@/components/tasks/today-plan";
import { taskName } from "@/components/tasks/task-row";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { addDays } from "@/lib/date";
import { focusSoon } from "@/lib/focus";
import { readJson, writeJson } from "@/lib/local-store";
import { tomorrowCandidates } from "@/lib/today";
import type { DailyLog, Task } from "@/lib/types";
import { TEXT_ACTION } from "./text-action";

export function EndOfDay({ today, todayLog, tasks, onPlan }: { today: string; todayLog: DailyLog | null; tasks: Task[]; onPlan: (t: Task, day: string | null) => void }) {
  const [open, setOpen] = useState<"log" | "tomorrow" | null>(null);
  const tab = (key: "log" | "tomorrow") => ({
    type: "button" as const,
    "aria-expanded": open === key,
    onClick: () => {
      setOpen(open === key ? null : key);
      if (key === "log" && open !== "log") focusSoon("#cuoi-ngay textarea");
    },
    className: `${TEXT_ACTION} aria-expanded:text-foreground aria-expanded:underline aria-expanded:decoration-primary aria-expanded:decoration-3`,
  });
  return (
    <>
      <div className="mt-2 flex flex-wrap gap-x-7">
        <Link href="/tasks" className={TEXT_ACTION}>
          Tất cả việc
        </Link>
        <button {...tab("log")}>{todayLog && !isBlank(todayLog) ? "Sửa nhật ký" : "Viết nhật ký"}</button>
        <button {...tab("tomorrow")}>Chọn việc cho mai</button>
      </div>
      {/* Luôn có trong trang, chỉ ẩn: chữ đang gõ dở không mất khi đóng lại */}
      <div id="cuoi-ngay" hidden={open !== "log"} className="mt-4 max-w-2xl">
        <LogForm key={today} todayLog={todayLog} day={today} />
      </div>
      <div hidden={open !== "tomorrow"} className="mt-4">
        <Tomorrow key={`mai-${today}`} today={today} tasks={tasks} onPlan={onPlan} />
      </div>
    </>
  );
}

type Log = { done: string; dropped: string; learned: string };
const same = (a: Log, b: Log) => a.done.trim() === b.done.trim() && a.dropped.trim() === b.dropped.trim() && a.learned.trim() === b.learned.trim();

/** Bản nháp đang gõ, lưu trong trình duyệt theo ngày; trang Nhật ký dùng chung khoá và dạng này. Hỏng thì bỏ qua. */
const asDraft = (v: unknown): Log | null => {
  const d = v as Partial<Log> | null;
  return d && typeof d.done === "string" && typeof d.dropped === "string" && typeof d.learned === "string" ? { done: d.done, dropped: d.dropped, learned: d.learned } : null;
};
const writeDraft = (key: string, log: Log | null) => writeJson(key, log && { ...log, exercised: false });

function LogForm({ todayLog, day }: { todayLog: DailyLog | null; day: string }) {
  const server: Log = { done: todayLog?.done ?? "", dropped: todayLog?.dropped ?? "", learned: todayLog?.learned ?? "" };
  // Controlled: lỗi khi lưu thì nội dung đã gõ vẫn còn
  const [values, setValues] = useState(server);
  const [base, setBase] = useState(server);
  const [restored, setRestored] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const draftKey = `daily-log-draft:${day}`;

  // Nhật ký vừa đổi ở nơi khác (trang Nhật ký, ngăn chi tiết): lấy bản mới, trừ khi ở đây đang gõ dở
  if (!same(base, server)) {
    setBase(server);
    if (same(values, base)) setValues(server);
  }

  const [state, action, pending] = useActionState(async (prev: CaptureState, form: FormData) => {
    const next = await saveDailyLogAction(prev, form);
    if (next.ok) {
      writeDraft(draftKey, null);
      setRestored(false);
    }
    return next;
  }, {});

  // Khôi phục bản nháp chưa lưu của đúng ngày này (localStorage chỉ có sau hydrate → đọc trong effect)
  useEffect(() => {
    const d = readJson(draftKey, asDraft);
    if (d && !same(d, server)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValues(d);
      setRestored(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function type(key: keyof Log, text: string) {
    const next = { ...values, [key]: text };
    setValues(next);
    writeDraft(draftKey, same(next, server) ? null : next);
  }

  const dirty = !same(values, server);
  return (
    <form
      ref={box}
      action={action}
      onSubmit={(e) => {
        // Chưa viết gì: đưa con trỏ vào ô thay vì báo lỗi
        if (!isBlank(values) || !isBlank(server)) return;
        e.preventDefault();
        box.current?.querySelector("textarea")?.focus();
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="day" value={day} />
      <LogFields values={values} onChange={type} question="Hôm nay thế nào?" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu nhật ký"}
        </Button>
        {state.message && !(state.ok && dirty) ? (
          <Status state={state} />
        ) : (
          restored && (
            <p role="status" className="text-[0.9375rem] text-muted-foreground">
              Đã khôi phục bản bạn viết dở.
            </p>
          )
        )}
      </div>
    </form>
  );
}

/** Tích việc nào thì ngày làm của việc đó thành ngày mai; bỏ tích thì về ngày cũ. */
function Tomorrow({ today, tasks, onPlan }: { today: string; tasks: Task[]; onPlan: (t: Task, day: string | null) => void }) {
  const tomorrow = addDays(today, 1);
  const candidates = tomorrowCandidates(today, tasks);
  // Giữ thứ tự lúc mở: tích xong thì dòng đứng yên, không nhảy lên đầu; việc mới thêm nằm cuối
  const [order, setOrder] = useState(() => candidates.map((t) => t.id));
  const fresh = candidates.filter((t) => !order.includes(t.id)).map((t) => t.id);
  if (fresh.length) setOrder([...order, ...fresh]);
  const list = order.flatMap((id) => tasks.filter((t) => t.id === id && t.status !== "Xong" && (t.plannedOn === null || t.plannedOn <= tomorrow)));
  const [before, setBefore] = useState<Record<string, string | null>>({});

  function toggle(t: Task) {
    if (t.plannedOn === tomorrow) return onPlan(t, before[t.id] ?? null);
    setBefore((b) => ({ ...b, [t.id]: t.plannedOn }));
    onPlan(t, tomorrow);
  }

  return (
    <section>
      <h2 className="mb-1 text-xl font-semibold">Ngày mai làm gì?</h2>
      {list.length > 0 && (
        <ul>
          {list.map((t) => (
            <li key={t.id} className="border-b border-line">
              <label className="flex min-h-12.5 cursor-pointer items-center gap-5 py-2 hover:text-primary">
                <Checkbox checked={t.plannedOn === tomorrow} onCheckedChange={() => toggle(t)} />
                <span className="min-w-0 break-words">{taskName(t)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <AddTask day={tomorrow} label="Thêm việc cho ngày mai" added="Đã thêm cho ngày mai" />
    </section>
  );
}
