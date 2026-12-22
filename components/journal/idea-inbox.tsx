"use client";

// Ý tưởng (SPEC.md mục 13.3): ghi nhanh rồi để đó, tới khi thành việc, thành ghi chú, hoặc bị xoá.

import { useOptimistic, useRef, useState, useTransition } from "react";
import { EllipsisIcon } from "lucide-react";
import { addIdeaAction } from "@/app/actions/capture";
import { convertIdeaAction, deleteIdeaAction, restoreIdeaAction, undoConvertIdeaAction } from "@/app/actions/ideas";
import { AddLine } from "@/components/add-line";
import { ErrorNotice } from "@/components/error-notice";
import { MentionText } from "@/components/links/mention-text";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { undoToast } from "@/components/undo-toast";
import { toVNDate } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import { closeItem, ITEM_PARAM, openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { MAX_TEXT } from "@/lib/quick-capture";
import { reach } from "@/lib/reach";
import type { Idea } from "@/lib/types";
import { shortDay } from "./short-day";

export function IdeaInbox({ ideas: initial, today }: { ideas: Idea[]; today: string }) {
  const [ideas, remove] = useOptimistic(initial, (list, id: string) => list.filter((i) => i.id !== id));
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const [draft, setDraft] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, startAdd] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const add = () =>
    startAdd(async () => {
      setAddError(null);
      const form = new FormData();
      const text = draft.trim();
      form.set("idea", text);
      const res = await reach(() => addIdeaAction({}, form));
      if (!res.ok) return setAddError(res.message ?? "Chưa thêm được.");
      setDraft((now) => (now.trim() === text ? "" : now));
      input.current?.focus();
    });

  const undo = (call: () => Promise<{ ok: true } | { ok: false; error: string }>) => () =>
    start(async () => {
      const res = await reach(call);
      if (!res.ok) setError(res.error);
    });

  const convert = (idea: Idea, to: "task" | "note") => {
    setError(null);
    start(async () => {
      remove(idea.id);
      const res = await reach(() => convertIdeaAction(idea.id, to));
      if (!res.ok) return setError(res.error);
      const ref = itemRef(to, res.id);
      const undoConvert = undo(() => undoConvertIdeaAction(to, res.id, res.idea));
      undoToast(to === "task" ? "Ý tưởng đã thành việc." : "Ý tưởng đã thành ghi chú.", () => {
        if (new URLSearchParams(window.location.search).get(ITEM_PARAM) === ref) closeItem(); // mục sắp mất → đóng ngăn của nó
        undoConvert();
      });
      openItem(ref);
    });
  };

  const discard = (idea: Idea) => {
    setError(null);
    start(async () => {
      remove(idea.id);
      const res = await reach(() => deleteIdeaAction(idea.id));
      if (!res.ok) return setError(res.error);
      undoToast("Đã xoá ý tưởng.", undo(() => restoreIdeaAction(res.idea)));
      focusUndo();
    });
  };

  return (
    <>
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      <AddLine label="Thêm ý tưởng" value={draft} onChange={setDraft} onSubmit={add} pending={adding} error={addError} maxLength={MAX_TEXT} inputRef={input} />
      {ideas.length === 0 ? (
        <p className="pt-5 text-pretty text-muted-foreground">Chợt nghĩ ra gì thì ghi vào đây, lúc nào làm thì bấm “Thành việc”.</p>
      ) : (
        <ul>
          {ideas.map((idea) => (
            // Điện thoại: chữ một hàng riêng, ngày và nút ở dưới. Máy tính: ngày ở lề trái.
            <li key={idea.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8.5 border-b border-line pt-3 pb-1 md:min-h-16 md:grid-cols-[9.375rem_minmax(0,1fr)_auto] md:py-2">
              <p className="col-span-2 break-words whitespace-pre-line md:order-1 md:col-span-1">
                <MentionText text={idea.text} />
              </p>
              <p className="text-[0.9375rem] text-muted-foreground tabular-nums md:text-base">{shortDay(toVNDate(idea.createdTime), today)}</p>
              <div className="flex items-center max-md:-mr-3 md:order-2">
                <Button variant="ghost" className="px-3 text-primary" aria-label={`Thành việc: ${idea.text}`} onClick={() => convert(idea, "task")}>
                  Thành việc
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Tuỳ chọn khác: ${idea.text}`} />}>
                    <EllipsisIcon aria-hidden="true" className="size-5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => convert(idea, "note")}>Thành ghi chú</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => discard(idea)}>
                      Xoá
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
