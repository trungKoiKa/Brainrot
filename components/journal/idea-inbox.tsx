"use client";

// Ý tưởng (SPEC.md mục 13.3): ghi nhanh rồi để đó, tới khi thành việc, thành ghi chú, hoặc bị xoá.

import { useActionState, useOptimistic, useRef, useState, useTransition } from "react";
import { CircleCheckIcon, FileTextIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { addIdeaAction, type CaptureState } from "@/app/actions/capture";
import { convertIdeaAction, deleteIdeaAction, restoreIdeaAction, undoConvertIdeaAction } from "@/app/actions/ideas";
import { Card, Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { MentionText } from "@/components/links/mention-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { formatDay, toVNDate } from "@/lib/date";
import { focusUndo } from "@/lib/focus";
import { closeItem, ITEM_PARAM, openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { MAX_TEXT } from "@/lib/quick-capture";
import type { Idea } from "@/lib/types";

export function IdeaInbox({ ideas: initial }: { ideas: Idea[] }) {
  const [ideas, remove] = useOptimistic(initial, (list, id: string) => list.filter((i) => i.id !== id));
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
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
      const res = await deleteIdeaAction(idea.id);
      if (!res.ok) return setError(res.error);
      undoToast("Đã xoá ý tưởng.", undo(() => restoreIdeaAction(res.idea)));
      focusUndo();
    });
  };

  return (
    <Card title="Vừa nghĩ ra điều gì?">
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      <form
        action={add}
        onSubmit={(e) => {
          if (draft.trim()) return;
          e.preventDefault();
          input.current?.focus();
        }}
        className="flex gap-2"
      >
        <Input ref={input} name="idea" aria-label="Ý tưởng mới" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ví dụ: rủ cả nhà đi biển mùa hè" maxLength={MAX_TEXT} autoComplete="off" className="flex-1" />
        <Button type="submit" disabled={adding}>
          <PlusIcon aria-hidden="true" />
          Thêm
        </Button>
      </form>
      {state.message && !state.ok && (
        <p role="alert" className="mt-2 text-[0.9375rem] text-danger">
          {state.message}
        </p>
      )}
      <div className="mt-4">
        {ideas.length === 0 ? (
          <Empty>Ý tưởng chợt đến thì ghi vào đây cho khỏi quên. Khi rảnh, bạn biến nó thành việc hoặc ghi chú.</Empty>
        ) : (
          <ul className="-mx-2">
            {ideas.map((idea) => (
              <li key={idea.id} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 hover:bg-surface-muted">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="text-base break-words whitespace-pre-line">
                    <MentionText text={idea.text} />
                  </p>
                  <p className="text-[0.8125rem] text-muted-foreground tabular-nums">Ghi ngày {formatDay(toVNDate(idea.createdTime), true)}</p>
                </div>
                <div className="flex flex-wrap items-center max-md:-ml-2.5">
                  <Button variant="ghost" className="px-2.5 text-primary" aria-label={`Thành việc: ${idea.text}`} onClick={() => convert(idea, "task")}>
                    <CircleCheckIcon aria-hidden="true" />
                    Thành việc
                  </Button>
                  <Button variant="ghost" className="px-2.5 text-primary" aria-label={`Thành ghi chú: ${idea.text}`} onClick={() => convert(idea, "note")}>
                    <FileTextIcon aria-hidden="true" />
                    Thành ghi chú
                  </Button>
                  <Button variant="ghost" size="icon" className="size-10 text-muted-foreground max-md:size-11" aria-label={`Xoá ý tưởng: ${idea.text}`} onClick={() => discard(idea)}>
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
