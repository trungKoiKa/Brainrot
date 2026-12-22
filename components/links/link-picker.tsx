"use client";

import { useRef, useState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fold } from "@/lib/text";

type Option = { id: string; title: string };

/** Nút mở ô tìm không dấu để nối một mục có sẵn; có `onCreate` thì tạo được mục mới từ chữ vừa gõ. */
export function LinkPicker({
  label,
  placeholder,
  empty,
  options,
  disabled,
  onPick,
  onCreate,
  createLabel,
}: {
  label: string;
  placeholder: string;
  empty: string;
  options: Option[];
  disabled: boolean;
  onPick: (o: Option) => void;
  onCreate?: (title: string) => void;
  createLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const q = fold(query);
  const found = options.filter((o) => fold(o.title).includes(q)).slice(0, 6);
  const close = () => {
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => trigger.current?.focus());
  };

  if (!open) {
    return (
      <Button ref={trigger} variant="ghost" className="-ml-3 self-start px-3 text-primary" disabled={disabled} onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden="true" />
        {label}
      </Button>
    );
  }
  const row = "flex min-h-10 w-full items-center rounded-md px-2 py-1.5 text-left hover:bg-surface-muted disabled:opacity-50 max-md:min-h-11";
  return (
    <div className="space-y-1">
      <Input
        autoFocus
        aria-label={label}
        placeholder={placeholder}
        value={query}
        maxLength={2000}
        autoComplete="off"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault();
            close();
          } else if (e.key === "Enter" && query.trim() && !disabled) {
            e.preventDefault();
            // Tạo mới được thì Enter chỉ chọn mục có sẵn khi trùng hẳn tên, để gõ việc mới không dính vào việc na ná
            const hit = onCreate ? found.find((o) => fold(o.title) === fold(query.trim())) : found[0];
            if (hit) onPick(hit);
            else onCreate?.(query.trim());
            close();
          }
        }}
      />
      <ul aria-label="Kết quả">
        {found.map((o) => (
          <li key={o.id}>
            <button type="button" disabled={disabled} className={row} onClick={() => (onPick(o), close())}>
              <span className="min-w-0 break-words">{o.title}</span>
            </button>
          </li>
        ))}
        {onCreate && query.trim() && (
          <li>
            <button type="button" disabled={disabled} className={`${row} gap-1.5`} onClick={() => (onCreate(query.trim()), close())}>
              <PlusIcon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
              <span className="min-w-0 break-words">
                {createLabel} “{query.trim()}”
              </span>
            </button>
          </li>
        )}
      </ul>
      {found.length === 0 && !(onCreate && query.trim()) && <p className="px-2 text-muted-foreground">{query.trim() ? `Không có mục nào khớp “${query.trim()}”.` : empty}</p>}
      <Button type="button" variant="ghost" className="-ml-1 px-3" onClick={close}>
        Huỷ
      </Button>
    </div>
  );
}
