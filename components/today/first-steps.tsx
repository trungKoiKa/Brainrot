"use client";

// "3 bước đầu" (SPEC.md mục 14): tài khoản chưa có gì thì cạnh tờ lịch chỉ có từng câu hỏi một — việc hôm nay, thói quen,
// mục tiêu tuần này — rồi mới vào màn thật.

import { useEffect, useEffectEvent, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { createGoalAction, createGoalForTaskAction } from "@/app/actions/goals";
import { addHabitAction } from "@/app/actions/habits";
import { createTaskAction } from "@/app/actions/tasks";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AddLine } from "@/components/add-line";
import { DayLeaf } from "@/components/day-leaf";
import { newTask, sayWhen } from "@/components/tasks/new-task";
import { ReadDate } from "@/components/tasks/use-add-task";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { UNDO_MS } from "@/components/undo-toast";
import { focusSoon } from "@/lib/focus";
import { MAX_GOAL_TITLE } from "@/lib/goals";
import { MAX_HABIT_NAME, SUGGESTED_HABITS, readPerWeek } from "@/lib/habits";
import { monthOf, periodOf } from "@/lib/period";
import { MAX_TEXT } from "@/lib/quick-capture";
import { readQuickDate, sayDay } from "@/lib/quick-date";
import { reach } from "@/lib/reach";
import { readTryTasks, writeTryTasks } from "@/lib/try-tasks";
import { TODAY_GRID, WORK_COLUMN } from "./today-skeleton";
import { useFirstSteps } from "./use-first-steps";

/**
 * Bọc quanh màn Hôm nay. `empty`: tài khoản chưa có việc, thói quen, mục tiêu nào. Đã bắt đầu thì ở lại tới khi xong
 * hoặc bỏ qua, dù dữ liệu vừa thêm làm `empty` thành false; tải lại trang thì vào đúng bước đang dở.
 */
export function FirstSteps({ userId, empty, today, children }: { userId: string; empty: boolean; today: string; children: ReactNode }) {
  const [startedEmpty] = useState(empty);
  const [saved, save] = useFirstSteps(userId);
  const over = saved !== null && "over" in saved;
  if (over || (saved === null && !startedEmpty)) return children;

  const { step, task } = saved ?? { step: 1 as const, task: null };
  const finish = () => {
    save({ over: true });
    focusSoon("#noi-dung");
  };

  return (
    <div className={TODAY_GRID}>
      <DayLeaf day={today} heading />
      <div className={`${WORK_COLUMN} max-lg:mt-7 lg:pt-15`}>
        {step === 1 && (
          <TaskStep
            today={today}
            // Ghi nhớ trước khi gửi: dữ liệu mới về có thể tới trước câu trả lời
            onStart={() => save({ step: 1, task: null })}
            onDone={(t) => save({ step: 2, task: t })}
            onSkip={finish}
          />
        )}
        {step === 2 && <HabitStep today={today} onDone={() => save({ step: 3, task })} />}
        {step === 3 && <GoalStep today={today} task={task} onDone={finish} />}
      </div>
    </div>
  );
}

const QUESTION = "block text-[1.6875rem] leading-[1.15] font-semibold tracking-[-0.01em] text-balance outline-none lg:text-[2.375rem]";

