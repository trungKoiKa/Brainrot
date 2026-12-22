"use client";

// Các chỗ nhập của trang Mục tiêu (SPEC.md mục 5.4): thêm mục tiêu, thêm việc, chia nhỏ, sửa, chuyển kỳ.

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { carryOverGoalsAction, createGoalAction, trashGoalAction, updateGoalAction } from "@/app/actions/goals";
import { AddLine } from "@/components/add-line";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { DEFAULT_THRESHOLD, MAX_GOAL_TITLE, type Goal } from "@/lib/goals";
import type { Level } from "@/lib/period";
import { MAX_TEXT } from "@/lib/quick-capture";
import { reach } from "@/lib/reach";
import { fold } from "@/lib/text";
import type { Down, GoalEdit, Named, Up } from "./goal-panel";

type Habits = { id: string; name: string }[];

/** Toast "Đã thêm" kèm Hoàn tác (xoá mềm). Dòng vừa thêm có thể ở kỳ khác nên lỗi báo bằng toast. */
const addedToast = (id: string, title: string) =>
  undoToast(`Đã thêm “${title}”`, async () => {
    const res = await reach(() => trashGoalAction(id, true));
    if (!res.ok) toast.error(`Chưa hoàn tác được. ${res.error}`);
  });

const percent = (text: string) => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
};
const BAD_PERCENT = "Số phần trăm phải từ 1 đến 100.";

/** Hai lựa chọn của một mục tiêu: thuộc mục tiêu lớn nào, đo bằng thói quen nào. Không có gì để chọn thì không hiện. */
function GoalOptions({
  up,
  habits,
  parent,
  onParent,
  habit,
  onHabit,
  need,
  onNeed,
}: {
  up: Up | null;
  habits: Habits;
  parent: string;
  onParent: (v: string) => void;
  habit: string;
  onHabit: (v: string) => void;
  need: string;
  onNeed: (v: string) => void;
}) {
  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5">
      {up && up.options.length > 0 && (
        <NativeSelect
          label={`Thuộc mục tiêu ${up.word}`}
          value={parent}
          empty={`Thuộc mục tiêu ${up.word} nào?`}
          options={up.options.map((p) => p.id)}
          labels={Object.fromEntries(up.options.map((p) => [p.id, p.title]))}
          onChange={onParent}
          className="max-w-full min-w-0 text-ellipsis max-md:w-full md:max-w-72"
        />
      )}
      {habits.length > 0 && (
        <NativeSelect
          label="Đo bằng thói quen"
          value={habit}
          empty="Đo bằng thói quen nào?"
          options={habits.map((h) => h.id)}
          labels={Object.fromEntries(habits.map((h) => [h.id, h.name]))}
          onChange={onHabit}
          className="max-w-full min-w-0 text-ellipsis max-md:w-full md:max-w-72"
        />
      )}
      {habit && (
        <label className="flex items-center gap-2">
          cần
          <Input aria-label="Phần trăm số ngày cần đạt" type="number" inputMode="numeric" min={1} max={100} value={need} onChange={(e) => onNeed(e.target.value)} className="w-20" />% số ngày
        </label>
      )}
    </div>
  );
}

export function AddGoal({ level, periodKey, name, up, habits }: { level: Level; periodKey: string; name: string; up: Up | null; habits: Habits }) {
  const [title, setTitle] = useState("");
  const [parent, setParent] = useState("");
  const [habit, setHabit] = useState("");
  const [need, setNeed] = useState(String(DEFAULT_THRESHOLD));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit() {
    input.current?.focus();
    const text = title.trim();
    const threshold = percent(need);
    if (habit && threshold === null) return setError(BAD_PERCENT);
    setError(null);
    start(async () => {
      // Loại mục tiêu không còn trên giao diện: mục tiêu mới luôn là "Thường"
      const res = await reach(() => createGoalAction(level, periodKey, text, "Thường", parent || null));
      if (!res.ok) return setError(res.error);
      if (habit) {
        const linked = await reach(() => updateGoalAction(res.id, { habitId: habit, threshold }));
        if (!linked.ok) toast.error(`Đã thêm mục tiêu nhưng chưa gắn được thói quen. ${linked.error}`);
      }
      setTitle((now) => (now.trim() === text ? "" : now));
      setParent("");
      setHabit("");
      setNeed(String(DEFAULT_THRESHOLD));
      addedToast(res.id, text);
    });
  }

  return (
    <AddLine label={`Thêm mục tiêu ${name}`} value={title} onChange={setTitle} onSubmit={submit} pending={pending} error={error} maxLength={MAX_GOAL_TITLE} inputRef={input}>
      {((up && up.options.length > 0) || habits.length > 0) && (
        <div className="w-full pt-1 md:pl-3">
          <GoalOptions up={up} habits={habits} parent={parent} onParent={setParent} habit={habit} onHabit={setHabit} need={need} onNeed={setNeed} />
        </div>
      )}
    </AddLine>
  );
}

