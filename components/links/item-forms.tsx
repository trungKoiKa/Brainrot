"use client";

// Các form sửa nhỏ chỉ dùng trong ngăn chi tiết: việc đã xong (chỉ chữ), tên mục tiêu, nhật ký của một ngày.

import { useState, useTransition } from "react";
import { saveDailyLogAction } from "@/app/actions/capture";
import { updateGoalAction } from "@/app/actions/goals";
import { updateDoneTaskAction } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_GOAL_TITLE, type Goal } from "@/lib/goals";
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
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <Button type="button" variant="ghost" className="ml-auto max-md:h-10" onClick={onClose}>
        Hủy
      </Button>
      <Button type="submit" className="max-md:h-10" disabled={pending || disabled}>
        {pending ? "Đang lưu…" : "Lưu"}
      </Button>
    </div>
  );
}

/** Việc đã xong chỉ sửa tên và ghi chú: form đầy đủ sẽ mở lại việc và xoá Ngày xong. */
export function DoneTaskForm({ task, ...close }: { task: Task } & Close) {
  const [title, setTitle] = useState(task.title);
  const [note, setNote] = useState(task.note);
  const { error, pending, save } = useSave(close);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) save(() => updateDoneTaskAction(task.id, { title, note }));
      }}
    >
      <Input aria-label="Tên việc" value={title} maxLength={MAX_TEXT} autoComplete="off" autoFocus onChange={(e) => setTitle(e.target.value)} />
      <MentionTextarea aria-label="Ghi chú" placeholder="Ghi chú" rows={4} maxLength={MAX_TEXT} value={note} onChange={(e) => setNote(e.target.value)} />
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

const LOG_FIELDS = [
  { key: "done", label: "Xong" },
  { key: "dropped", label: "Chưa xong" },
  { key: "learned", label: "Học được" },
] as const;

export function DayLogForm({ day, log, ...close }: { day: string; log: DailyLog | null } & Close) {
  const [values, setValues] = useState({ done: log?.done ?? "", dropped: log?.dropped ?? "", learned: log?.learned ?? "" });
  const { error, pending, save } = useSave(close);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData();
        form.set("day", day);
        for (const f of LOG_FIELDS) form.set(f.key, values[f.key]);
        save(() => saveDailyLogAction({}, form));
      }}
    >
      {LOG_FIELDS.map((f) => (
        <div key={f.key} className="space-y-1">
          <label htmlFor={`log-${f.key}`} className="font-semibold">
            {f.label}
          </label>
          <MentionTextarea id={`log-${f.key}`} rows={3} maxLength={MAX_TEXT} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
        </div>
      ))}
      <Actions error={error} pending={pending} onClose={close.onClose} />
    </form>
  );
}
