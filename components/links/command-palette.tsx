"use client";

// Ctrl/⌘ + K (SPEC.md mục 13.1): tìm mọi mục không dấu, mở trang, thêm việc hoặc ý tưởng từ bất kỳ màn nào.

import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRightIcon, LightbulbIcon, PlusIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { addIdeaAction } from "@/app/actions/capture";
import { createTaskAction } from "@/app/actions/tasks";
import { openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { fold } from "@/lib/text";
import { clearItemIndex, searchIndex, useItemIndex } from "./item-index";
import { KindIcon } from "./kind-icon";

const PAGES = [
  { href: "/today", label: "Today", also: "hom nay" },
  { href: "/tasks", label: "Tasks", also: "viec" },
  { href: "/goals", label: "Goal", also: "muc tieu thoi quen tuan" },
  { href: "/journal", label: "Journal", also: "nhat ky y tuong" },
  { href: "/knowledge", label: "Knowledge", also: "kien thuc ghi chu" },
  { href: "/brain", label: "Brain", also: "so do" },
  { href: "/dashboard", label: "Dashboard", also: "tong quan so lieu" },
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

type Row = { key: string; icon: React.ReactNode; text: React.ReactNode; hint?: string; run: () => void };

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
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 dark:bg-black/50" />
        <Dialog.Popup
          initialFocus={inputRef}
          className="fixed top-[12vh] left-1/2 z-50 flex max-h-[70vh] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-[10px] bg-raised text-foreground shadow-xl ring-1 ring-foreground/10 transition-opacity duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 max-md:top-4"
        >
          <Dialog.Title className="sr-only">Tìm nhanh</Dialog.Title>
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
  const [active, setActive] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const text = query.trim();
  const q = fold(text);

  const done = (run: () => void) => () => {
    setPalette(false);
    run();
  };

  const addTask = () =>
    start(async () => {
      const form = new FormData();
      form.set("title", text);
      const res = await createTaskAction({}, form);
      if (!res.ok) return setProblem(res.message ?? "Chưa thêm được việc.");
      const newId = res.id;
      setPalette(false);
      toast(`Đã thêm việc “${text}”.`, { duration: 8000, action: newId ? { label: "Mở", onClick: () => openItem(itemRef("task", newId)) } : undefined });
    });

  const addIdea = () =>
    start(async () => {
      const form = new FormData();
      form.set("idea", text);
      const res = await addIdeaAction({}, form);
      if (!res.ok) return setProblem(res.message ?? "Chưa lưu được ý tưởng.");
      setPalette(false);
      toast("Đã lưu ý tưởng.", { duration: 8000, action: { label: "Xem", onClick: () => router.push("/journal") } });
    });

  const rows: Row[] = [
    ...(q
      ? searchIndex(items, text, 8).map((i) => ({
          key: i.ref,
          icon: <KindIcon kind={i.kind} />,
          text: <span className={i.done ? "text-muted-foreground" : ""}>{i.title}</span>,
          hint: i.hint,
          run: done(() => openItem(i.ref)),
        }))
      : []),
    ...PAGES.filter((p) => fold(p.label).includes(q) || (q.length > 1 && p.also.includes(q))).map((p) => ({
      key: p.href,
      icon: <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />,
      text: `Mở ${p.label}`,
      run: done(() => router.push(p.href)),
    })),
    ...(text
      ? [
          { key: "task", icon: <PlusIcon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />, text: `Thêm việc: “${text}”`, run: addTask },
          { key: "idea", icon: <LightbulbIcon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />, text: `Ghi ý tưởng: “${text}”`, run: addIdea },
        ]
      : []),
  ];
  const at = Math.min(active, rows.length - 1);

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={rows[at] ? `${id}-${at}` : undefined}
          aria-label="Tìm hoặc thêm nhanh"
          placeholder="Tìm mọi thứ, hoặc gõ để thêm việc…"
          value={query}
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setProblem(null);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (rows.length) setActive((at + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              // Danh sách chưa về thì dòng đầu là "Thêm việc": Enter lúc này sẽ tạo nhầm việc
              if (!pending && !loading) rows[at]?.run();
            }
          }}
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <kbd className="shrink-0 text-xs text-ink-3">Esc</kbd>
      </div>
      {(problem || error || loading) && (
        <p role={problem || error ? "alert" : "status"} className={`px-4 pt-3 text-sm ${problem || error ? "text-danger" : "text-muted-foreground"}`}>
          {problem ?? error ?? "Đang tải danh sách…"}
        </p>
      )}
      <ul id={`${id}-list`} role="listbox" aria-label="Kết quả" className="min-h-0 overflow-y-auto p-2">
        {rows.map((r, i) => (
          <li
            key={r.key}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            ref={i === at ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
            onPointerMove={() => setActive(i)}
            onClick={() => !pending && r.run()}
            className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm ${i === at ? "bg-selected" : ""}`}
          >
            {r.icon}
            <span className="min-w-0 flex-1 truncate">{r.text}</span>
            {r.hint && <span className="max-w-40 shrink-0 truncate text-xs text-ink-3">{r.hint}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
