"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { retryToast } from "./undo-toast";

/**
 * Chữ của một dòng thêm (AddLine). Gõ Enter là ô trống ngay để gõ mục kế; các lần thêm xếp hàng, xong lần này mới tới lần sau
 * nên đúng thứ tự gõ. Lần nào lỗi thì chữ trở lại ô; ô đã có chữ khác hoặc đã rời trang thì câu báo giữ nó, kèm "Thử lại".
 * `write` trả câu lỗi, null khi đã thêm.
 */
export function useAddLine() {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLTextAreaElement>(null);
  const typing = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const now = useRef(text);
  const alive = useRef(false);
  useEffect(() => {
    now.current = text;
  }, [text]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Trang vẽ lại quanh dòng thêm (mục đầu tiên vừa hiện ra) thì ô là phần tử mới: đang gõ thì đưa con trỏ về cuối chữ
  const inputRef = useCallback((el: HTMLTextAreaElement | null) => {
    input.current = el;
    if (!el || !typing.current) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  /** `giveBack`: trả các lựa chọn đi kèm về chỗ cũ khi chữ trở lại ô; trả false nếu chỗ đó đã có thứ khác. */
  function add(write: (text: string) => Promise<string | null>, giveBack?: () => boolean) {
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
      if (alive.current && !now.current.trim() && (giveBack?.() ?? true)) {
        now.current = sent;
        setText(sent);
        setError(failed);
        return;
      }
      retryToast(`Chưa thêm được “${sent}”.`, failed, async () => {
        const again = await write(sent);
        return again === null ? { ok: true } : { ok: false, error: again };
      });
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
      onFocusChange: (on: boolean) => {
        typing.current = on;
      },
      pending,
      error,
      inputRef,
    },
  };
}
