"use client";

// Các form sửa nhỏ chỉ dùng trong ngăn chi tiết: việc đã xong (chỉ chữ), tên mục tiêu, nhật ký của một ngày.

import { useId, useState, useTransition } from "react";
import { saveDailyLogAction } from "@/app/actions/capture";
import { updateGoalAction } from "@/app/actions/goals";
import { updateDoneTaskAction } from "@/app/actions/tasks";
import { LogFields, isBlank } from "@/components/journal/log-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_GOAL_TITLE, type Goal } from "@/lib/goals";
import type { LogText } from "@/lib/journal";
import { MAX_TEXT } from "@/lib/quick-capture";
import type { DailyLog, Task } from "@/lib/types";
import { MentionTextarea } from "./mention-textarea";

type Close = { onClose: () => void; reload: () => Promise<void> };

function useSave({ onClose, reload }: Close) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (call: () => Promise<{ ok?: boolean; error?: string; message?: string }>) =>
    start(async () => {
      setError(null);
      const res = await call();
      if (!res.ok) return setError(res.error ?? res.message ?? "Chưa lưu được.");
      await reload();
      onClose();
    });
  return { error, pending, save };
}

function Actions({ error, pending, disabled, onClose }: { error: string | null; pending: boolean; disabled?: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && (
        <p role="alert" className="w-full text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || disabled}>
        {pending ? "Đang lưu…" : "Lưu"}
      </Button>
      <Button type="button" variant="ghost" onClick={onClose}>
        Hủy
      </Button>
    </div>
  );
}

/** Việc đã xong chỉ sửa tên và ghi chú: form đầy đủ sẽ mở lại việc và xoá Ngày xong. */
export function DoneTaskForm({ task, ...close }: { task: Task } & Close) {
  const [title, setTitle] = useState(task.title);
  const [note, setNote] = useState(task.note);
  const { error, pending, save } = useSave(close);
  const id = useId();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) save(() => updateDoneTaskAction(task.id, { title, note }));
      }}
    >
      <Input aria-label="Tên việc" value={title} maxLength={MAX_TEXT} autoComplete="off" autoFocus onChange={(e) => setTitle(e.target.value)} />
      <div className="space-y-1.5">
        <label htmlFor={`${id}-note`} className="block font-medium">
          Ghi chú
        </label>
        <MentionTextarea id={`${id}-note`} rows={4} maxLength={MAX_TEXT} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Actions error={error} pending={pending} disabled={!title.trim()} onClose={close.onClose} />
    </form>
  );
}

export function RenameGoalForm({ goal, ...close }: { goal: Goal } & Close) {
  const [title, setTitle] = useState(goal.title);
  const { error, pending, save } = useSave(close);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) save(() => updateGoalAction(goal.id, { title }));
      }}
    >
      <Input aria-label="Tên mục tiêu" value={title} maxLength={MAX_GOAL_TITLE} autoComplete="off" autoFocus onChange={(e) => setTitle(e.target.value)} />
      <Actions error={error} pending={pending} disabled={!title.trim()} onClose={close.onClose} />
    </form>
  );
}

export function DayLogForm({ day, log, today, ...close }: { day: string; log: DailyLog | null; today: boolean } & Close) {
  const [values, setValues] = useState<LogText>({ done: log?.done ?? "", dropped: log?.dropped ?? "", learned: log?.learned ?? "" });
  const { error, pending, save } = useSave(close);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData();
        form.set("day", day);
        for (const [key, value] of Object.entries(values)) form.set(key, value);
        save(() => saveDailyLogAction({}, form));
      }}
    >
      <LogFields values={values} onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))} question={today ? "Hôm nay thế nào?" : "Hôm đó thế nào?"} autoFocus />
      <Actions error={error} pending={pending} disabled={isBlank(values)} onClose={close.onClose} />
    </form>
  );
}
