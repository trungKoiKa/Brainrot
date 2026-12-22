"use client";

// "3 bước đầu" (SPEC.md mục 14): tài khoản chưa có gì thì màn Hôm nay chỉ hỏi từng câu một — việc hôm nay, thói quen,
// mục tiêu tuần này — rồi mới vào màn thật.

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { CheckIcon, PlusIcon } from "lucide-react";
import { createGoalAction, createGoalForTaskAction } from "@/app/actions/goals";
import { addHabitAction } from "@/app/actions/habits";
import { createTaskAction } from "@/app/actions/tasks";
import { Card } from "@/components/card";
import { Moon } from "@/components/moon";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { focusSoon } from "@/lib/focus";
import { MAX_GOAL_TITLE } from "@/lib/goals";
import { MAX_HABIT_NAME } from "@/lib/habits";
import { monthOf, periodOf } from "@/lib/period";
import { MAX_TEXT } from "@/lib/quick-capture";
import { useFirstSteps } from "./use-first-steps";

const OFFLINE = "Mất kết nối, thử lại sau.";

/**
 * Bọc quanh màn Hôm nay. `empty`: tài khoản chưa có việc, thói quen, mục tiêu nào. Đã bắt đầu thì ở lại tới khi xong
 * hoặc bỏ qua, dù dữ liệu vừa thêm làm `empty` thành false; tải lại trang thì vào đúng bước đang dở.
 */
export function FirstSteps({ userId, empty, greeting, today, children }: { userId: string; empty: boolean; greeting: string; today: string; children: ReactNode }) {
  const [startedEmpty] = useState(empty);
  const [saved, save] = useFirstSteps(userId);
  const over = saved !== null && "over" in saved;
  if (over || (saved === null && !startedEmpty)) return children;

  const { step, task } = saved ?? { step: 1 as const, task: null };
  const finish = () => {
    save({ over: true, tip: true });
    focusSoon("#noi-dung");
  };

  return (
    <>
      <PageHeader title={greeting} subtitle="Ba câu hỏi ngắn để bắt đầu." />
      <Card className="max-w-xl">
        <div className="mb-5 flex items-center gap-3">
          <Moon value={step / 3} size={40} />
          <p className="flex-1 text-[0.9375rem] text-muted-foreground tabular-nums">Bước {step}/3</p>
          <Button variant="ghost" className="-mr-2 text-muted-foreground" onClick={finish}>
            Bỏ qua
          </Button>
        </div>
        {step === 1 && (
          <TaskStep
            today={today}
            // Ghi nhớ trước khi gửi: dữ liệu mới về có thể tới trước câu trả lời
            onStart={() => save({ step: 1, task: null })}
            onDone={(t) => save({ step: 2, task: t })}
          />
        )}
        {step === 2 && <HabitStep today={today} onDone={() => save({ step: 3, task })} />}
        {step === 3 && <GoalStep today={today} task={task} onDone={finish} />}
      </Card>
    </>
  );
}

/** Câu hỏi của một bước. Chuyển bước thì con trỏ bàn phím và trình đọc màn hình tới câu mới. */
function Question({ focus = true, title, children }: { focus?: boolean; title: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <>
      <h2 ref={ref} tabIndex={-1} className="text-xl font-semibold text-balance outline-none">
        {title}
      </h2>
      <p className="mt-1 mb-4 text-[0.9375rem] text-pretty text-muted-foreground">{children}</p>
    </>
  );
}

const Problem = ({ text }: { text: string | null }) =>
  text && (
    <p role="alert" className="text-[0.9375rem] text-danger">
      {text}
    </p>
  );

function TaskStep({ today, onStart, onDone }: { today: string; onStart: () => void; onDone: (task: { id: string; title: string } | null) => void }) {
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return input.current?.focus();
    setProblem(null);
    onStart();
    start(async () => {
      const form = new FormData();
      form.set("title", text);
      form.set("plannedOn", today);
      const res = await createTaskAction({}, form).catch(() => ({ ok: false, message: OFFLINE, id: undefined }));
      if (!res.ok) return setProblem(res.message ?? "Chưa thêm được việc.");
      onDone(res.id ? { id: res.id, title: text } : null);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <Question focus={false} title="Hôm nay bạn cần làm việc gì?">
          Một việc là đủ, nhỏ cũng được.
        </Question>
        <Input ref={input} aria-label="Việc cần làm hôm nay" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TEXT} placeholder="Ví dụ: Gọi điện cho mẹ" autoComplete="off" />
      </div>
      <Problem text={problem} />
      <Button type="submit" disabled={pending} className="self-start max-md:w-full">
        {pending ? "Đang thêm…" : "Thêm việc"}
      </Button>
    </form>
  );
}

