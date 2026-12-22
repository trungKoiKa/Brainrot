"use client";

import { useId, useRef, useState } from "react";
import { Link2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";
import { canMention } from "@/lib/links/mentions";
import type { IndexItem } from "@/lib/links/types";
import { MAX_TEXT } from "@/lib/quick-capture";
import { searchIndex, useItemIndex } from "./item-index";
import { KindIcon } from "./kind-icon";

/** Ghi vào ô như người dùng gõ: form controlled và bản nháp localStorage nhận qua `onChange` bình thường. */
function setNativeValue(el: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Ô chữ dài nối được sang mục khác (SPEC.md mục 13.1): nút "Nhắc tới việc, mục tiêu…" hoặc gõ `[[` mở danh sách, chọn thì chèn `[[Tên]]`.
 * Nhận đúng các prop của Textarea.
 */
export function MentionTextarea({ onInput, className, ...props }: React.ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const range = useRef({ start: 0, end: 0 });
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function show(typed: boolean) {
    const el = ref.current;
    if (!el) return;
    const end = el.selectionEnd;
    range.current = typed ? { start: el.selectionStart - 2, end } : { start: el.selectionStart, end };
    setProblem(null);
    setOpen(true);
  }

  function insert(item: IndexItem) {
    const el = ref.current;
    setOpen(false);
    if (!el) return;
    const { start, end } = range.current;
    const before = el.value.slice(0, start);
    const mention = `${/\S$/.test(before) ? " " : ""}[[${item.title}]]`;
    const next = before + mention + el.value.slice(end);
    if (next.length > (el.maxLength > 0 ? el.maxLength : MAX_TEXT)) {
      setProblem("Ô này đã gần hết chỗ, không chèn thêm được.");
      return;
    }
    setNativeValue(el, next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + mention.length, start + mention.length);
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Textarea
        {...props}
        className={cn("bg-surface px-3 leading-relaxed md:text-[0.9375rem]", className)}
        ref={ref}
        onInput={(e) => {
          onInput?.(e);
          const el = e.currentTarget;
          const ev = e.nativeEvent as InputEvent;
          // Chỉ khi vừa gõ dấu [ thứ hai (không phải dán, xoá hay bộ gõ đang ghép chữ)
          if (ev.data?.endsWith("[") && !ev.isComposing && el.value.slice(0, el.selectionStart).endsWith("[[")) show(true);
        }}
      />
      <div className="flex min-h-7 items-center gap-2">
        <Popover open={open} onOpenChange={(o) => (o ? show(false) : setOpen(false))}>
          <PopoverTrigger
            render={
              <Button type="button" variant="ghost" size="sm" className="-ml-2 px-2 text-[0.8125rem] font-medium text-muted-foreground max-md:h-11" disabled={props.disabled}>
                <Link2Icon aria-hidden="true" />
                Nhắc tới việc, mục tiêu…
              </Button>
            }
          />
          <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] gap-1 p-1.5" finalFocus={ref}>
            <Picker onPick={insert} onClose={() => setOpen(false)} />
          </PopoverContent>
        </Popover>
        {problem && (
          <p role="alert" className="text-[0.8125rem] text-danger">
            {problem}
          </p>
        )}
      </div>
    </div>
  );
}

function Picker({ onPick, onClose }: { onPick: (item: IndexItem) => void; onClose: () => void }) {
  const id = useId();
  const { items, loading, error } = useItemIndex(true);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const found = searchIndex(
    items.filter((i) => i.kind !== "day" && canMention(i.title)),
    query,
    7,
  );
  const at = Math.min(active, found.length - 1);

  return (
    <>
      <Input
        role="combobox"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-activedescendant={found[at] ? `${id}-${at}` : undefined}
        aria-label="Tìm mục để nhắc tới"
        placeholder="Tìm việc, mục tiêu, ghi chú…"
        value={query}
        autoComplete="off"
        autoFocus
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          e.stopPropagation(); // không để Enter / Esc nổi lên form bên ngoài (React chuyển sự kiện qua cả portal)
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (found.length) setActive((at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (found[at]) onPick(found[at]);
          }
        }}
      />
      <ul id={`${id}-list`} role="listbox" aria-label="Các mục" className="max-h-72 overflow-y-auto">
        {found.map((item, i) => (
          <li
            key={item.ref}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setActive(i)}
            onClick={() => onPick(item)}
            className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 max-md:min-h-11 ${i === at ? "bg-selected" : ""}`}
          >
            <KindIcon kind={item.kind} />
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            {item.hint && <span className="max-w-28 shrink-0 truncate text-[0.8125rem] text-ink-3">{item.hint}</span>}
          </li>
        ))}
      </ul>
      {found.length === 0 && (
        <p role="status" className="px-2 py-1.5 text-muted-foreground">
          {error ?? (loading ? "Đang tải…" : query.trim() ? `Không có mục nào khớp “${query.trim()}”.` : "Chưa có việc, mục tiêu hay ghi chú nào để nhắc tới.")}
        </p>
      )}
    </>
  );
}
