"use client";

// Ba ô nhật ký dùng chung cho trang Nhật ký, Hôm nay và ngăn chi tiết: một ô chính, hai ô phụ chỉ hiện khi người dùng cần.

import { useId, useState } from "react";
import { PlusIcon } from "lucide-react";
import { MentionBox } from "@/components/links/mention-box";
import { Button } from "@/components/ui/button";
import type { LogText } from "@/lib/journal";
import { MAX_LOG } from "@/lib/quick-capture";
import { LOG_LABEL } from "./log-labels";

/** Viết thẳng lên giấy: không khung, chỉ dòng kẻ dưới */
const PAPER = "rounded-none border-0 border-b-2 border-primary bg-transparent px-0 focus-visible:ring-0 focus-visible:shadow-[0_1px_0_var(--primary)]";

const EXTRA = ["dropped", "learned"] as const;
type Extra = (typeof EXTRA)[number];

export const isBlank = (v: LogText) => !v.done.trim() && !v.dropped.trim() && !v.learned.trim();

export function LogFields({
  values,
  onChange,
  onBlur,
  question,
  settled = false,
  autoFocus = false,
}: {
  values: LogText;
  onChange: (key: keyof LogText, value: string) => void;
  /** Rời một ô: lưu luôn */
  onBlur: () => void;
  /** "Hôm nay thế nào?": chữ mờ trong ô, cũng là tên ô cho trình đọc màn hình */
  question: string;
  /** Không viết nữa thì `[[Tên]]` hiện thành link */
  settled?: boolean;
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
      <div>
        <label htmlFor={`${id}-done`} className="sr-only">
          {question}
        </label>
        <MentionBox
          data-autosave
          onBlur={onBlur}
          label={question}
          readable={settled && values.done.includes("[[")}
          readClass="min-h-28 border-b-2 border-primary py-3 text-xl leading-normal md:text-[1.4375rem]"
          id={`${id}-done`}
          name="done"
          autoFocus={autoFocus}
          value={values.done}
          onChange={(e) => onChange("done", e.target.value)}
          placeholder={question}
          maxLength={MAX_LOG}
          className={`${PAPER} min-h-28 py-3 text-xl leading-normal md:text-[1.4375rem]`}
        />
      </div>
      {EXTRA.filter((k) => open.includes(k)).map((k) => (
        <div key={k} className={"flex flex-col pt-2"}>
          <label htmlFor={`${id}-${k}`} className="font-semibold">
            {LOG_LABEL[k]}
          </label>
          <MentionBox data-autosave onBlur={onBlur} label={LOG_LABEL[k]} readable={settled && values[k].includes("[[")} readClass="min-h-12 border-b-2 border-primary py-2 text-[1.0625rem] leading-relaxed" id={`${id}-${k}`} name={k} autoFocus={clicked === k} value={values[k]} onChange={(e) => onChange(k, e.target.value)} maxLength={MAX_LOG} className={`${PAPER} min-h-12`} />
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
