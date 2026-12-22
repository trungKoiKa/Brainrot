"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ExternalLinkIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { deleteNoteAction, restoreNoteAction } from "@/app/actions/knowledge";
import { Card, Empty } from "@/components/card";
import { FilterRow } from "@/components/filter-row";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { ErrorNotice } from "@/components/error-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import { KNOWLEDGE_LEVELS, NO_FIELD, filterNotes, noteDay, sortNotes, type KnowledgeLevel } from "@/lib/knowledge";
import type { Knowledge } from "@/lib/types";
import { undoToast } from "@/components/undo-toast";
import { focusSoon } from "@/lib/focus";
import { EditNoteForm, NewNoteForm } from "./note-forms";

type Change = { type: "delete"; id: string } | { type: "restore"; note: Knowledge };

/**
 * Trang Knowledge (SPEC.md mục 5.6): thêm nhanh, lọc theo Lĩnh vực / Mức hiểu (trong URL), tìm không dấu,
 * sửa tại chỗ (kèm "Liên quan tới"), xoá có Hoàn tác.
 */
export function KnowledgeBoard({
  notes: initial,
  fields,
  initialField = null,
  initialLevel = null,
}: {
  notes: Knowledge[];
  /** Lĩnh vực của người dùng, theo thứ tự ở Cài đặt */
  fields: string[];
  initialField?: string | null;
  initialLevel?: KnowledgeLevel | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [notes, apply] = useOptimistic(initial, (state, change: Change) =>
    change.type === "delete" ? state.filter((n) => n.id !== change.id) : [...state, change.note],
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [field, setFieldState] = useState<string | null>(initialField);
  const [level, setLevelState] = useState<KnowledgeLevel | null>(initialLevel);
  const [query, setQuery] = useState("");

  // Bộ lọc nằm trong URL (?field=&level=) như Tasks: tải lại / gửi link vẫn giữ, "Tất cả" thì gỡ tham số
  const syncUrl = (next: { field: string | null; level: string | null }) => {
    const params = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };
  const setField = (v: string | null) => {
    setFieldState(v);
    syncUrl({ field: v, level });
  };
  const setLevel = (v: KnowledgeLevel | null) => {
    setLevelState(v);
    syncUrl({ field, level: v });
  };
  const clearFilters = () => {
    setFieldState(null);
    setLevelState(null);
    setQuery("");
    syncUrl({ field: null, level: null });
  };

  const sorted = sortNotes(notes);
  const shown = filterNotes(sorted, { field, level, query });
  // Chip lĩnh vực: những lĩnh vực đang có ghi chú (theo thứ tự Cài đặt) + "Không có lĩnh vực" nếu có; lĩnh vực đang lọc luôn hiện
  const used = new Set(notes.map((n) => n.field ?? NO_FIELD));
  const fieldChips = [...fields.filter((f) => used.has(f) || f === field), ...(used.has(NO_FIELD) || field === NO_FIELD ? [NO_FIELD] : [])];
  const filtering = field !== null || level !== null || query.trim() !== "";
  const titleOf = new Map(notes.map((n) => [n.id, n.title]));

  function onDelete(n: Knowledge) {
    setError(null);
    startTransition(async () => {
      apply({ type: "delete", id: n.id });
      const res = await deleteNoteAction(n.id);
      if (!res.ok) setError(`Chưa xoá được “${n.title}”. ${res.error}`);
    });
    undoToast(`Đã xoá “${n.title}”`, () => {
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
  }

  function closeEdit(id: string) {
    setEditing(null);
    focusSoon(`[data-note-id="${id}"] button[aria-label^="Sửa"]`);
  }

  return (
    <div className="flex flex-col gap-10">
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}

      <NewNoteForm fields={fields} defaultField={field && field !== NO_FIELD ? field : ""} />

      {notes.length === 0 ? (
        <Empty>Chưa có ghi chú nào. Học được gì thì ghi một dòng ở ô phía trên; chi tiết thêm sau khi bấm Sửa.</Empty>
      ) : (
        <Card
          title="Ghi chú"
          action={
            <span className="text-sm text-muted-foreground tabular-nums" role="status">
              {filtering ? `${shown.length} trong ${notes.length}` : notes.length} ghi chú
            </span>
          }
        >
          <div className="mb-4 flex flex-col gap-2">
            <Input
              type="search"
              aria-label="Tìm ghi chú"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm trong tên và tóm tắt, không cần dấu"
              autoComplete="off"
              className="max-w-sm max-md:h-10"
            />
            {(fieldChips.length > 1 || field) && <FilterRow label="Lĩnh vực" value={field} options={fieldChips} onChange={setField} />}
            <FilterRow label="Mức hiểu" value={level} options={KNOWLEDGE_LEVELS} onChange={setLevel} />
          </div>
          {shown.length === 0 ? (
            <Empty>
              Không có ghi chú nào khớp.{" "}
              <button type="button" onClick={clearFilters} className="rounded-sm font-medium text-primary underline-offset-4 hover:underline">
                Bỏ lọc
              </button>
            </Empty>
          ) : (
            <ul>
              {shown.map((n) => (
                <li key={n.id} data-note-id={n.id} className="row-sep py-3">
                  {editing === n.id ? (
                    <EditNoteForm note={n} fields={fields} others={sorted.filter((o) => o.id !== n.id)} onClose={() => closeEdit(n.id)} />
                  ) : (
                    <NoteRow note={n} titleOf={titleOf} onEdit={() => setEditing(n.id)} onDelete={() => onDelete(n)} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

/** Tên + tóm tắt (tối đa hai dòng) bên trái; lĩnh vực, mức hiểu, ngày bên phải. Ghi chú nối với nó hiện ngay dưới. */
function NoteRow({ note: n, titleOf, onEdit, onDelete }: { note: Knowledge; titleOf: Map<string, string>; onEdit: () => void; onDelete: () => void }) {
  const related = n.related.flatMap((id) => (titleOf.has(id) ? [{ id, title: titleOf.get(id)! }] : []));
  return (
    <div className="group/note">
      <div className="flex flex-wrap items-center gap-x-4">
        <h3 className="min-w-0 flex-1 text-[0.9375rem] font-medium break-words">
          <ItemLink to={itemRef("note", n.id)}>{n.title}</ItemLink>
        </h3>
        <div className="-my-1.5 flex shrink-0 text-muted-foreground transition-opacity md:opacity-0 md:group-focus-within/note:opacity-100 md:group-hover/note:opacity-100 pointer-coarse:opacity-100">
          <Button variant="ghost" size="icon" className="max-md:size-10" aria-label={`Sửa ghi chú: ${n.title}`} onClick={onEdit}>
            <PencilIcon />
          </Button>
          <Button variant="ghost" size="icon" className="max-md:size-10" aria-label={`Xoá ghi chú: ${n.title}`} onClick={onDelete}>
            <Trash2Icon />
          </Button>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-3 text-xs text-ink-3 tabular-nums max-md:basis-full">
          {n.field && (
            <ItemLink to={itemRef("field", n.field)} className="text-muted-foreground">
              {n.field}
            </ItemLink>
          )}
          {n.level && <span>{n.level}</span>}
          <span>{formatDay(noteDay(n), true)}</span>
        </p>
      </div>
      {n.summary && (
        <p className="mt-0.5 line-clamp-2 max-w-[75ch] text-sm text-pretty text-muted-foreground">
          <MentionText text={n.summary} />
        </p>
      )}
      {(related.length > 0 || n.source) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.78125rem]">
          {related.length > 0 && (
            <ul className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1" aria-label={`Liên quan tới: ${n.title}`}>
              {related.map((r) => (
                <li key={r.id} className="inline-flex max-w-full min-w-0 items-center gap-1.5">
                  <span aria-hidden="true" className="inline-flex shrink-0 items-center">
                    <span className="h-px w-3 bg-thread" />
                    <span className="size-1.5 rounded-full border border-thread" />
                  </span>
                  <ItemLink to={itemRef("note", r.id)} className="truncate text-muted-foreground max-md:py-2">
                    {r.title}
                  </ItemLink>
                </li>
              ))}
            </ul>
          )}
          {n.source && (
            <a href={n.source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-sm text-muted-foreground underline-offset-4 hover:underline max-md:py-2">
              Nguồn
              <ExternalLinkIcon aria-hidden="true" className="size-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
