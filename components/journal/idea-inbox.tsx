"use client";

// Ý tưởng cũ (SPEC.md mục 5.6). Từ v8 ý tưởng mới ghi thẳng vào Ghi chú; những gì đã ghi trước đó còn nguyên ở đây, tới khi thành việc,
// thành ghi chú, hoặc bị xoá.

import { useOptimistic, useRef, useState, useTransition } from "react";
import { ChevronRightIcon, EllipsisIcon } from "lucide-react";
import { convertIdeaAction, deleteIdeaAction, restoreIdeaAction, undoConvertIdeaAction } from "@/app/actions/ideas";
import { ErrorNotice } from "@/components/error-notice";
import { MentionText } from "@/components/links/mention-text";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { undoToast } from "@/components/undo-toast";
import { toVNDate } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import { closeItem, openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { reach } from "@/lib/reach";
import type { Idea } from "@/lib/types";
import { shortDay } from "./short-day";

export function OldIdeas({ ideas: initial, today }: { ideas: Idea[]; today: string }) {
  const [ideas, remove] = useOptimistic(initial, (list, id: string) => list.filter((i) => i.id !== id));
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  /** Ý tưởng đang chuyển, chờ server */
  const leaving = useRef(new Set<string>());

  const undo = (call: () => Promise<{ ok: true } | { ok: false; error: string }>) => () =>
    start(async () => {
      const res = await reach(call);
      if (!res.ok) setError(res.error);
    });

  const convert = (idea: Idea, to: "task" | "note") => {
    if (leaving.current.has(idea.id)) return; // bấm đúp
    leaving.current.add(idea.id);
    setError(null);
    start(async () => {
      remove(idea.id);
      const res = await reach(() => convertIdeaAction(idea.id, to));
      leaving.current.delete(idea.id);
      if (!res.ok) return setError(res.error);
      const ref = itemRef(to, res.id);
      const undoConvert = undo(() => undoConvertIdeaAction(to, res.id, res.idea));
      undoToast(to === "task" ? "Ý tưởng đã thành việc." : "Ý tưởng đã thành ghi chú.", () => {
        closeItem(ref); // mục sắp mất → đóng ngăn của nó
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
      {ideas.length > 0 && (
        <Collapsible className="mt-9">
          <CollapsibleTrigger className="group/ideas flex min-h-11 items-center gap-2 rounded-sm font-semibold hover:text-primary">
            <ChevronRightIcon aria-hidden="true" strokeWidth={2.6} className="size-5 transition-transform group-data-[panel-open]/ideas:rotate-90" />
            {ideas.length} ý tưởng ghi trước đây
          </CollapsibleTrigger>
          <CollapsibleContent>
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
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  );
}