/**
 * Gõ tên rồi Enter là tạo việc mới; việc đang có khớp chữ gõ hiện bên dưới để chọn. Trùng hẳn tên một việc đang có thì dùng
 * việc đó, không tạo thêm bản nữa.
 */
export function AddTask({ openTasks, onNew, onPick }: { openTasks: Named[]; onNew: (title: string) => Promise<string | null>; onPick: (t: Named) => Promise<string | null> }) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const q = fold(text.trim());
  const shown = q ? openTasks.filter((t) => fold(t.title).includes(q)).slice(0, 3) : [];

  async function save(call: () => Promise<string | null>) {
    if (pending) return;
    const sent = text.trim();
    input.current?.focus();
    setPending(true);
    const failed = await call();
    if (!failed) setText((now) => (now.trim() === sent ? "" : now));
    setError(failed);
    setPending(false);
  }

  return (
    <AddLine
      label="Thêm việc"
      value={text}
      onChange={setText}
      onSubmit={() => {
        const title = text.trim();
        const same = openTasks.find((t) => t.title.trim().toLowerCase() === title.toLowerCase());
        save(() => (same ? onPick(same) : onNew(title)));
      }}
      pending={pending}
      error={error}
      maxLength={MAX_TEXT}
      inputRef={input}
    >
      {shown.length > 0 && (
        <div className="w-full">
          <p className="px-3 text-[0.9375rem] text-muted-foreground">Hoặc chọn việc đang có</p>
          <ul>
            {shown.map((t) => (
              <li key={t.id}>
                <button type="button" disabled={pending} onClick={() => save(() => onPick(t))} className="min-h-11 w-full rounded-sm px-3 py-2 text-left break-words hover:bg-accent-soft disabled:opacity-60">
                  {t.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AddLine>
  );
}

/** Thêm một mục tiêu nhỏ hơn ở cấp dưới; giữ loại của mục tiêu lớn để thứ tự cũ không đổi. */
export function AddChild({ goal, down, onClose }: { goal: Goal; down: Down; onClose: () => void }) {
  const [key, setKey] = useState(down.defaultKey);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) onClose();
      }}
    >
      <AddLine
        label={`Thêm mục tiêu ${down.word} nhỏ hơn`}
        value={title}
        onChange={setTitle}
        onSubmit={() =>
          start(async () => {
            const text = title.trim();
            const res = await reach(() => createGoalAction(down.level, key, text, goal.type, goal.id));
            if (!res.ok) return setError(res.error);
            addedToast(res.id, text);
            onClose();
          })
        }
        pending={pending}
        error={error}
        maxLength={MAX_GOAL_TITLE}
        inputRef={input}
      >
        <NativeSelect label={`Chọn ${down.word}`} value={key} options={down.periods.map((p) => p.key)} labels={Object.fromEntries(down.periods.map((p) => [p.key, p.label]))} onChange={setKey} className="max-w-full md:ml-3" />
      </AddLine>
    </div>
  );
}

/** Mọi thứ đổi được của một mục tiêu, mở ra ngay tại chỗ tên của nó. */
export function EditGoal({
  goal,
  habits,
  up,
  down,
  onClose,
  onSave,
  onDone,
  onSplit,
  onRemove,
}: {
  goal: Goal;
  habits: Habits;
  up: Up | null;
  down: Down | null;
  onClose: () => void;
  onSave: (to: GoalEdit) => void;
  /** Đánh dấu xong hoặc bỏ; không có khi mục tiêu tự xong theo việc hay thói quen */
  onDone?: () => void;
  onSplit: () => void;
  onRemove: () => void;
}) {
  const known = up?.options.some((p) => p.id === goal.parentId) ? (goal.parentId ?? "") : "";
  const [title, setTitle] = useState(goal.title);
  const [parent, setParent] = useState(known);
  const [habit, setHabit] = useState(goal.habitId ?? "");
  const [need, setNeed] = useState(String(goal.threshold ?? DEFAULT_THRESHOLD));
  const [error, setError] = useState<string | null>(null);
  const then = (act: () => void) => () => {
    onClose();
    act();
  };

  return (
    <form
      noValidate
      aria-label={`Sửa mục tiêu: ${goal.title}`}
      className="flex flex-col gap-2.5 pb-3"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) onClose();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const text = title.trim().replace(/\s+/g, " ");
        const threshold = habit ? percent(need) : null;
        if (!text) return setError("Mục tiêu cần có tên.");
        if (habit && threshold === null) return setError(BAD_PERCENT);
        onClose();
        const to: GoalEdit = {
          title: text,
          habitId: habit || null,
          // Không đụng tới thói quen thì giữ nguyên ngưỡng đang lưu
          threshold: habit || goal.habitId ? threshold : goal.threshold,
          parentId: parent === known ? goal.parentId : parent || null,
        };
        if (to.title !== goal.title || to.habitId !== goal.habitId || to.threshold !== goal.threshold || to.parentId !== goal.parentId) onSave(to);
      }}
    >
      <Input autoFocus aria-label="Tên mục tiêu" value={title} maxLength={MAX_GOAL_TITLE} autoComplete="off" onChange={(e) => setTitle(e.target.value)} />
      <GoalOptions up={up} habits={habits} parent={parent} onParent={setParent} habit={habit} onHabit={setHabit} need={need} onNeed={setNeed} />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        <Button type="submit" className="mr-2">
          Lưu
        </Button>
        <Button type="button" variant="ghost" className="px-3" onClick={onClose}>
          Huỷ
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" className="px-3" onClick={then(onDone)}>
            {goal.done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}
          </Button>
        )}
        {down && (
          <Button type="button" variant="ghost" className="px-3" onClick={onSplit}>
            Chia thành mục tiêu {down.word}
          </Button>
        )}
        <Button type="button" variant="ghost" className="px-3 text-danger" onClick={then(onRemove)}>
          Xoá
        </Button>
      </div>
    </form>
  );
}

