"use client";

import { useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { MentionText } from "./mention-text";
import { MentionTextarea } from "./mention-textarea";

/**
 * Ô chữ dài: đang viết là ô nhập, không viết thì là chữ thường và `[[Tên]]` thành link; bấm vào chữ là viết tiếp.
 * `readable`: lúc này được đổi sang chữ thường hay không.
 */
export function MentionBox({ id, name, value, label, readable, readClass, onFocus, onBlur, autoFocus, ...props }: Omit<ComponentProps<typeof MentionTextarea>, "value"> & { id: string; value: string; /** Tên ô, cho nút "Sửa …" */ label: string; readable: boolean; /** Kiểu của khung chữ thường, khớp với `className` của ô nhập */ readClass: string }) {
  const [writing, setWriting] = useState(autoFocus ?? false);

  /** Vẽ ô nhập rồi đưa con trỏ vào ngay trong cú bấm: iPhone chỉ mở bàn phím khi làm vậy */
  function write() {
    flushSync(() => setWriting(true));
    const box = document.getElementById(id);
    if (!(box instanceof HTMLTextAreaElement)) return;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }

  if (writing || !readable)
    return (
      <MentionTextarea
        {...props}
        id={id}
        name={name}
        value={value}
        autoFocus={autoFocus}
        onFocus={(e) => {
          setWriting(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          onBlur?.(e);
          // Chỉ chuyển sang cửa sổ khác thì vẫn đang viết
          if (document.hasFocus()) setWriting(false);
        }}
      />
    );
  return (
    // Nút nằm dưới chữ và phủ hết ô: bấm đâu cũng là sửa, riêng link vẫn bấm được
    <div className={`relative ${readClass}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button id={id} type="button" aria-label={`Sửa ${label.toLowerCase()}`} onClick={write} className="absolute inset-0 cursor-text rounded-md" />
      <p className="pointer-events-none relative break-words whitespace-pre-wrap [&_a]:pointer-events-auto">
        <MentionText text={value} />
      </p>
    </div>
  );
}