/** Một câu hỏi, một ô gạch chân lớn. Con trỏ vào ô ngay khi câu hỏi hiện ra. */
function BigInput({ label, note, value, onChange, maxLength, inputRef }: { label: string; note?: string; value: string; onChange: (v: string) => void; maxLength: number; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const id = useId();
  useEffect(() => inputRef.current?.focus(), [inputRef]);
  return (
    <>
      <h2>
        <label htmlFor={id} className={QUESTION}>
          {label}
        </label>
      </h2>
      {note && (
        <p id={`${id}-note`} className="mt-3 text-pretty text-muted-foreground">
          {note}
        </p>
      )}
      <Input
        ref={inputRef}
        id={id}
        aria-describedby={note ? `${id}-note` : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        autoComplete="off"
        enterKeyHint="done"
        className="my-3 h-16 rounded-none border-0 border-b-3 border-input bg-transparent px-0 text-[1.375rem] focus-visible:ring-0 lg:mt-4.5 lg:mb-5.5 lg:h-19.5 lg:text-[1.875rem]"
      />
    </>
  );
}

/** Nút chính và lối đi tiếp không cần trả lời; điện thoại thì nút rộng hết màn. */
function Actions({ step, main, skip, onSkip, disabled }: { step: 1 | 2 | 3; main: ReactNode; skip: string; onSkip: () => void; disabled: boolean }) {
  return (
    <div className="flex items-center gap-x-3 gap-y-1 max-md:flex-col max-md:items-stretch">
      {main}
      <Button variant="ghost" className="h-13.5 px-5 text-muted-foreground" disabled={disabled} onClick={onSkip}>
        {skip}
      </Button>
      <p className="text-muted-foreground max-md:text-center md:ml-auto">
        <span className="sr-only">Bước </span>
        {step}/3
      </p>
    </div>
  );
}
const MAIN = "h-13.5 px-7";

const Problem = ({ text }: { text: string | null }) =>
  text && (
    <p role="alert" className="mb-4 text-danger">
      {text}
    </p>
  );

function TaskStep({ today, onStart, onDone, onSkip }: { today: string; onStart: () => void; onDone: (task: { id: string; title: string } | null) => void; onSkip: () => void }) {
  const [title, setTitle] = useState("");
  const [asIs, setAsIs] = useState(false);
  const read = asIs ? null : readQuickDate(title, today);
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  /** Việc đã gõ thử ở trang giới thiệu thì vào thẳng tài khoản mới, không phải gõ lại */
  const bring = useEffectEvent(() => {
    const tried = readTryTasks();
    if (!tried.length) return;
    writeTryTasks([]);
    onStart();
    start(async () => {
      let first: { id: string; title: string } | null = null;
      const when: string[] = [];
      for (const [i, text] of tried.entries()) {
        const { form, title: name, plannedOn, read: hit } = newTask(text, { today, day: today });
        const res = await reach(() => createTaskAction({}, form));
        if (!res.ok) {
          setTitle(text);
          writeTryTasks(tried.slice(i + 1));
          return setProblem(res.message ?? "Chưa thêm được việc.");
        }
        if ("id" in res && res.id) first ??= { id: res.id, title: name };
        when.push(sayWhen(plannedOn, hit, today));
      }
      toast(tried.length === 1 ? `Việc bạn gõ lúc nãy đã vào lịch: ${when[0]}.` : `${tried.length} việc bạn gõ lúc nãy đã nằm trong lịch.`, { duration: UNDO_MS, action: { label: "Xem", onClick: () => router.push("/tasks") } });
      onDone(first);
    });
  });
  useEffect(() => bring(), []);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) {
      setProblem("Gõ một việc trước đã.");
      return input.current?.focus();
    }
    setProblem(null);
    onStart();
    start(async () => {
      const { form, title: name, plannedOn, read: hit } = newTask(text, { today, day: today, asIs });
      const res = await reach(() => createTaskAction({}, form));
      if (!res.ok) return setProblem(res.message ?? "Chưa thêm được việc.");
      if (plannedOn !== today) toast(`Đã ghi “${name}”: ${sayWhen(plannedOn, hit, today)}`, { duration: UNDO_MS });
      onDone("id" in res && res.id ? { id: res.id, title: name } : null);
    });
  }

  return (
    <form onSubmit={submit}>
      <BigInput
        label="Hôm nay bạn cần làm gì?"
        value={title}
        onChange={(v) => {
          setTitle(v);
          setProblem(null);
          if (!v.trim()) setAsIs(false);
        }}
        maxLength={MAX_TEXT}
        inputRef={input}
      />
      {read && (
        <div className="-mt-1 mb-3 -ml-3">
          <ReadDate read={read} today={today} onKeep={() => setAsIs(true)} />
        </div>
      )}
      <Problem text={problem} />
      <Actions
        step={1}
        main={
          <Button type="submit" disabled={pending} className={MAIN}>
            {pending ? "Đang ghi…" : read?.day && read.day !== today ? `Ghi vào ${sayDay(read.day, today)}` : "Ghi vào hôm nay"}
          </Button>
        }
        skip="Bỏ qua cả 3 bước"
        onSkip={onSkip}
        disabled={pending}
      />
    </form>
  );
}

