"use client";

import { useId, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { cn } from "cn";
import { Textarea } from "@/components/ui/textarea";
import { canMention } from "@/lib/links/mentions";
import { KIND_LABEL, type IndexItem } from "@/lib/links/types";
import { MAX_TEXT } from "@/lib/quick-capture";
import { searchIndex, useItemIndex } from "./item-index";

/** Ghi vào ô như người dùng gõ: form controlled và bản nháp localStorage nhận qua `onChange` bình thường. */
function setNativeValue(el: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Chữ đang gõ sau `[[` ngay trước con trỏ; không ở trong ngoặc mở nào thì null. */
const openMention = (el: HTMLTextAreaElement) => (el.selectionStart === el.selectionEnd ? (/\[\[([^[\]\n]{0,80})$/.exec(el.value.slice(0, el.selectionStart))?.[1] ?? null) : null);

/**
 * Ô chữ dài nối được sang mục khác (SPEC.md mục 13.1): gõ `[[` thì danh sách hiện ngay dưới ô, gõ tiếp để lọc, chọn thì
 * thành `[[Tên]]`. Con trỏ luôn ở trong ô. Nhận đúng các prop của Textarea.
 */
export function MentionTextarea({ onInput, onKeyDown, onBlur, className, ...props }: React.ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  /** null = danh sách đóng */
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const open = query !== null;
  const { items, loading, error } = useItemIndex(open);
  const found = open
    ? searchIndex(
        items.filter((i) => i.kind !== "day" && canMention(i.title)),
        query,
        6,
      )
    : [];
  const at = Math.min(active, found.length - 1);
  const status = found.length ? null : (error ?? (loading ? "Đang tải…" : query ? `Không có mục nào khớp “${query}”.` : "Chưa có gì để nhắc tới."));

  function insert(item: IndexItem) {
    const el = ref.current;
    setQuery(null);
    if (!el || query === null) return;
    const end = el.selectionStart;
    const start = end - query.length - 2;
    const mention = `[[${item.title}]]`;
    const next = el.value.slice(0, start) + mention + el.value.slice(end).replace(/^\]\]/, "");
    if (next.length > (el.maxLength > 0 ? el.maxLength : MAX_TEXT)) return setProblem("Ô này đã gần hết chỗ, không chèn thêm được.");
    setNativeValue(el, next);
    el.focus();
    el.setSelectionRange(start + mention.length, start + mention.length);
  }

  return (
    <div className="min-w-0">
      <Textarea
        {...props}
        aria-autocomplete="list"
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={found[at] ? `${id}-${at}` : undefined}
        className={cn("leading-relaxed", className)}
        ref={ref}
        onInput={(e) => {
          onInput?.(e);
          setProblem(null);
          setActive(0);
          setQuery(openMention(e.currentTarget));
        }}
        onBlur={(e) => {
          setQuery(null);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (open && !e.nativeEvent.isComposing) {
            const move = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? found.length - 1 : 0;
            if (e.key === "Escape" || (found.length > 0 && (move || e.key === "Enter" || e.key === "Tab"))) {
              // Phím này là của danh sách, không để form hay ngăn chi tiết bên ngoài nhận
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") setQuery(null);
              else if (move) setActive((at + move) % found.length);
              else insert(found[at]);
              return;
            }
            // Con trỏ rời chỗ đang gõ thì danh sách không còn đúng nữa
            if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") setQuery(null);
          }
          onKeyDown?.(e);
        }}
      />
      {problem && (
        <p role="alert" className="mt-1 text-danger">
          {problem}
        </p>
      )}
      <Popover.Root open={open} onOpenChange={(o) => !o && setQuery(null)}>
        <Popover.Portal>
          <Popover.Positioner anchor={ref} align="start" side="bottom" sideOffset={4} className="isolate z-50">
            <Popover.Popup
              data-slot="popover-content"
              aria-label="Nhắc tới"
              initialFocus={false}
              finalFocus={false}
              // Bấm vào danh sách không làm ô viết mất con trỏ
              onMouseDown={(e) => e.preventDefault()}
              className="w-[min(var(--anchor-width),30rem)] min-w-64 rounded-sm border border-input bg-popover py-1.5 text-popover-foreground outline-none"
            >
              <ul id={`${id}-list`} role="listbox" aria-label="Nhắc tới" className="max-h-72 overflow-y-auto">
                {found.map((item, i) => (
                  <li
                    key={item.ref}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === at}
                    onPointerMove={() => setActive(i)}
                    onClick={() => insert(item)}
                    className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 px-3 py-1.5 ${i === at ? "bg-accent-soft shadow-[inset_3px_0_0_var(--primary)]" : ""}`}
                  >
                    <span className="min-w-0 truncate">{item.title}</span>
                    <span className="shrink-0 text-[0.9375rem] text-muted-foreground">{KIND_LABEL[item.kind]}</span>
                  </li>
                ))}
              </ul>
              {status && (
                <p role="status" className="px-3 py-1.5 text-muted-foreground">
                  {status}
                </p>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
