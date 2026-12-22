"use client";

import { useEffect, useRef, useState, useTransition } from "react";

/**
 * Chữ của một dòng thêm (AddLine). Gõ Enter là ô trống ngay để gõ mục kế; các lần thêm xếp hàng, xong lần này mới tới lần sau
 * nên đúng thứ tự gõ. Lần nào lỗi thì chữ trở lại ô, hoặc nằm trong câu báo lỗi nếu ô đã có chữ khác.
 * `write` trả câu lỗi, null khi đã thêm.
 */
export function useAddLine() {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const now = useRef(text);
  useEffect(() => {
    now.current = text;
  }, [text]);

  function add(write: (text: string) => Promise<string | null>) {
    const sent = text.trim();
    if (!sent) return;
    // Nút "Thêm" biến mất cùng chữ: giữ con trỏ ở ô
    input.current?.focus();
    setError(null);
    setText("");
    const job = queue.current.then(() => write(sent));
    queue.current = job.catch(() => {});
    start(async () => {
      const failed = await job;
      if (failed === null) return;
      if (now.current.trim()) return setError(`Chưa thêm được “${sent}”. ${failed}`);
      setText(sent);
      setError(failed);
    });
  }

  return {
    text,
    pending,
    add,
    /** Các prop chung của AddLine */
    line: {
      value: text,
      onChange: (v: string) => {
        setText(v);
        setError(null);
      },
      pending,
      error,
      inputRef: input,
    },
  };
}