const clean = (name: string) => name.trim().replace(/\s+/g, " ");
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function HabitStep({ today, onDone }: { today: string; onDone: () => void }) {
  const [options, setOptions] = useState<string[]>([...SUGGESTED_HABITS]);
  const [picked, setPicked] = useState<string[]>([]);
  const [own, setOwn] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  // Đã lưu ở lần bấm trước (lần đó lỗi giữa chừng) → không thêm lại
  const added = useRef(new Set<string>());
  useEffect(() => heading.current?.focus(), []);

  /** Danh sách chọn sau khi tính cả tên đang gõ dở */
  function withOwn(): string[] {
    const name = clean(own);
    if (!name) return picked;
    const known = options.find((o) => sameName(o, name)) ?? name;
    return picked.includes(known) ? picked : [...picked, known];
  }
  function addOwn() {
    const next = withOwn();
    setOptions((o) => [...o, ...next.filter((n) => !o.includes(n))]);
    setPicked(next);
    setOwn("");
  }

  const names = withOwn();
  function save() {
    addOwn();
    setProblem(null);
    start(async () => {
      for (const name of names) {
        if (added.current.has(name)) continue;
        const res = await reach(() => addHabitAction(monthOf(today), readPerWeek(name).name, readPerWeek(name).perWeek ?? null));
        if (!res.ok) return setProblem(`Chưa thêm được “${name}”. ${res.error}`);
        added.current.add(name);
      }
      onDone();
    });
  }

  return (
    <div>
      <h2 ref={heading} tabIndex={-1} className={`${QUESTION} mb-4`}>
        Bạn muốn giữ thói quen nào?
      </h2>
      <ul>
        {options.map((name) => (
          <li key={name} className="border-b border-line">
            <label className="flex min-h-13.5 cursor-pointer items-center gap-5 py-2 hover:text-primary">
              <Checkbox checked={picked.includes(name)} disabled={pending} onCheckedChange={(on) => setPicked((p) => (on === true ? [...p, name] : p.filter((x) => x !== name)))} />
              <span className="min-w-0 break-words">{name}</span>
            </label>
          </li>
        ))}
      </ul>
      <AddLine label="Thói quen khác" value={own} onChange={setOwn} onSubmit={addOwn} pending={pending} maxLength={MAX_HABIT_NAME} />
      <div className="mt-5.5">
        <Problem text={problem} />
        <Actions
          step={2}
          main={
            <Button disabled={pending || names.length === 0} onClick={save} className={MAIN}>
              {pending ? "Đang lưu…" : names.length > 1 ? `Giữ ${names.length} thói quen` : "Giữ thói quen này"}
            </Button>
          }
          skip="Để sau"
          onSkip={onDone}
          disabled={pending}
        />
      </div>
    </div>
  );
}

function GoalStep({ today, task, onDone }: { today: string; task: { id: string; title: string } | null; onDone: () => void }) {
  const [title, setTitle] = useState("");
  // Không tích sẵn: việc vặt vừa ghi mà nối nhầm thì xong việc đó, mục tiêu cũng thành xong
  const [helps, setHelps] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) {
      setProblem("Gõ một điều bạn muốn đạt được trước đã.");
      return input.current?.focus();
    }
    setProblem(null);
    start(async () => {
      const res = await reach(() => (task && helps ? createGoalForTaskAction(task.id, text) : createGoalAction("week", periodOf("week", today).key, text, "Thường")));
      if (!res.ok) return setProblem(`Chưa đặt được mục tiêu. ${res.error}`);
      // Mục tiêu nằm ở trang khác: nói đã lưu và chỉ đường tới đó
      toast("Đã đặt mục tiêu tuần này.", { duration: UNDO_MS, action: { label: "Xem", onClick: () => router.push("/goals") } });
      onDone();
    });
  }

  return (
    <form onSubmit={submit}>
      <BigInput
        label="Tuần này bạn muốn đạt được điều gì?"
        note="Mục tiêu là điều lớn hơn, nhiều việc nhỏ cộng lại thì tới."
        value={title}
        onChange={(v) => {
          setTitle(v);
          setProblem(null);
        }}
        maxLength={MAX_GOAL_TITLE}
        inputRef={input}
      />
      {task && (
        <label className="mb-4 flex min-h-11 cursor-pointer items-center gap-4">
          <Checkbox checked={helps} onCheckedChange={(on) => setHelps(on === true)} />
          <span className="min-w-0 break-words">Việc “{task.title}” giúp mục tiêu này</span>
        </label>
      )}
      <Problem text={problem} />
      <Actions
        step={3}
        main={
          <Button type="submit" disabled={pending} className={MAIN}>
            {pending ? "Đang lưu…" : "Đặt mục tiêu"}
          </Button>
        }
        skip="Để sau"
        onSkip={onDone}
        disabled={pending}
      />
    </form>
  );
}
