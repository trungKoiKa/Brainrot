"use client";

import { useOptimistic, useState, useTransition } from "react";
import { PencilIcon, Trash2Icon } from "lucide-react";
import { deleteNoteAction, restoreNoteAction } from "@/app/actions/knowledge";
import { Card, Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { TextTabs } from "@/components/text-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { formatDay } from "@/lib/date";
import { focusSoon, focusUndo } from "@/lib/focus";
import { NO_FIELD, filterNotes, noteDay, sortNotes, type KnowledgeLevel } from "@/lib/knowledge";
import { itemRef } from "@/lib/links/types";
import type { Knowledge } from "@/lib/types";
import { EditNoteForm, NewNoteForm } from "./note-forms";

type Change = { type: "delete"; id: string } | { type: "restore"; note: Knowledge };

/** Ít ghi chú thì nhìn là thấy, chưa cần ô tìm */
const SEARCH_FROM = 6;

/** Thẻ Ghi chú (SPEC.md mục 5.6): thêm ở trên cùng, tìm không dấu, lọc theo lĩnh vực, sửa tại chỗ, xoá có Hoàn tác. */
export function KnowledgeBoard({
  notes: initial,
  fields,
  initialField = null,
}: {
  notes: Knowledge[];
  /** Lĩnh vực của người dùng, theo thứ tự ở Cài đặt */
  fields: string[];
  initialField?: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [notes, apply] = useOptimistic(initial, (state, change: Change) =>
    change.type === "delete" ? state.filter((n) => n.id !== change.id) : [...state, change.note],
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [field, setFieldState] = useState<string | null>(initialField);
  const [query, setQuery] = useState("");

  // Lĩnh vực đang lọc nằm trong URL (?field=): tải lại hay gửi link vẫn giữ, "Tất cả" thì gỡ tham số
  const setField = (v: string | null) => {
    setFieldState(v);
    const params = new URLSearchParams(window.location.search);
    if (v) params.set("field", v);
    else params.delete("field");
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };

  const sorted = sortNotes(notes);
  const shown = filterNotes(sorted, { field, query });
  // Chỉ bày lĩnh vực đang có ghi chú (theo thứ tự Cài đặt); lĩnh vực đang lọc luôn hiện
  const used = new Set(notes.map((n) => n.field ?? NO_FIELD));
  const chips = [...fields.filter((f) => used.has(f) || f === field), ...(used.has(NO_FIELD) || field === NO_FIELD ? [NO_FIELD] : [])];
  const filtering = field !== null || query.trim() !== "";

  function onDelete(n: Knowledge) {
    setError(null);
    startTransition(async () => {
      apply({ type: "delete", id: n.id });
      const res = await deleteNoteAction(n.id);
      if (!res.ok) setError(`Chưa xoá được “${n.title}”. ${res.error}`);
    });
    undoToast(`Đã xoá “${n.title}”.`, () => {
      setError(null);
      startTransition(async () => {
        apply({ type: "restore", note: n });
        const res = await restoreNoteAction({
          id: n.id,
          title: n.title,
          field: n.field,
          level: (n.level ?? "Mới học") as KnowledgeLevel,
          summary: n.summary,
          source: n.source,
          learnedOn: n.learnedOn,
          createdTime: n.createdTime,
          related: n.related,
        });
        if (!res.ok) setError(`Chưa hoàn tác được “${n.title}”. ${res.error}`);
      });
      focusSoon(`[data-note-id="${n.id}"] button[aria-label^="Sửa"]`);
    });
    focusUndo();
  }

  function closeEdit(id: string) {
    setEditing(null);
    focusSoon(`[data-note-id="${id}"] button[aria-label^="Sửa"]`);
  }

  return (
    <Card title="Vừa học được gì?">
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      {/* Đang lọc một lĩnh vực thì ghi chú mới vào luôn lĩnh vực đó, để không biến mất khỏi danh sách đang xem */}
      <NewNoteForm field={field && fields.includes(field) ? field : ""} onError={setError} />

      <div className="mt-6">
        {notes.length === 0 ? (
          <Empty>Đọc được, nghe được điều gì hay thì ghi một dòng ở ô phía trên. Sau này cần là tìm lại được ngay.</Empty>
        ) : (
          <>
            {(notes.length >= SEARCH_FROM || chips.length > 1 || filtering) && (
              <div className="mb-3 flex flex-col gap-3">
                {(notes.length >= SEARCH_FROM || query) && (
                  <Input type="search" aria-label="Tìm ghi chú" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm trong ghi chú, không cần gõ dấu" autoComplete="off" className="max-w-sm" />
                )}
                {(chips.length > 1 || field) && (
                  <TextTabs label="Lĩnh vực" hideLabel value={field ?? ""} options={[{ value: "", label: "Tất cả" }, ...chips.map((f) => ({ value: f, label: f }))]} onChange={(v) => setField(v || null)} />
                )}
              </div>
            )}
            <p role="status" className="sr-only">
              {filtering ? `${shown.length} trên ${notes.length} ghi chú` : ""}
            </p>
            {shown.length === 0 ? (
              <Empty>
                Không tìm thấy ghi chú nào.{" "}
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setField(null);
                  }}
                  className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline max-md:min-h-11"
                >
                  Xem tất cả
                </button>
              </Empty>
            ) : (
              <ul className="-mx-2">
                {shown.map((n) => (
                  <li key={n.id} data-note-id={n.id}>
                    {editing === n.id ? (
                      <div className="px-2 py-3">
                        <EditNoteForm note={n} fields={fields} others={sorted.filter((o) => o.id !== n.id)} onClose={() => closeEdit(n.id)} />
                      </div>
                    ) : (
                      <NoteRow note={n} onEdit={() => setEditing(n.id)} onDelete={() => onDelete(n)} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

/** Tên, tối đa hai dòng nội dung, rồi ngày và lĩnh vực. Nguồn và ghi chú liên quan nằm trong ngăn chi tiết. */
function NoteRow({ note: n, onEdit, onDelete }: { note: Knowledge; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex min-h-14 items-center gap-2 rounded-lg px-2 py-2 hover:bg-surface-muted">
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-medium break-words">
          <ItemLink to={itemRef("note", n.id)} className="max-md:inline-flex max-md:min-h-11 max-md:items-center">
            {n.title}
          </ItemLink>
        </h3>
        {n.summary && (
          <p className="line-clamp-2 max-w-[75ch] text-[0.9375rem] text-pretty text-muted-foreground">
            <MentionText text={n.summary} />
          </p>
        )}
        <p className="text-[0.8125rem] text-muted-foreground tabular-nums">
          {formatDay(noteDay(n), true)}
          {n.field && ` · ${n.field}`}
        </p>
      </div>
      <div className="flex shrink-0 text-muted-foreground">
        <Button variant="ghost" size="icon" className="size-10 max-md:size-11" aria-label={`Sửa ghi chú: ${n.title}`} onClick={onEdit}>
          <PencilIcon aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon" className="size-10 max-md:size-11" aria-label={`Xoá ghi chú: ${n.title}`} onClick={onDelete}>
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
