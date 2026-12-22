"use client";

// Chuỗi mục tiêu năm → quý → tháng → tuần ở một kỳ (SPEC.md mục 13.2): mục tiêu con dưới cha, form "Chia cho …",
// dòng mục tiêu cha và ô chọn lại cha.

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckIcon, CornerLeftUpIcon } from "lucide-react";
import { createGoalAction, setGoalParentAction, updateGoalAction } from "@/app/actions/goals";
import { ItemLink } from "@/components/links/item-link";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_GOAL_TITLE, type Goal } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import type { Level } from "@/lib/period";

/** Một mục tiêu con, đã tính trạng thái xong (kể cả tự xong). `manual`: đã tích tay. */
export type ChildGoal = { id: string; title: string; done: boolean; manual: boolean; label: string; href: string };
/** Mục tiêu cấp trên chọn làm cha được cho kỳ đang xem. */
export type ParentOption = { id: string; title: string };

/** Hai đầu của chuỗi ở kỳ đang xem: chọn cha ở cấp trên, chia xuống cấp dưới. Thiếu đầu nào thì đầu đó null. */
export type Split = {
  up: { word: string; options: ParentOption[] } | null;
  down: { level: Level; word: string; periods: { key: string; label: string }[]; defaultKey: string; children: Record<string, ChildGoal[]> } | null;
};
export type SplitDown = NonNullable<Split["down"]>;
export type SplitUp = NonNullable<Split["up"]>;

/** Ô tích nhỏ của mục tiêu (dùng ở con và ở chuỗi). */
export function GoalCheck({ title, done, manual, disabled, onToggle }: { title: string; done: boolean; manual: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center md:size-6">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${manual ? "Bỏ xong" : "Đánh dấu xong"}: ${title}`}
        disabled={disabled}
        onClick={onToggle}
        className={`flex size-4 items-center justify-center rounded border transition-colors ${
          manual ? "border-primary bg-primary text-primary-foreground" : done ? "border-primary bg-accent-soft text-primary" : "border-input hover:border-primary"
        }`}
      >
        {done && <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3} />}
      </button>
    </span>
  );
}

/** Dưới một mục tiêu: các mục tiêu con nối bằng sợi chỉ, số đã xong, nút "+ Chia cho …". */
export function ChildGoals({ goal, split, onError }: { goal: Goal; split: SplitDown; onError: (message: string) => void }) {
  const list = split.children[goal.id] ?? [];
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();

  const toggle = (c: ChildGoal) =>
    start(async () => {
      const res = await updateGoalAction(c.id, { done: !c.manual });
      if (!res.ok) onError(res.error);
    });

  return (
    <div className="pl-7 text-sm">
      {list.length > 0 && (
        <>
          <p className="relative text-sm text-ink-3 tabular-nums">
            <span aria-hidden="true" className="absolute inset-y-0 -left-4.5 border-l-[1.5px] border-thread" />
            {list.filter((c) => c.done).length}/{list.length} mục tiêu {split.word} xong
          </p>
          <ul className="-ml-4.5" aria-label={`Mục tiêu ${split.word} của: ${goal.title}`}>
            {list.map((c, i) => (
              <li key={c.id} className="relative flex min-h-8 items-center gap-1.5 pl-4.5">
                {/* Sợi chỉ từ mục tiêu cha xuống từng con: nét đứng tới con cuối rồi rẽ vào ô tích */}
                <span aria-hidden="true" className={`absolute top-0 left-0 w-3.5 rounded-bl-lg border-b-[1.5px] border-l-[1.5px] ${c.done ? "border-primary" : "border-thread"} h-1/2`} />
                {i < list.length - 1 && <span aria-hidden="true" className="absolute inset-y-0 left-0 border-l-[1.5px] border-thread" />}
                <GoalCheck title={c.title} done={c.done} manual={c.manual} disabled={pending} onToggle={() => toggle(c)} />
                <ItemLink to={itemRef("goal", c.id)} className={`min-w-0 break-words ${c.done ? "text-ink-3" : ""}`}>
                  {c.title}
                </ItemLink>
                <Link href={c.href} className="ml-auto shrink-0 text-sm text-ink-3 tabular-nums underline-offset-4 hover:text-foreground hover:underline">
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {adding ? (
        <SplitForm goal={goal} split={split} onDone={() => setAdding(false)} onError={onError} />
      ) : (
        <button type="button" className="inline-flex min-h-10 items-center text-sm text-ink-3 underline-offset-4 hover:text-foreground hover:underline md:min-h-7" onClick={() => setAdding(true)}>
          + Chia cho {split.word}
        </button>
      )}
    </div>
  );
}

/** Tạo mục tiêu con: chọn kỳ + tên; cùng loại với cha. */
function SplitForm({ goal, split, onDone, onError }: { goal: Goal; split: SplitDown; onDone: () => void; onError: (message: string) => void }) {
  const [key, setKey] = useState(split.defaultKey);
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="my-1.5 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const text = title.trim();
        if (!text) return;
        start(async () => {
          const res = await createGoalAction(split.level, key, text, goal.type, goal.id);
          if (!res.ok) return onError(res.error);
          setTitle("");
          onDone();
        });
      }}
    >
      <NativeSelect
        label={split.word}
        value={key}
        options={split.periods.map((w) => w.key)}
        labels={Object.fromEntries(split.periods.map((w) => [w.key, w.label]))}
        onChange={setKey}
        className="h-8 max-md:h-10"
      />
      <Input
        autoFocus
        aria-label={`Mục tiêu ${split.word} cho: ${goal.title}`}
        placeholder={`Mục tiêu ${split.word}…`}
        value={title}
        maxLength={MAX_GOAL_TITLE}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onDone()}
        className="h-8 min-w-48 flex-1 max-md:h-10"
      />
      <Button type="submit" size="sm" disabled={pending || !title.trim()} className="max-md:h-10">
        {pending ? "Đang thêm…" : "Thêm"}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onDone} className="max-md:h-10">
        Huỷ
      </Button>
    </form>
  );
}

