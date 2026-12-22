"use client";

// Ba ô nhật ký dùng chung cho trang Nhật ký và ngăn chi tiết: một ô chính, hai ô phụ bấm "Viết thêm" mới hiện.

import { useId, useState } from "react";
import { PlusIcon } from "lucide-react";
import { MentionTextarea } from "@/components/links/mention-textarea";
import { Button } from "@/components/ui/button";
import type { LogText } from "@/lib/journal";
import { MAX_TEXT } from "@/lib/quick-capture";

/** Nhãn khi đọc lại: ô chính là chữ nhật ký nên không cần nhãn. */
export const LOG_LABEL = { done: null, dropped: "Còn dở", learned: "Học được" } as const;

const EXTRA = [
  { key: "dropped", label: "Còn gì dở dang?", placeholder: "Việc định làm mà chưa xong…" },
  { key: "learned", label: "Học được gì?", placeholder: "Một điều mới hiểu ra…" },
] as const;

export const isBlank = (v: LogText) => !v.done.trim() && !v.dropped.trim() && !v.learned.trim();

export function LogFields({
  values,
  onChange,
  question,
  hideQuestion = false,
  autoFocus = false,
}: {
  values: LogText;
  onChange: (key: keyof LogText, value: string) => void;
  /** "Hôm nay thế nào?" */
  question: string;
  /** Câu hỏi đã là tiêu đề khối: nhãn chỉ còn cho trình đọc màn hình */
  hideQuestion?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  /** "click": người dùng vừa bấm "Viết thêm" → đưa con trỏ vào ô mới hiện */
  const [open, setOpen] = useState<"auto" | "click" | null>(null);
  // Đã mở thì giữ mở, kể cả khi người dùng xoá hết chữ trong ô
  if (!open && (values.dropped || values.learned)) setOpen("auto");

  return (
    <>
      <div className="space-y-1.5">
        <label htmlFor={`${id}-done`} className={hideQuestion ? "sr-only" : "block font-medium"}>
          {question}
        </label>
        <MentionTextarea
          id={`${id}-done`}
          name="done"
          autoFocus={autoFocus}
          value={values.done}
          onChange={(e) => onChange("done", e.target.value)}
          placeholder="Ví dụ: tan làm sớm, nấu được bữa tối ngon…"
          maxLength={MAX_TEXT}
          className="min-h-24"
        />
      </div>
      {open ? (
        EXTRA.map((f, i) => (
          <div key={f.key} className="space-y-1.5">
            <label htmlFor={`${id}-${f.key}`} className="block font-medium">
              {f.label}
            </label>
            <MentionTextarea
              id={`${id}-${f.key}`}
              name={f.key}
              autoFocus={i === 0 && open === "click"}
              value={values[f.key]}
              onChange={(e) => onChange(f.key, e.target.value)}
              placeholder={f.placeholder}
              maxLength={MAX_TEXT}
            />
          </div>
        ))
      ) : (
        <Button
          type="button"
          variant="ghost"
          className="-ml-3 self-start px-3 text-primary"
          onClick={() => setOpen("click")}
        >
          <PlusIcon aria-hidden="true" />
          Viết thêm
        </Button>
      )}
    </>
  );
}
