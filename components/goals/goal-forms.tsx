"use client";

// Các form nhỏ của trang Mục tiêu (SPEC.md mục 5.3): thêm mục tiêu, thêm việc, chia nhỏ, gắn thói quen, chuyển kỳ.

import { useRef, useState, useTransition } from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { carryOverGoalsAction, createGoalAction, trashGoalAction } from "@/app/actions/goals";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { DEFAULT_THRESHOLD, MAX_GOAL_TITLE, type Goal } from "@/lib/goals";
import type { Level } from "@/lib/period";
import { MAX_TEXT } from "@/lib/quick-capture";
import { fold } from "@/lib/text";
import type { Down, Up } from "./goal-panel";

type OnError = (message: string) => void;

/** Toast "Đã thêm mục tiêu" kèm Hoàn tác (xoá mềm). Dòng vừa thêm có thể ở kỳ khác nên lỗi báo bằng toast. */
const addedToast = (id: string, title: string) =>
  undoToast(`Đã thêm mục tiêu “${title}”`, async () => {
    const res = await trashGoalAction(id, true);
    if (!res.ok) toast.error(`Chưa hoàn tác được. ${res.error}`);
  });

const EXAMPLE: Record<Level, string> = {
  week: "Ví dụ: Dọn xong phòng làm việc",
  month: "Ví dụ: Đọc xong hai cuốn sách",
  quarter: "Ví dụ: Chạy được 5 km",
  year: "Ví dụ: Khoẻ hơn năm ngoái",
};

export function AddGoal({ level, periodKey, name, up, onError }: { level: Level; periodKey: string; name: string; up: Up | null; onError: OnError }) {
  const [title, setTitle] = useState("");
  const [parent, setParent] = useState("");
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus();
        const text = title.trim();
        if (!text || pending) return;
        start(async () => {
          // Loại mục tiêu không còn trên giao diện: mục tiêu mới luôn là "Thường"
          const res = await createGoalAction(level, periodKey, text, "Thường", parent || null);
          if (!res.ok) return onError(res.error);
          setTitle("");
          setParent("");
          addedToast(res.id, text);
        });
      }}
    >
      <div className="flex gap-2">
        <Input ref={input} aria-label={`Mục tiêu mới cho ${name}`} placeholder={EXAMPLE[level]} value={title} maxLength={MAX_GOAL_TITLE} autoComplete="off" onChange={(e) => setTitle(e.target.value)} />
        <Button type="submit" disabled={pending}>
          {pending ? "Đang thêm…" : "Thêm"}
        </Button>
      </div>
      {/* Chỉ hỏi khi đã gõ tên, để ô thêm lúc đầu chỉ có một việc phải làm */}
      {title.trim() && up && up.options.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem]">
          <span className="text-muted-foreground">Để tới</span>
          <ParentSelect up={up} value={parent} onChange={setParent} />
        </div>
      )}
    </form>
  );
}

export function ParentSelect({ up, value, onChange }: { up: Up; value: string; onChange: (v: string) => void }) {
  return (
    <NativeSelect
      label={`Để tới mục tiêu ${up.word}`}
      value={value}
      empty={`Chưa chọn mục tiêu ${up.word}`}
      options={up.options.map((p) => p.id)}
      labels={Object.fromEntries(up.options.map((p) => [p.id, p.title]))}
      onChange={onChange}
      className="max-w-full min-w-0 md:max-w-96"
    />
  );
}

/**
 * "+ Thêm việc": gõ tên rồi Enter là tạo việc mới; việc đang có khớp chữ gõ hiện bên dưới để chọn. Trùng hẳn tên một việc
 * đang có thì dùng việc đó, không tạo thêm bản nữa. Form giữ mở để thêm nhiều việc liền.
 */
