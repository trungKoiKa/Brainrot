"use client";

// Hộp ý tưởng (SPEC.md mục 13.3): ý tưởng ghi nhanh nằm chờ ở đây tới khi thành việc, thành ghi chú, hoặc bị xoá.

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { Trash2Icon } from "lucide-react";
import { addIdeaAction, type CaptureState } from "@/app/actions/capture";
import { convertIdeaAction, deleteIdeaAction, restoreIdeaAction, undoConvertIdeaAction } from "@/app/actions/ideas";
import { Card } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { MentionText } from "@/components/links/mention-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { formatDay, toVNDate } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import { closeItem, ITEM_PARAM, openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import type { Idea } from "@/lib/types";

const FIRST = 5;

export function IdeaInbox({ ideas: initial }: { ideas: Idea[] }) {
  const [ideas, remove] = useOptimistic(initial, (list, id: string) => list.filter((i) => i.id !== id));
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [, start] = useTransition();
  const [draft, setDraft] = useState("");
  const [state, add, adding] = useActionState(async (prev: CaptureState, form: FormData) => {
    const next = await addIdeaAction(prev, form);
    if (next.ok) setDraft("");
    return next;
  }, {});

  const undo = (call: () => Promise<{ ok: true } | { ok: false; error: string }>) => () =>
    start(async () => {
      const res = await call();
      if (!res.ok) setError(res.error);
    });

  const convert = (idea: Idea, to: "task" | "note") => {
    setError(null);
    start(async () => {
      remove(idea.id);
      const res = await convertIdeaAction(idea.id, to);
      if (!res.ok) return setError(res.error);
      const ref = itemRef(to, res.id);
      const undoConvert = undo(() => undoConvertIdeaAction(to, res.id, res.idea));
      undoToast(to === "task" ? "Ý tưởng đã thành việc" : "Ý tưởng đã thành ghi chú", () => {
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
      const res = await deleteIdeaAction(idea.id);
      if (!res.ok) return setError(res.error);
      undoToast("Đã xoá ý tưởng", undo(() => restoreIdeaAction(res.idea)));
      focusUndo();
    });
  };

  const shown = all ? ideas : ideas.slice(0, FIRST);
  return (
    <div id="y-tuong" className="scroll-mt-20">
      <Card title="Hộp ý tưởng" action={ideas.length > 0 && <span className="text-sm text-muted-foreground tabular-nums">{ideas.length} đang chờ</span>}>
        {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
        <form action={add} className="flex max-w-xl gap-2">
          <Input name="idea" aria-label="Ý tưởng mới" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ghi nhanh một ý tưởng…" maxLength={2000} autoComplete="off" className="max-md:h-10" />
          <Button type="submit" variant="outline" disabled={adding || !draft.trim()} className="max-md:h-10">
            {adding ? "Đang lưu…" : "Lưu"}
          </Button>
        </form>
        {state.message && !state.ok && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {state.message}
          </p>
        )}
        {ideas.length === 0 ? (
          <p className="mt-3 text-sm text-pretty text-muted-foreground">Chưa có ý tưởng nào đang chờ. Ghi ở đây hoặc ở Today, lúc rảnh quay lại chuyển thành việc hay ghi chú.</p>
        ) : (
          <ul className="mt-2">
            {shown.map((idea) => (
              <li key={idea.id} className="row-sep flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <p className="min-w-0 flex-1 basis-64 text-[0.9375rem] break-words whitespace-pre-line">
                  <MentionText text={idea.text} />{" "}
                  <span className="text-xs whitespace-nowrap text-ink-3">{formatDay(toVNDate(idea.createdTime), true)}</span>
                </p>
                <div className="flex shrink-0 items-center gap-1 max-md:-ml-2.5">
                  <Button variant="ghost" size="sm" className="max-md:h-10" aria-label={`Thành việc: ${idea.text}`} onClick={() => convert(idea, "task")}>
                    Thành việc
                  </Button>
                  <Button variant="ghost" size="sm" className="max-md:h-10" aria-label={`Thành ghi chú: ${idea.text}`} onClick={() => convert(idea, "note")}>
                    Thành ghi chú
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground max-md:size-10" aria-label={`Xoá ý tưởng: ${idea.text}`} onClick={() => discard(idea)}>
                    <Trash2Icon />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {ideas.length > FIRST && (
          <Button variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground max-md:h-10" onClick={() => setAll(!all)}>
            {all ? "Thu gọn" : `Xem cả ${ideas.length} ý tưởng`}
          </Button>
        )}
      </Card>
    </div>
  );
}
