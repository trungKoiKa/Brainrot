"use client";

// Cuối ngày (từ 18:00, SPEC.md mục 5.1): hai nút chữ dưới danh sách việc, bấm mới mở ô nhật ký và chọn việc cho ngày mai.

import { useState } from "react";
import Link from "next/link";
import { CheckIcon } from "lucide-react";
import { TodayLog } from "@/components/journal/day-log";
import { isBlank } from "@/components/journal/log-fields";
import { AddTask } from "@/components/tasks/today-plan";
import { taskName } from "@/components/tasks/task-row";
import { addDays } from "@/lib/date";
import { focusSoon } from "@/lib/focus";
import { plannedFor, tomorrowCandidates } from "@/lib/today";
import type { DailyLog, Task } from "@/lib/types";
import { TEXT_ACTION } from "./text-action";

type Plan = (t: Task, day: string | null, /** Trả lại dấu "việc quan trọng" */ top?: boolean) => void;

export function EndOfDay({ userId, today, todayLog, tasks, onPlan }: { userId: string; today: string; todayLog: DailyLog | null; tasks: Task[]; onPlan: Plan }) {
  const [open, setOpen] = useState<"log" | "tomorrow" | null>(null);
  const tab = (key: "log" | "tomorrow") => ({
    type: "button" as const,
    "aria-expanded": open === key,
    onClick: () => {
      setOpen(open === key ? null : key);
      if (key === "log" && open !== "log") focusSoon("#cuoi-ngay :is(textarea, button)");
    },
    className: `${TEXT_ACTION} aria-expanded:text-foreground aria-expanded:underline aria-expanded:decoration-primary aria-expanded:decoration-3`,
  });
  return (
    <>
      <div className="mt-2 flex flex-wrap gap-x-7 max-md:gap-x-3.5">
        <Link href="/tasks" className={TEXT_ACTION}>
          Tất cả việc
        </Link>
        <button {...tab("log")}>{todayLog && !isBlank(todayLog) ? "Sửa nhật ký" : "Viết nhật ký"}</button>
        <button {...tab("tomorrow")}>Việc cho mai</button>
      </div>
      {/* Luôn có trong trang, chỉ ẩn: chữ đang gõ dở không mất khi đóng lại */}
      <div id="cuoi-ngay" hidden={open !== "log"} className="mt-4">
        <TodayLog key={today} userId={userId} day={today} log={todayLog} />
      </div>
      <div hidden={open !== "tomorrow"} className="mt-4">
        <Tomorrow key={`mai-${today}`} today={today} tasks={tasks} onPlan={onPlan} />
      </div>
    </>
  );
}

/** Bấm "Để mai" thì ngày làm của việc đó thành ngày mai; bấm lại thì về ngày cũ. Không dùng ô tích: ở đây ô tích nghĩa là đã xong. */
function Tomorrow({ today, tasks, onPlan }: { today: string; tasks: Task[]; onPlan: Plan }) {
  const tomorrow = addDays(today, 1);
  const candidates = tomorrowCandidates(today, tasks);
  // Giữ thứ tự lúc mở: tích xong thì dòng đứng yên, không nhảy lên đầu; việc mới thêm nằm cuối
  const [order, setOrder] = useState(() => candidates.map((t) => t.id));
  const fresh = candidates.filter((t) => !order.includes(t.id)).map((t) => t.id);
  if (fresh.length) setOrder([...order, ...fresh]);
  const list = order.flatMap((id) => tasks.filter((t) => t.id === id && t.status !== "Xong" && (t.plannedOn === null || t.plannedOn <= tomorrow)));
  const already = plannedFor(tomorrow, tasks).filter((t) => !order.includes(t.id));
  const [before, setBefore] = useState<Record<string, { day: string | null; top: boolean }>>({});

  function toggle(t: Task) {
    if (t.plannedOn === tomorrow) return onPlan(t, before[t.id]?.day ?? null, before[t.id]?.top);
    setBefore((b) => ({ ...b, [t.id]: { day: t.plannedOn, top: t.topOn === today && t.plannedOn === today } }));
    onPlan(t, tomorrow);
  }

  return (
    <section>
      <h2 className="mb-1 text-xl font-semibold">Ngày mai làm gì?</h2>
      {already.length > 0 && (
        <p className="py-2 text-muted-foreground">
          Đã có {already.length} việc: {already.slice(0, 2).map(taskName).join(", ")}
          {already.length > 2 && "…"}
        </p>
      )}
      {list.length > 0 && (
        <ul>
          {list.map((t) => (
            <li key={t.id} className="border-b border-line">
              <button type="button" aria-pressed={t.plannedOn === tomorrow} onClick={() => toggle(t)} className="group flex min-h-12.5 w-full items-center gap-5 py-2 text-left">
                <span className="min-w-0 flex-1 break-words">{taskName(t)}</span>
                <span className="flex shrink-0 items-center gap-1.5 font-semibold text-primary group-hover:underline group-hover:underline-offset-4 group-aria-pressed:text-foreground">
                  {t.plannedOn === tomorrow && <CheckIcon aria-hidden="true" strokeWidth={2.6} className="size-5" />}
                  {t.plannedOn === tomorrow ? "Mai" : "Để mai"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddTask today={today} day={tomorrow} label="Thêm việc cho ngày mai" />
    </section>
  );
}
