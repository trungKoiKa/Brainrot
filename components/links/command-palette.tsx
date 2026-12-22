"use client";

// Ctrl/⌘ + K (SPEC.md mục 13.1): tìm mọi mục không dấu, mở trang, thêm việc hoặc ý tưởng từ bất kỳ màn nào.

import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { toast } from "sonner";
import { addIdeaAction } from "@/app/actions/capture";
import { createTaskAction, deleteTaskAction } from "@/app/actions/tasks";
import { newTask, sayWhen } from "@/components/tasks/new-task";
import { Button } from "@/components/ui/button";
import { UNDO_MS, undoToast } from "@/components/undo-toast";
import { workdayVN } from "@/lib/date";
import { openItem } from "@/lib/links/open";
import { KIND_LABEL } from "@/lib/links/types";
import { fold } from "@/lib/text";
import { clearItemIndex, searchIndex, useItemIndex } from "./item-index";
import { reach } from "@/lib/reach";

const PAGES = [
  { href: "/today", label: "Hôm nay", also: "today" },
  { href: "/tasks", label: "Việc", also: "tasks cong viec" },
  { href: "/habits", label: "Thói quen", also: "habit" },
  { href: "/goals", label: "Mục tiêu", also: "goal" },
  { href: "/journal", label: "Nhật ký", also: "journal y tuong" },
  { href: "/knowledge", label: "Ghi chú", also: "knowledge kien thuc" },
  { href: "/settings", label: "Cài đặt", also: "du an linh vuc mat khau" },
];

let isOpen = false;
const listeners = new Set<() => void>();
const setPalette = (next: boolean) => {
  isOpen = next;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Mở bảng tìm nhanh từ nút ở khung trang. */
export const openPalette = () => setPalette(true);

type Row = { key: string; text: string; /** Loại mục, chữ nhạt ở bên phải */ kind?: string; done?: boolean; run: () => void };

export function CommandPalette() {
  const open = useSyncExternalStore(
    subscribe,
    () => isOpen,
    () => false,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => clearItemIndex, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault(); // Ctrl+K của trình duyệt nhảy lên thanh địa chỉ
        setPalette(!isOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setPalette}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          initialFocus={inputRef}
          className="fixed top-[12vh] left-1/2 z-50 flex max-h-[70vh] w-[min(38.75rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-sm bg-background text-foreground transition-opacity duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 max-md:top-4 max-md:max-h-[48dvh]"
        >
          <Dialog.Title className="sr-only">Tìm</Dialog.Title>
          <PaletteBody inputRef={inputRef} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PaletteBody({ inputRef }: { inputRef: React.RefObject<HTMLInputElement | null> }) {
  const id = useId();
  const router = useRouter();
  const { items, loading, error } = useItemIndex(true);
  const [query, setQuery] = useState("");
  /** null = chưa di chuyển, lấy dòng đầu tiên */
  const [active, setActive] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const text = query.trim();
  const q = fold(text);
  const today = workdayVN();
  const task = newTask(text, { today, day: today });
  const when = sayWhen(task.plannedOn, task.read, today);

  const done = (run: () => void) => () => {
    setPalette(false);
    run();
  };

  const addTask = () =>
    start(async () => {
      const res = await reach(() => createTaskAction({}, task.form));
      if (!res.ok) return setProblem(res.message ?? "Chưa thêm được việc.");
      const newId = "id" in res ? res.id : undefined;
      setPalette(false);
      undoToast(`Đã thêm “${task.title}”, ${when}`, newId ? () => void reach(() => deleteTaskAction(newId)) : undefined);
    });

  const addIdea = () =>
    start(async () => {
      const form = new FormData();
      form.set("idea", text);
      const res = await reach(() => addIdeaAction({}, form));
      if (!res.ok) return setProblem(res.message ?? "Chưa lưu được ý tưởng.");
      setPalette(false);
      toast("Đã lưu ý tưởng.", { duration: UNDO_MS, action: { label: "Xem", onClick: () => router.push("/journal?tab=ideas") } });
    });

  const found: Row[] = text
    ? [
        ...searchIndex(items, text, 8).map((i) => ({ key: i.ref, text: i.title, kind: KIND_LABEL[i.kind], done: i.done, run: done(() => openItem(i.ref)) })),
        ...PAGES.filter((p) => fold(p.label).includes(q) || (q.length > 1 && p.also.includes(q))).map((p) => ({ key: p.href, text: p.label, kind: "Trang", run: done(() => router.push(p.href)) })),
      ]
    : [];
  // Chưa gõ gì thì chỉ có ô tìm: năm trang chính đã nằm sẵn trên màn hình
  const rows: Row[] = text ? [...found, { key: "task", text: `Thêm việc ${when}: “${task.title}”`, run: addTask }, { key: "idea", text: `Ghi ý tưởng: “${text}”`, run: addIdea }] : [];
  // Không tìm thấy gì thì dòng "Thêm việc hôm nay" được chọn sẵn, đúng như chữ trong ô tìm; thêm nhầm thì có Hoàn tác
  const at = Math.min(active ?? 0, rows.length - 1);
  const note = problem ?? error ?? (!text ? null : loading ? "Đang tải danh sách…" : found.length ? null : `Không tìm thấy “${text.length > 60 ? `${text.slice(0, 59)}…` : text}”.`);

  return (
    <>
      <div className="flex items-center border-b-2 border-primary">
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={rows[at] ? `${id}-${at}` : undefined}
          aria-label="Tìm hoặc thêm việc"
          placeholder="Tìm hoặc thêm việc"
          value={query}
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(null);
            setProblem(null);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (rows.length) setActive(e.key === "ArrowDown" ? (at + 1) % rows.length : (at + rows.length - 1) % rows.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              // Danh sách chưa về thì chưa biết có gì khớp
              if (!pending && !loading) rows[at]?.run();
            }
          }}
          className="h-16.5 min-w-0 flex-1 bg-transparent px-5 text-[1.3125rem] outline-none placeholder:text-muted-foreground placeholder:opacity-100"
        />
        <Dialog.Close render={<Button variant="ghost" size="icon" aria-label="Đóng" className="mr-1.5 md:hidden" />}>
          <XIcon className="size-6" />
        </Dialog.Close>
      </div>
      {note && (
        <p role={problem || error ? "alert" : "status"} className={`px-5 pt-3 ${problem || error ? "text-danger" : "text-muted-foreground"}`}>
          {note}
        </p>
      )}
      <ul id={`${id}-list`} role="listbox" aria-label="Kết quả" className={`min-h-0 overflow-y-auto ${rows.length ? "py-1.5" : ""}`}>
        {rows.map((r, i) => (
          <li
            key={r.key}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            ref={i === at ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
            onPointerMove={() => setActive(i)}
            onClick={() => !pending && r.run()}
            className={`flex min-h-12 cursor-pointer items-center justify-between gap-4 px-5 py-2.5 ${i === at ? "bg-accent-soft shadow-[inset_3px_0_0_var(--primary)]" : ""} ${r.key === "task" && i > 0 ? "border-t border-line" : ""}`}
          >
            <span className={`min-w-0 truncate ${r.done ? "text-muted-foreground line-through" : ""}`}>{r.text}</span>
            {r.kind && <span className="shrink-0 text-muted-foreground">{r.kind}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