/**
 * Chuyển mục tiêu chưa xong sang kỳ sau: tạo bản sao ở kỳ sau, mục tiêu cũ giữ nguyên. Gửi đúng danh sách đang hiện là
 * chưa xong → số trên nút khớp số đã chuyển (rà soát A2 lỗi 2); xong thì ẩn nút.
 */
export function CarryOver({ level, periodKey, goalIds, to, onError }: { level: Level; periodKey: string; goalIds: string[]; to: string; onError: (message: string) => void }) {
  const [pending, start] = useTransition();
  const [carried, setCarried] = useState<string | null>(null);
  const key = goalIds.join(",");
  if (carried === key || goalIds.length === 0) return null;

  const carry = () =>
    start(async () => {
      const res = await reach(() => carryOverGoalsAction(level, periodKey, goalIds));
      if (!res.ok) return onError(res.error);
      setCarried(key);
      if (res.ids.length === 0) return void undoToast(`Các mục tiêu này đã có ở ${to}.`);
      const had = goalIds.length - res.ids.length;
      undoToast(`Đã chuyển ${res.ids.length} mục tiêu sang ${to}${had ? `, ${had} đã có sẵn` : ""}.`, async () => {
        const results = await Promise.all(res.ids.map((id) => reach(() => trashGoalAction(id, true))));
        const failed = results.find((r) => !r.ok);
        if (failed && !failed.ok) return onError(failed.error);
        setCarried(null);
      });
    });

  return (
    // nhãn dài trên điện thoại được xuống dòng thay vì tràn ngang (rà soát 375px)
    <Button variant="outline" className="mt-5 h-auto min-h-11 max-w-full py-2 text-left whitespace-normal" disabled={pending} onClick={carry}>
      {pending ? "Đang chuyển…" : `Chuyển ${goalIds.length} mục tiêu chưa xong sang ${to}`}
    </Button>
  );
}
