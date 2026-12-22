"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { MAX_TEXT } from "@/lib/quick-capture";
import type { useDraft } from "./item-fields";
import { MentionBox } from "./mention-box";

/** Ngừng gõ chừng này thì lưu */
export const TEXT_IDLE_MS = 1500;

/** Ô chữ dài tự lưu trong ngăn chi tiết. Không gõ thì là chữ thường, `[[Tên]]` thành link; bấm vào chữ là gõ tiếp. */
export function LongText({ label, field, problem, className }: { label: string; field: ReturnType<typeof useDraft>; /** Câu mở đầu khi lưu lỗi */ problem: string; /** Chiều cao tối thiểu */ className: string }) {
  const id = useId();

  return (
    <div className="pt-5">
      <label htmlFor={id} className="mb-2 block text-muted-foreground">
        {label}
      </label>
      <MentionBox
        data-autosave
        id={id}
        label={label}
        maxLength={MAX_TEXT}
        value={field.draft}
        readable={field.draft.trim() !== ""}
        onChange={(e) => {
          field.dismiss();
          field.setDraft(e.target.value);
        }}
        onBlur={() => void field.commit()}
        className={className}
        readClass={`rounded-lg border-2 border-input bg-surface px-3 py-2 text-[1.0625rem] leading-relaxed ${className}`}
      />
      {field.problem && (
        <p role="alert" className="mt-1 flex flex-wrap items-center gap-x-3 text-danger">
          {problem} {field.problem}
          <Button variant="ghost" className="px-3 text-primary" onClick={() => void field.commit()}>
            Thử lại
          </Button>
        </p>
      )}
    </div>
  );
}