/** Dưới mục tiêu có cha: tên mục tiêu cha (bấm mở nó), hoặc ô chọn lại khi đang đổi. */
export function ParentLine({ goal, up, editing, onDone, onError }: { goal: Goal; up: SplitUp; editing: boolean; onDone: () => void; onError: (message: string) => void }) {
  const [pending, start] = useTransition();
  const parent = up.options.find((p) => p.id === goal.parentId);
  if (editing) {
    return (
      <div className="mt-1 flex flex-wrap items-center gap-2 pl-7">
        <ParentSelect
          up={up}
          value={goal.parentId ?? ""}
          onChange={(v) =>
            start(async () => {
              const res = await setGoalParentAction(goal.id, v || null);
              if (!res.ok) onError(res.error);
              onDone();
            })
          }
        />
        {pending ? (
          <span className="text-sm text-muted-foreground">Đang lưu…</span>
        ) : (
          <Button type="button" size="sm" variant="ghost" onClick={onDone}>
            Huỷ
          </Button>
        )}
      </div>
    );
  }
  if (!parent) return null;
  return (
    <p className="flex min-w-0 items-center gap-1.5 pl-7 text-sm text-muted-foreground">
      <CornerLeftUpIcon aria-hidden="true" className="size-3.5 shrink-0 text-thread" />
      <span className="sr-only">Thuộc mục tiêu {up.word}: </span>
      <ItemLink to={itemRef("goal", parent.id)} className="truncate">
        {parent.title}
      </ItemLink>
    </p>
  );
}

/** Ô chọn mục tiêu cha (form thêm và khi đổi cha). */
export function ParentSelect({ up, value, onChange }: { up: SplitUp; value: string; onChange: (v: string) => void }) {
  return (
    <NativeSelect
      label={`Thuộc mục tiêu ${up.word}`}
      value={value}
      options={["", ...up.options.map((p) => p.id)]}
      labels={{ "": `Không thuộc mục tiêu ${up.word}`, ...Object.fromEntries(up.options.map((p) => [p.id, p.title])) }}
      onChange={onChange}
      className="max-w-64 max-md:h-10 max-md:max-w-full"
    />
  );
}
