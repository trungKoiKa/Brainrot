"use client";

// Các chỗ nhập của trang Mục tiêu (SPEC.md mục 5.4): thêm mục tiêu, thêm việc, chuyển kỳ. Sửa thì ở ngăn chi tiết.

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { carryOverGoalsAction, createGoalAction, trashGoalAction } from "@/app/actions/goals";
import { AddLine } from "@/components/add-line";
import { WhenPicker } from "@/components/tasks/when-picker";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { MAX_GOAL_TITLE } from "@/lib/goals";
import type { Level } from "@/lib/period";
import { MAX_TEXT } from "@/lib/quick-capture";
import { readQuickDate } from "@/lib/quick-date";
import { reach } from "@/lib/reach";
import { fold } from "@/lib/text";
import type { Named, Up } from "./goal-panel";

/** Toast "Đã thêm" kèm Hoàn tác (xoá mềm). Dòng vừa thêm có thể ở kỳ khác nên lỗi báo bằng toast. */
const addedToast = (id: string, title: string) =>
  undoToast(`Đã thêm “${title}”`, async () => {
    const res = await reach(() => trashGoalAction(id, true));
    if (!res.ok) toast.error(`Chưa hoàn tác được. ${res.error}`);
  });

/** Chỉ cần tên; có mục tiêu lớn hơn thì chọn được luôn. Tính theo thói quen thì đặt sau, trong ngăn chi tiết. */
export function AddGoal({ level, periodKey, name, up }: { level: Level; periodKey: string; name: string; up: Up | null }) {
  const { line, add } = useAddLine();
  const [parent, setParent] = useState("");

  const submit = () => {
    setParent("");
    add(async (text) => {
      // Loại mục tiêu không còn trên giao diện: mục tiêu mới luôn là "Thường"
      const res = await reach(() => createGoalAction(level, periodKey, text, "Thường", parent || null));
      if (!res.ok) return res.error;
      addedToast(res.id, text);
      return null;
    }, () => {
      setParent(parent);
      return true;
    });
  };

  return (
    <AddLine label={`Thêm mục tiêu ${name}`} {...line} onSubmit={submit} maxLength={MAX_GOAL_TITLE}>
      {up && up.options.length > 0 && (
        <div className="w-full pt-1 md:pl-3">
          <NativeSelect
            label={`Thuộc mục tiêu ${up.word}`}
            value={parent}
            empty={`Thuộc mục tiêu ${up.word} nào?`}
            options={up.options.map((p) => p.id)}
            labels={Object.fromEntries(up.options.map((p) => [p.id, p.title]))}
            onChange={setParent}
            className="max-w-full min-w-0 text-ellipsis max-md:w-full md:max-w-72"
          />
        </div>
      )}
    </AddLine>
  );
}

/**
 * Gõ tên rồi Enter là tạo việc mới; việc đang có khớp chữ gõ hiện bên dưới để chọn. Trùng hẳn tên một việc đang có thì dùng
 * việc đó, không tạo thêm bản nữa.
 */
export function AddTask({ today, openTasks, onNew, onPick }: { today: string; openTasks: Named[]; onNew: (title: string, day: string, asIs: boolean) => Promise<string | null>; onPick: (t: Named) => Promise<string | null> }) {
  const { text, line, add } = useAddLine();
  const [picked, setPicked] = useState(""); // "" = để sau
  const [asIs, setAsIs] = useState(false);
  const read = asIs ? null : readQuickDate(text, today);
  const q = fold(text.trim());
  const shown = q ? openTasks.filter((t) => fold(t.title).includes(q)).slice(0, 3) : [];

  return (
    <AddLine
      label="Thêm việc"
      {...line}
      onChange={(v) => {
        if (!v.trim()) setAsIs(false);
        line.onChange(v);
      }}
      onSubmit={() => {
        setAsIs(false);
        add(
          (title) => {
            const same = openTasks.find((t) => t.title.trim().toLowerCase() === title.toLowerCase());
            return same ? onPick(same) : onNew(title, picked, asIs);
          },
          () => {
            setAsIs(asIs);
            return true;
          },
        );
      }}
      maxLength={MAX_TEXT}
    >
      <WhenPicker today={today} picked={picked} onPick={setPicked} read={read} keepText={() => setAsIs(true)} />
      {shown.length > 0 && (
        <div className="w-full">
          <p className="px-3 text-[0.9375rem] text-muted-foreground">Hoặc chọn việc đang có</p>
          <ul>
            {shown.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => add(() => onPick(t))} className="min-h-11 w-full rounded-sm px-3 py-2 text-left break-words hover:bg-accent-soft">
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
