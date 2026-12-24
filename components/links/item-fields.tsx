"use client";

// Mảnh dùng chung trong ngăn chi tiết: ô tự lưu (tên, ghi chú), dòng "nhãn + giá trị", dòng chọn một mục khác.

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { retryToast, undoToast } from "@/components/undo-toast";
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

/** Ngăn chi tiết đưa xuống hàm hiện chữ "Đã lưu" cạnh nút đóng. */
export const SavedContext = createContext<() => void>(() => {});
/** `const saved = useSaved()`: gọi `saved()` mỗi khi một thay đổi đã lưu xong. Ô dùng `useDraft` thì tự gọi rồi. */
export const useSaved = () => useContext(SavedContext);

const same = (a: string, b: string) => a.trim() === b.trim();

/**
 * Chữ đang gõ của một ô tự lưu. `commit` lưu nếu đã đổi (gọi khi rời ô); `idle` thì ngừng gõ chừng đó mili giây cũng lưu;
 * đóng ngăn lúc đang gõ vẫn lưu. Lưu lỗi thì giữ chữ vừa gõ để thử lại. `required`: ô trống thì không lưu.
 */
export function useDraft(saved: string, write: (value: string) => Promise<Result>, { idle, required = false }: { idle?: number; required?: boolean } = {}) {
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  const [problem, setProblem] = useState<string | null>(null);
  // Các chữ đã gửi mà bản mới chưa về, cũ trước mới sau. Gõ và lưu tiếp trong lúc chờ thì bản của lần trước về giữa chừng:
  // bản đó cũ hơn chữ trong ô nên không được thay vào ô.
  const [sent, setSent] = useState<string[]>([]);
  if (saved !== base) {
    setBase(saved);
    const at = sent.findLastIndex((v) => same(v, saved));
    setSent(sent.slice(at < 0 ? sent.length : at + 1));
    // Không phải chữ mình gửi (sửa ở chỗ khác, hoàn tác, server chuẩn hoá): nhận, trừ khi đang gõ dở
    if (at < 0 && same(draft, sent.at(-1) ?? base)) setDraft(saved);
  }
  const before = sent.at(-1) ?? saved;
  const dirty = !same(draft, before);
  const turn = useRef(0);
  const sending = useRef<string | null>(null);
  const showSaved = useSaved();
  const alive = useRef(false);

  async function commit() {
    if (!dirty || sending.current === draft || (required && !draft.trim())) return;
    const mine = ++turn.current;
    sending.current = draft;
    setSent((list) => [...list, draft]);
    setProblem(null);
    const res = await reach(() => write(draft.trim()));
    if (res.ok) return void (alive.current && showSaved());
    setSent((list) => list.filter((v) => v !== draft));
    // Đã gửi bản mới hơn, gồm cả chữ này: bản đó lỗi thì tự báo
    if (mine !== turn.current) return;
    // Ngăn đã đóng: chữ chỉ còn ở đây, nên giữ câu báo tới khi lưu được
    if (!alive.current) return retryToast(`Chưa lưu được “${draft.trim().slice(0, 60)}”.`, res.error, () => write(draft.trim()), "Đã lưu.");
    setProblem(res.error);
  }

  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
    sending.current = null; // `dirty` đã tính cả chữ vừa gửi
  });
  useEffect(() => {
    // Vừa lỗi thì chờ gõ tiếp, rời ô, có mạng lại hoặc bấm "Thử lại", không tự gửi lại liên tục
    if (!idle || !dirty || problem) return;
    const timer = setTimeout(() => void latest.current(), idle);
    return () => clearTimeout(timer);
  }, [idle, dirty, draft, problem]);
  useEffect(() => {
    alive.current = true;
    const flush = () => void latest.current();
    // Chuyển sang app khác hay đóng tab lúc đang gõ: lưu luôn
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", flush);
      alive.current = false;
      flush();
    };
  }, []);

  // Tải lại hay đóng trang khi chữ vừa gõ chưa kịp lưu: trình duyệt hỏi lại một câu
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  return { draft, setDraft, dirty, problem, commit, dismiss: () => setProblem(null) };
}

const titleClass = "min-w-0 flex-1 text-[1.375rem] leading-[1.3] font-semibold tracking-[-0.01em] break-words md:text-2xl";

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
      spellCheck={false}
      enterKeyHint="done"
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
      onBlur={() => (draft.trim() ? void commit() : setDraft(saved))}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") {
          e.preventDefault();
          // Con trỏ ở lại trong ô: rời đi thì bàn phím rơi về đầu trang
          if (draft.trim()) void commit();
          else setDraft(saved);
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
/** Ô chọn trong ngăn: chữ trần, chỉ có mũi tên, cho khớp các dòng khác. */
export const PLAIN_SELECT = "min-h-11! max-w-full truncate border-0! bg-transparent pr-7! pl-0! [background-position-x:right]! focus-visible:outline-3! focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-0!";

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

/** Dòng chọn một mục khác (mục tiêu, thói quen): tên mục đang gắn kèm "Đổi", hoặc nút chọn; bảng chọn mở ngay dưới dòng. */
export function PickField({
  label,
  pick,
  search,
  change,
  empty,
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
  /** Tên đầy đủ của nút "Đổi" cho trình đọc màn hình: "Đổi mục tiêu" */
  change: string;
  /** Khi không có gì để chọn */
  empty: string;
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
          aria-label={current ? `${change}: ${current.title}` : undefined}
          className={`px-3 ${current ? "-mr-3" : "-ml-3"} text-primary`}
          onClick={() => setOpen(!open)}
        >
          {current ? "Đổi" : pick}
        </Button>
      </Field>
      {open && (
        <PickerPanel
          label={search}
          empty={empty}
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
