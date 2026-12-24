"use client";

import type { FormEvent, ReactNode, Ref } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Dòng thêm mới, đứng như một dòng trống của danh sách: dấu cộng, chỗ gõ (câu dài thì tự cao lên), một dòng kẻ. Gõ Enter là thêm; nút và các lựa chọn
 * (`children`) chỉ hiện khi đã có chữ. Không bao giờ có chữ mẫu "Ví dụ: …".
 */
export function AddLine({
  label,
  name = label,
  value,
  onChange,
  onSubmit,
  pending = false,
  error,
  maxLength,
  inputRef,
  onFocusChange,
  id,
  button = "Thêm",
  onEnter,
  children,
}: {
  /** Vừa là chữ mờ trong dòng, vừa là tên ô cho trình đọc màn hình: "Thêm việc" */
  label: string;
  /** Tên đầy đủ khi một trang có nhiều dòng thêm: "Thêm việc cho Nộp đồ án" */
  name?: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  /** Lần thêm trước còn đang lưu; vẫn gõ và thêm tiếp được (useAddLine xếp hàng) */
  pending?: boolean;
  error?: string | null;
  maxLength?: number;
  inputRef?: Ref<HTMLTextAreaElement>;
  onFocusChange?: (on: boolean) => void;
  id?: string;
  button?: string;
  /** Enter ở ô tên làm việc này thay vì thêm luôn (ghi chú: xuống ô nội dung) */
  onEnter?: () => void;
  children?: ReactNode;
}) {
  const has = value.trim() !== "";
  const enter = onEnter ?? onSubmit;
  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (has) onSubmit();
      }}
      className="border-b border-line focus-within:border-primary focus-within:shadow-[0_1px_0_var(--primary)]"
    >
      <label className="flex min-h-13.5 cursor-text items-center">
        <PlusIcon aria-hidden="true" strokeWidth={2.6} className="mr-5 size-6 shrink-0 text-primary" />
        <textarea
          ref={inputRef}
          id={id}
          rows={1}
          aria-label={name}
          placeholder={pending ? "Đang thêm…" : label}
          value={value}
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint={onEnter ? "next" : "done"}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (has) enter();
          }}
          onChange={(e) => {
            const text = e.target.value;
            onChange(text.replace(/\s*\n\s*/g, " "));
            // Bàn phím điện thoại có loại không báo phím Enter mà chèn luôn dấu xuống dòng
            if ((e.nativeEvent as InputEvent).inputType === "insertLineBreak" && has) enter();
          }}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => onFocusChange?.(false)}
          className="field-sizing-content max-h-28 min-w-0 flex-1 resize-none bg-transparent py-3 leading-snug outline-none placeholder:text-muted-foreground placeholder:opacity-100"
        />
        {has && (
          <Button type="submit" className="ml-3">
            {button}
          </Button>
        )}
      </label>
      {has && children && <div className="flex flex-wrap items-center pb-2.5 md:pl-8">{children}</div>}
      {error && (
        <p role="alert" className="pb-3 text-danger md:pl-11">
          {error}
        </p>
      )}
    </form>
  );
}
