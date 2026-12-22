"use client";

// Mảnh dùng chung trong ngăn chi tiết: ô tự lưu (tên, ghi chú), dòng "nhãn + giá trị", dòng chọn mục tiêu.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import type { LinkRow } from "@/lib/links/types";
import { reach } from "@/lib/reach";
import { ItemLink } from "./item-link";
import { PickerPanel, type PickOption } from "./link-picker";

export type Result = { ok: true } | { ok: false; error: string };

/** Báo kèm Hoàn tác. Lúc bấm thì ngăn có thể đã đóng, nên hoàn tác lỗi báo bằng toast. */
export function undoable(message: string, undo: () => Promise<Result>) {
  undoToast(message, async () => {
    const res = await reach(undo);
    if (!res.ok) toast.error(`Chưa hoàn tác được. ${res.error}`);
  });
}

const same = (a: string, b: string) => a.trim() === b.trim();

/**
 * Chữ đang gõ của một ô tự lưu. `commit` lưu nếu đã đổi (gọi khi rời ô); `idle` thì ngừng gõ chừng đó mili giây cũng lưu;
 * đóng ngăn lúc đang gõ vẫn lưu. Lưu lỗi: `revert` trả lại chữ cũ, không thì giữ chữ vừa gõ để thử lại.
 */
export function useDraft(saved: string, write: (value: string) => Promise<Result>, { idle, revert = false }: { idle?: number; revert?: boolean } = {}) {
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  const [problem, setProblem] = useState<string | null>(null);
  // Chữ vừa gửi đi mà bản mới chưa về: so với nó, để sửa lại trong lúc chờ vẫn được tính là chưa lưu
  const [inFlight, setInFlight] = useState<string | null>(null);
  // Bản mới từ server: đang gõ dở thì giữ chữ đang gõ
  if (saved !== base) {
    setBase(saved);
    setInFlight(null);
    if (same(draft, inFlight ?? base) && !same(draft, saved)) setDraft(saved);
  }
  const dirty = !same(draft, inFlight ?? saved);
  const sent = useRef<string | null>(null);
  const alive = useRef(false);

  async function commit() {
    if (!dirty || sent.current === draft) return;
    sent.current = draft;
    setInFlight(draft);
    setProblem(null);
    const res = await reach(() => write(draft.trim()));
    if (res.ok) return;
    if (sent.current === draft) sent.current = null;
    setInFlight(null);
    if (!alive.current) return void toast.error(`Chưa lưu được “${draft.trim().slice(0, 60)}”. ${res.error}`);
    setProblem(res.error);
    if (revert) setDraft(saved);
  }

  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });
  useEffect(() => {
    sent.current = null;
  }, [saved]);
  useEffect(() => {
    if (!idle || !dirty) return;
    const timer = setTimeout(() => void latest.current(), idle);
    return () => clearTimeout(timer);
  }, [idle, dirty, draft]);
  useEffect(() => {
    alive.current = true;
    // Chuyển sang app khác hay đóng tab lúc đang gõ: lưu luôn
    const onHide = () => document.visibilityState === "hidden" && void latest.current();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      alive.current = false;
      void latest.current();
    };
  }, []);

  return { draft, setDraft, dirty, problem, commit, dismiss: () => setProblem(null) };
}

const titleClass = "min-w-0 flex-1 text-[1.375rem] leading-[1.3] font-semibold tracking-tight break-words md:text-2xl";

export const Title = ({ children }: { children: ReactNode }) => <h2 className={`${titleClass} text-pretty`}>{children}</h2>;

/** Tên sửa tại chỗ: Enter hoặc rời ô là lưu, Esc trả lại tên cũ, để trống thì tên cũ quay lại. */
export function EditableTitle({
  label,
  maxLength,
  done,
  field: { draft, setDraft, dirty, commit },
  saved,
}: {
  label: string;
  maxLength: number;
  done: boolean;
  field: ReturnType<typeof useDraft>;
  saved: string;
}) {
  return (
    <textarea
      data-autosave
      aria-label={label}
      rows={1}
      value={draft}
      maxLength={maxLength}
      autoComplete="off"
      enterKeyHint="done"
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
      onBlur={() => (draft.trim() ? void commit() : setDraft(saved))}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === "Escape" && dirty) {
          e.preventDefault();
          setDraft(saved);
        }
      }}
      className={`${titleClass} -mx-2 -my-[0.4375rem] min-h-11 field-sizing-content resize-none rounded-sm bg-transparent px-2 py-[0.4375rem] outline-offset-0! hover:bg-accent-soft focus:bg-transparent ${done ? "text-muted-foreground line-through decoration-2" : ""}`}
    />
  );
}

/** Một dòng "nhãn + giá trị", kẻ dưới như dòng việc. `wide`: giá trị dài thì trên điện thoại xuống dưới nhãn. */
export function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={`grid min-h-13 items-center border-b border-line py-1 md:grid-cols-[5.75rem_minmax(0,1fr)] ${wide ? "max-md:pt-2.5" : "grid-cols-[5.75rem_minmax(0,1fr)]"}`}>
      <span aria-hidden="true" className="text-muted-foreground">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap items-center">{children}</div>
    </div>
  );
}

/** Dòng chọn mục tiêu: tên mục tiêu đang gắn kèm "Đổi", hoặc nút chọn; bảng chọn mở ngay dưới dòng. */
export function GoalField({
  label,
  pick,
  search,
  current,
  options,
  clearLabel,
  onPick,
  onCreate,
}: {
  label: string;
  /** Chữ trên nút khi chưa gắn: "Chọn mục tiêu" */
  pick: string;
  /** Chữ mờ trong ô tìm */
  search: string;
  current: LinkRow | undefined;
  options: PickOption[];
  clearLabel: string;
  /** null = bỏ gắn */
  onPick: (option: PickOption | null) => void;
  onCreate?: (title: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => button.current?.focus());
  };
  return (
    <div className={open ? "border-b border-line pb-3 [&>[role=group]]:border-b-0" : ""}>
      <Field label={label}>
        {current && (
          <ItemLink to={current.ref} className="mr-3 min-w-0 flex-1 py-2.5 break-words">
            {current.title}
          </ItemLink>
        )}
        <Button
          ref={button}
          variant="ghost"
          aria-expanded={open}
          aria-label={current ? `Đổi mục tiêu: ${current.title}` : undefined}
          className={`px-3 font-medium ${current ? "-mr-3" : "-ml-3"} text-primary`}
          onClick={() => setOpen(!open)}
        >
          {current ? "Đổi" : pick}
        </Button>
      </Field>
      {open && (
        <PickerPanel
          label={search}
          empty="Chưa có mục tiêu nào đang chạy."
          options={options.filter((o) => !current?.ref.endsWith(o.id))}
          onPick={onPick}
          onCreate={onCreate}
          createLabel="Đặt mục tiêu tuần này:"
          clearLabel={current ? clearLabel : undefined}
          onClear={() => onPick(null)}
          onClose={close}
        />
      )}
    </div>
  );
}