const HABITS = ["Uống đủ nước", "Đọc sách", "Tập thể dục", "Ngủ sớm"];

function HabitStep({ today, onDone }: { today: string; onDone: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  const [own, setOwn] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Đã lưu ở lần bấm trước (lần đó lỗi giữa chừng) → không thêm lại
  const added = useRef(new Set<string>());

  const custom = writing ? own.trim().replace(/\s+/g, " ") : "";
  const names = custom && !picked.some((p) => p.toLowerCase() === custom.toLowerCase()) ? [...picked, custom] : picked;

  function submit(e: FormEvent) {
    e.preventDefault();
    setProblem(null);
    start(async () => {
      for (const name of names) {
        if (added.current.has(name)) continue;
        const res = await addHabitAction(monthOf(today), name).catch(() => ({ ok: false as const, error: OFFLINE }));
        if (!res.ok) return setProblem(`Chưa thêm được “${name}”. ${res.error}`);
        added.current.add(name);
      }
      onDone();
    });
  }

  const chip = (on: boolean) =>
    `inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] font-medium transition-colors ${
      on ? "border-primary bg-accent-soft text-primary" : "border-input bg-surface hover:bg-surface-muted"
    }`;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <Question title="Bạn muốn giữ thói quen nào mỗi ngày?">Chọn một hoặc vài thói quen, mỗi ngày bạn chỉ cần tích một lần.</Question>
        <div role="group" aria-label="Thói quen" className="flex flex-wrap gap-2">
          {HABITS.map((name) => {
            const on = picked.includes(name);
            return (
              <button key={name} type="button" aria-pressed={on} disabled={pending} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== name) : [...p, name]))} className={chip(on)}>
                {on && <CheckIcon aria-hidden="true" className="size-4" />}
                {name}
              </button>
            );
          })}
          <button type="button" aria-expanded={writing} disabled={pending} onClick={() => setWriting((w) => !w)} className={chip(writing)}>
            <PlusIcon aria-hidden="true" className="size-4" />
            Tự viết
          </button>
        </div>
      </div>
      {writing && (
        <Input autoFocus aria-label="Thói quen của bạn" value={own} onChange={(e) => setOwn(e.target.value)} maxLength={MAX_HABIT_NAME} placeholder="Ví dụ: Viết ba dòng nhật ký" autoComplete="off" />
      )}
      <Problem text={problem} />
      <Button type="submit" variant={names.length ? "default" : "secondary"} disabled={pending} className="self-start max-md:w-full">
        {pending ? "Đang lưu…" : names.length ? `Thêm ${names.length} thói quen` : "Để sau"}
      </Button>
    </form>
  );
}

function GoalStep({ today, task, onDone }: { today: string; task: { id: string; title: string } | null; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [helps, setHelps] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return input.current?.focus();
    setProblem(null);
    start(async () => {
      const call = task && helps ? createGoalForTaskAction(task.id, text) : createGoalAction("week", periodOf("week", today).key, text, "Thường");
      const res = await call.catch(() => ({ ok: false as const, error: OFFLINE }));
      if (!res.ok) return setProblem(`Chưa đặt được mục tiêu. ${res.error}`);
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <Question title="Tuần này bạn muốn đạt được điều gì?">Mục tiêu là điều lớn hơn, nhiều việc nhỏ cộng lại thì tới.</Question>
        <Input ref={input} aria-label="Mục tiêu tuần này" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_GOAL_TITLE} placeholder="Ví dụ: Dành thời gian cho gia đình" autoComplete="off" />
      </div>
      {task && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]">
          <Checkbox checked={helps} onCheckedChange={(on) => setHelps(on === true)} />
          <span className="min-w-0 break-words">Việc “{task.title}” giúp mục tiêu này</span>
        </label>
      )}
      <Problem text={problem} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending} className="max-md:flex-1">
          {pending ? "Đang lưu…" : "Đặt mục tiêu"}
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onDone} className="max-md:flex-1">
          Để sau
        </Button>
      </div>
    </form>
  );
}