export function AddTask({
  goalTitle,
  openTasks,
  onNew,
  onPick,
  onClose,
}: {
  goalTitle: string;
  openTasks: { id: string; title: string }[];
  onNew: (title: string) => Promise<boolean>;
  onPick: (t: { id: string; title: string }) => Promise<boolean>;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const q = fold(text);
  const shown = openTasks.filter((t) => fold(t.title).includes(q)).slice(0, 5);

  async function save(call: () => Promise<boolean>) {
    if (pending) return;
    setPending(true);
    if (await call()) setText("");
    setPending(false);
    input.current?.focus();
  }

  return (
    <form
      className="flex flex-col gap-2 py-1"
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus();
        const title = text.trim();
        if (!title) return;
        const same = openTasks.find((t) => t.title.trim().toLowerCase() === title.toLowerCase());
        save(() => (same ? onPick(same) : onNew(title)));
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) onClose();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <Input ref={input} autoFocus aria-label={`Việc mới cho mục tiêu: ${goalTitle}`} placeholder="Việc cần làm để tới mục tiêu này" value={text} maxLength={MAX_TEXT} autoComplete="off" onChange={(e) => setText(e.target.value)} className="min-w-48 flex-1" />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Đang thêm…" : "Thêm việc"}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Đóng
        </Button>
      </div>
      {shown.length > 0 && (
        <div>
          <p className="text-[0.8125rem] text-muted-foreground">Hoặc chọn việc đang có</p>
          <ul>
            {shown.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => save(() => onPick(t))}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[0.9375rem] hover:bg-surface-muted disabled:opacity-60 max-md:min-h-11"
                >
                  <PlusIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  <span className="min-w-0 break-words">{t.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

/** Thêm một mục tiêu nhỏ hơn ở cấp dưới; giữ loại của mục tiêu lớn để thứ tự cũ không đổi. */
export function SplitForm({ goal, down, onClose, onError }: { goal: Goal; down: Down; onClose: () => void; onError: OnError }) {
  const [key, setKey] = useState(down.defaultKey);
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      className="flex flex-wrap gap-2 py-1"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) onClose();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus();
        const text = title.trim();
        if (!text || pending) return;
        start(async () => {
          const res = await createGoalAction(down.level, key, text, goal.type, goal.id);
          if (!res.ok) return onError(res.error);
          addedToast(res.id, text);
          onClose();
        });
      }}
    >
      <NativeSelect label={`Chọn ${down.word}`} value={key} options={down.periods.map((p) => p.key)} labels={Object.fromEntries(down.periods.map((p) => [p.key, p.label]))} onChange={setKey} />
      <Input ref={input} autoFocus aria-label={`Mục tiêu ${down.word} để tới: ${goal.title}`} placeholder={`Mục tiêu ${down.word}`} value={title} maxLength={MAX_GOAL_TITLE} autoComplete="off" onChange={(e) => setTitle(e.target.value)} className="min-w-48 flex-1" />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Đang thêm…" : "Thêm"}
      </Button>
      <Button type="button" variant="ghost" onClick={onClose}>
        Đóng
      </Button>
    </form>
  );
}

/** Gắn một thói quen và ngưỡng %: trăng của mục tiêu theo thói quen, đủ ngưỡng thì tính là xong. */
export function LinkHabit({
  goal,
  habits,
  onSave,
  onClose,
}: {
  goal: Goal;
  habits: { id: string; name: string }[];
  onSave: (habitId: string | null, threshold: number | null) => Promise<boolean>;
  onClose: () => void;
}) {
  const [habitId, setHabitId] = useState(goal.habitId ?? habits[0]?.id ?? "");
  const [threshold, setThreshold] = useState(String(goal.threshold ?? DEFAULT_THRESHOLD));
  const [saving, setSaving] = useState(false);
  const value = Number(threshold);
  const valid = habitId !== "" && Number.isInteger(value) && value >= 1 && value <= 100;
  const save = async (h: string | null, t: number | null) => {
    setSaving(true);
    const ok = await onSave(h, t);
    setSaving(false);
    if (ok) onClose();
  };

  if (habits.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-2 py-1 text-[0.9375rem] text-muted-foreground">
        Chưa có thói quen nào để gắn. Thêm ở trang Thói quen trước.
        <Button variant="ghost" onClick={onClose}>
          Đóng
        </Button>
      </div>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2 py-1 text-[0.9375rem]"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save(habitId, value);
      }}
    >
      <span className="text-muted-foreground">Tính là xong khi</span>
      <NativeSelect label="Thói quen" value={habitId} options={habits.map((h) => h.id)} labels={Object.fromEntries(habits.map((h) => [h.id, h.name]))} onChange={setHabitId} className="max-w-full" />
      <span className="text-muted-foreground">đạt từ</span>
      <Input aria-label="Phần trăm số ngày" type="number" inputMode="numeric" min={1} max={100} value={threshold} onChange={(e) => setThreshold(e.target.value)} className="w-20" />
      <span className="text-muted-foreground">% số ngày</span>
      <span className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={!valid || saving}>
          {saving ? "Đang lưu…" : "Lưu"}
        </Button>
        {goal.habitId && (
          <Button type="button" variant="ghost" disabled={saving} onClick={() => save(null, null)}>
            Bỏ thói quen
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onClose}>
          Đóng
        </Button>
      </span>
    </form>
  );
}

/**
 * Chuyển mục tiêu chưa xong sang kỳ sau: tạo bản sao ở kỳ sau, mục tiêu cũ giữ nguyên. Gửi đúng danh sách đang hiện là
 * chưa xong → số trên nút khớp số đã chuyển (rà soát A2 lỗi 2); xong thì ẩn nút.
 */
export function CarryOver({ level, periodKey, goalIds, to, onError }: { level: Level; periodKey: string; goalIds: string[]; to: string; onError: OnError }) {
  const [pending, start] = useTransition();
  const [carried, setCarried] = useState<string | null>(null);
  const key = goalIds.join(",");
  if (carried === key || goalIds.length === 0) return null;

  const carry = () =>
    start(async () => {
      const res = await carryOverGoalsAction(level, periodKey, goalIds);
      if (!res.ok) return onError(res.error);
      setCarried(key);
      if (res.ids.length === 0) return void undoToast(`Các mục tiêu này đã có ở ${to}.`);
      const had = goalIds.length - res.ids.length;
      undoToast(`Đã chuyển ${res.ids.length} mục tiêu sang ${to}${had ? `, ${had} đã có sẵn` : ""}.`, async () => {
        const results = await Promise.all(res.ids.map((id) => trashGoalAction(id, true)));
        const failed = results.find((r) => !r.ok);
        if (failed && !failed.ok) return onError(failed.error);
        setCarried(null);
      });
    });

  return (
    // nhãn dài trên điện thoại được xuống dòng thay vì tràn ngang (rà soát 375px)
    <Button variant="secondary" className="h-auto min-h-10 max-w-full self-start py-2 text-left whitespace-normal max-md:h-auto max-md:min-h-11" disabled={pending} onClick={carry}>
      {pending ? "Đang chuyển…" : `Chuyển ${goalIds.length} mục tiêu chưa xong sang ${to}`}
    </Button>
  );
}
