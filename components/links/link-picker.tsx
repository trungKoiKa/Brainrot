"use client";

import { useRef, useState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fold } from "@/lib/text";

export type PickOption = { id: string; title: string; hint?: string };

type PanelProps = {
  /** Vừa là chữ mờ trong ô, vừa là tên ô cho trình đọc màn hình */
  label: string;
  /** Khi chưa có gì để chọn */
  empty: string;
  options: PickOption[];
  onPick: (o: PickOption) => void;
  onCreate?: (title: string) => void;
  createLabel?: string;
  clearLabel?: string;
  onClear?: () => void;
};

const row = "flex min-h-12 w-full items-center gap-4 border-b border-line px-1 py-2 text-left transition-colors hover:bg-accent-soft hover:text-primary";

/** Ô tìm không dấu và danh sách để nối một mục có sẵn; có `onCreate` thì tạo được mục mới từ chữ vừa gõ. */
export function PickerPanel({ label, empty, options, onPick, onCreate, createLabel, clearLabel, onClear, onClose }: PanelProps & { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const text = query.trim();
  const q = fold(text);
  const exact = options.find((o) => fold(o.title) === q);
  const found = options.filter((o) => fold(o.title).includes(q)).slice(0, 6);
  const act = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <div>
      <Input
        autoFocus
        aria-label={label}
        placeholder={label}
        value={query}
        maxLength={2000}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "Enter" && text) {
            e.preventDefault();
            // Tạo mới được thì Enter chỉ chọn mục có sẵn khi trùng hẳn tên, để gõ tên mới không dính vào mục na ná
            const hit = onCreate ? exact : found[0];
            if (hit) act(() => onPick(hit))();
            else if (onCreate) act(() => onCreate(text))();
          }
        }}
      />
      <ul aria-label="Kết quả">
        {found.map((o) => (
          <li key={o.id}>
            <button type="button" className={row} onClick={act(() => onPick(o))}>
              <span className="min-w-0 flex-1 break-words">{o.title}</span>
              {o.hint && <span className="shrink-0 text-[0.9375rem] text-muted-foreground">{o.hint}</span>}
            </button>
          </li>
        ))}
        {onCreate && text && !exact && (
          <li>
            <button type="button" className={`${row} font-medium text-primary`} onClick={act(() => onCreate(text))}>
              <span className="min-w-0 break-words">
                {createLabel} “{text}”
              </span>
            </button>
          </li>
        )}
      </ul>
      {found.length === 0 && !(onCreate && text) && <p className="px-1 py-3 text-muted-foreground">{text ? `Không có mục nào khớp “${text}”.` : empty}</p>}
      <div className="mt-1 flex flex-wrap">
        {clearLabel && onClear && (
          <Button type="button" variant="ghost" className="px-1 pr-4 font-medium" onClick={act(onClear)}>
            {clearLabel}
          </Button>
        )}
        <Button type="button" variant="ghost" className="ml-auto px-4 font-medium text-muted-foreground" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </div>
  );
}

/** Dòng trống cuối danh sách, bấm vào thì mở ô tìm để nối mục có sẵn hoặc tạo mục mới. */
export function LinkPicker({ add, ...panel }: PanelProps & { /** Chữ trên dòng trống: "Thêm việc" */ add: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (open) {
    return (
      <PickerPanel
        {...panel}
        onClose={() => {
          setOpen(false);
          requestAnimationFrame(() => trigger.current?.focus());
        }}
      />
    );
  }
  return (
    <button ref={trigger} type="button" className="flex min-h-12.5 w-full items-center border-b border-line text-left text-muted-foreground transition-colors hover:text-primary" onClick={() => setOpen(true)}>
      <PlusIcon aria-hidden="true" strokeWidth={2.6} className="mr-4 size-6 shrink-0 text-primary" />
      {add}
    </button>
  );
}
