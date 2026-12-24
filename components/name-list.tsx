"use client";

// Danh sách tên của riêng mình, nằm thu gọn ở cuối đúng màn dùng nó: Dự án ở Việc, Lĩnh vực ở Ghi chú.

import { useRef, useState, useTransition } from "react";
import { ChevronRightIcon } from "lucide-react";
import { createFieldAction, deleteFieldAction, renameFieldAction } from "@/app/actions/knowledge";
import { createProjectAction, deleteProjectAction, renameProjectAction } from "@/app/actions/account";
import { AddLine } from "@/components/add-line";
import { Status } from "@/components/form-bits";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { focusSoon } from "@/lib/focus";
import { reach } from "@/lib/reach";

type ListState = { ok?: boolean; message?: string };
type ListItem = { id: string; name: string; count: number };

/**
 * Danh sách tên của riêng mình: dòng thêm ở đầu, bấm tên để đổi hoặc xoá. Còn mục gắn vào thì server không cho xoá và trả câu giải thích.
 * Dùng cho Dự án (SPEC.md mục 5.5) và Lĩnh vực (mục 5.6).
 */
function NameListManager({
  title,
  items,
  noun,
  countNoun,
  createAction,
  renameAction,
  deleteAction,
}: {
  title: string;
  items: ListItem[];
  /** "dự án" / "lĩnh vực" */
  noun: string;
  /** "việc" / "ghi chú" */
  countNoun: string;
  createAction: (prev: ListState, form: FormData) => Promise<ListState>;
  renameAction: (id: string, name: string) => Promise<ListState>;
  deleteAction: (id: string) => Promise<ListState>;
}) {
  const { line, add } = useAddLine();
  const [note, setNote] = useState<ListState>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  const run = (fn: () => Promise<ListState>) =>
    startTransition(async () => {
      setNote(await reach(fn));
    });

  const create = (name: string) => {
    const form = new FormData();
    form.set("name", name);
    return createAction({}, form);
  };

  /** Đóng ô sửa thì đưa con trỏ về đúng tên vừa sửa */
  const close = (id: string) => {
    setEditing(null);
    focusSoon(`[data-name-id="${id}"]`);
  };

  return (
    <Collapsible className="mt-9">
      <CollapsibleTrigger className="group/list flex min-h-11 items-center gap-2 rounded-sm font-semibold hover:text-primary">
        <ChevronRightIcon aria-hidden="true" strokeWidth={2.6} className="size-5 transition-transform group-data-[panel-open]/list:rotate-90" />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent className="max-w-xl">
          <div ref={box}>
            <AddLine
              label={`Thêm ${noun}`}
              {...line}
              maxLength={40}
              onSubmit={() =>
                add(async (name) => {
                  const res = await reach(() => create(name));
                  setNote(res.ok ? res : {});
                  return res.ok ? null : (res.message ?? "Chưa thêm được.");
                })
              }
            />
            <ul>
              {items.map((p) => (
                <li key={p.id} className="border-b border-line">
                  {editing === p.id ? (
                    <form
                      className="flex flex-wrap items-center gap-2 py-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        run(async () => {
                          const res = await renameAction(p.id, draft);
                          if (res.ok) close(p.id);
                          return res;
                        });
                      }}
                    >
                      <Input autoFocus aria-label={`Tên ${noun}`} value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && close(p.id)} className="max-md:basis-full md:min-w-40 md:flex-1" />
                      <Button type="submit" disabled={busy}>
                        Lưu
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => close(p.id)}>
                        Huỷ
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={busy}
                        aria-label={`Xoá ${noun} ${p.name}`}
                        onClick={() =>
                          run(async () => {
                            const res = await deleteAction(p.id);
                            if (res.ok) {
                              setEditing(null);
                              box.current?.querySelector("textarea")?.focus();
                              undoToast(`Đã xoá ${noun} “${p.name}”`, () => run(() => create(p.name)));
                              return {};
                            }
                            return res;
                          })
                        }
                        className="text-danger hover:bg-danger-soft hover:text-danger"
                      >
                        Xoá
                      </Button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      data-name-id={p.id}
                      aria-label={`Sửa ${noun} ${p.name}`}
                      onClick={() => {
                        setEditing(p.id);
                        setDraft(p.name);
                        setNote({});
                      }}
                      className="flex min-h-12.5 w-full items-center gap-4 py-2 text-left hover:text-primary"
                    >
                      <span className="min-w-0 flex-1 break-words">{p.name}</span>
                      {p.count > 0 && <span className="text-[0.9375rem] whitespace-nowrap text-muted-foreground tabular-nums">{`${p.count} ${countNoun}`}</span>}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <Status state={note} />
          </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Dự án của riêng mình: xoá chỉ khi không còn việc. */
export function ProjectManager({ projects }: { projects: { id: string; name: string; tasks: number }[] }) {
  return (
    <NameListManager
      title="Dự án"
      items={projects.map((p) => ({ id: p.id, name: p.name, count: p.tasks }))}
      noun="dự án"
      countNoun="việc"
      createAction={createProjectAction}
      renameAction={renameProjectAction}
      deleteAction={deleteProjectAction}
    />
  );
}

/** Lĩnh vực của ghi chú (SPEC.md mục 5.6): xoá chỉ khi không còn ghi chú. */
export function FieldManager({ fields }: { fields: { id: string; name: string; notes: number }[] }) {
  return (
    <NameListManager
      title="Lĩnh vực"
      items={fields.map((f) => ({ id: f.id, name: f.name, count: f.notes }))}
      noun="lĩnh vực"
      countNoun="ghi chú"
      createAction={createFieldAction}
      renameAction={renameFieldAction}
      deleteAction={deleteFieldAction}
    />
  );
}
