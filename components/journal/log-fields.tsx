"use client";

// Ba ô nhật ký dùng chung cho trang Nhật ký, Hôm nay và ngăn chi tiết: một ô chính, hai ô phụ chỉ hiện khi người dùng cần.

import { useId, useState } from "react";
import { PlusIcon } from "lucide-react";
import { MentionTextarea } from "@/components/links/mention-textarea";
import { Button } from "@/components/ui/button";
import type { LogText } from "@/lib/journal";
import { MAX_TEXT } from "@/lib/quick-capture";
import { LOG_LABEL } from "./log-labels";

/** Viết thẳng lên giấy: không khung, chỉ dòng kẻ dưới */
const PAPER = "rounded-none border-0 border-b-2 border-primary bg-transparent px-0 focus-visible:ring-0 focus-visible:shadow-[0_1px_0_var(--primary)]";

const EXTRA = ["dropped", "learned"] as const;
type Extra = (typeof EXTRA)[number];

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
  /** Viết thẳng lên giấy: câu hỏi là chữ mờ trong ô, ô chữ lớn chỉ có dòng kẻ dưới. Không thì câu hỏi là nhãn phía trên. */
  hideQuestion?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  /** Đã bắt đầu viết (đưa con trỏ vào ô, hoặc đã có chữ) thì mới bày hai nút mở ô phụ */
  const [touched, setTouched] = useState(false);
  /** Ô phụ đã mở thì giữ mở, kể cả khi người dùng xoá hết chữ trong ô */
  const [open, setOpen] = useState<readonly Extra[]>([]);
  /** Ô vừa mở bằng nút: đưa con trỏ vào đó */
  const [clicked, setClicked] = useState<Extra | null>(null);
  const missing = EXTRA.filter((k) => values[k] && !open.includes(k));
  if (missing.length) setOpen([...open, ...missing]);
  const closed = EXTRA.filter((k) => !open.includes(k));

  return (
    <div className="flex flex-col gap-3" onFocus={() => setTouched(true)}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-done`} className={hideQuestion ? "sr-only" : "font-semibold"}>
          {question}
        </label>
        <MentionTextarea
          id={`${id}-done`}
          name="done"
          autoFocus={autoFocus}
          value={values.done}
          onChange={(e) => onChange("done", e.target.value)}
          placeholder={hideQuestion ? question : undefined}
          maxLength={MAX_TEXT}
          className={
            hideQuestion
              ? `${PAPER} min-h-28 py-3 text-xl leading-normal md:min-h-33 md:text-[1.4375rem]`
              : "min-h-24"
          }
        />
      </div>
      {EXTRA.filter((k) => open.includes(k)).map((k) => (
        <div key={k} className={`flex flex-col ${hideQuestion ? "pt-2" : "gap-1.5"}`}>
          <label htmlFor={`${id}-${k}`} className="font-semibold">
            {LOG_LABEL[k]}
          </label>
          <MentionTextarea id={`${id}-${k}`} name={k} autoFocus={clicked === k} value={values[k]} onChange={(e) => onChange(k, e.target.value)} maxLength={MAX_TEXT} className={hideQuestion ? `${PAPER} min-h-12` : undefined} />
        </div>
      ))}
      {closed.length > 0 && (touched || !isBlank(values)) && (
        <div className="-ml-3 flex flex-wrap">
          {closed.map((k) => (
            <Button
              key={k}
              type="button"
              variant="ghost"
              className="px-3 text-primary"
              onClick={() => {
                setClicked(k);
                setOpen([...open, k]);
              }}
            >
              <PlusIcon aria-hidden="true" />
              {LOG_LABEL[k]}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
