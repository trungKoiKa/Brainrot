"use client";

import { useState } from "react";
import { ErrorNotice } from "@/components/error-notice";
import { shortDay } from "@/components/journal/short-day";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { NO_FIELD, filterNotes, noteDay, sortNotes } from "@/lib/knowledge";
import { itemRef } from "@/lib/links/types";
import type { Knowledge } from "@/lib/types";
import { NewNoteForm } from "./note-forms";

/** Ít ghi chú thì nhìn là thấy, chưa cần ô tìm */
const SEARCH_FROM = 6;

/** Ghi chú (SPEC.md mục 5.6): thêm ở dòng đầu, tìm không dấu, lọc theo lĩnh vực; bấm tên mở ngăn để đọc đủ, sửa, xoá. */
export function KnowledgeBoard({
  notes,
  fields,
  today,
  initialField = null,
}: {
  notes: Knowledge[];
  /** Lĩnh vực của người dùng, theo thứ tự ở Cài đặt */
  fields: string[];
  today: string;
  initialField?: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [field, setFieldState] = useState<string | null>(initialField);
  const [query, setQuery] = useState("");

  // Lĩnh vực đang lọc nằm trong URL (?field=): tải lại hay gửi link vẫn giữ, "Mọi lĩnh vực" thì gỡ tham số
  const setField = (v: string | null) => {
    setFieldState(v);
    const params = new URLSearchParams(window.location.search);
    if (v) params.set("field", v);
    else params.delete("field");
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };

  const shown = filterNotes(sortNotes(notes), { field, query });
  // Chỉ bày lĩnh vực đang có ghi chú (theo thứ tự Cài đặt); lĩnh vực đang lọc luôn hiện
  const used = new Set(notes.map((n) => n.field ?? NO_FIELD));
  const known = fields.filter((f) => used.has(f) || f === field);
  const choices = [...known, ...(field && field !== NO_FIELD && !known.includes(field) ? [field] : []), ...(used.has(NO_FIELD) || field === NO_FIELD ? [NO_FIELD] : [])];
  const filtering = field !== null || query.trim() !== "";
  const canSearch = notes.length >= SEARCH_FROM || query !== "";
  const canPick = choices.length > 1 || field !== null;

  return (
    <>
      {/* Máy tính: cùng hàng với tên trang (khung ngoài là `relative`), để ghi chú đầu tiên nằm ngay dưới dòng thêm */}
      {(canSearch || canPick) && (
        <div className="mb-2 flex items-center gap-2 md:absolute md:top-1.5 md:right-0 md:mb-0 md:gap-3">
          {canSearch && <Input type="search" aria-label="Tìm ghi chú" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm ghi chú" autoComplete="off" className="min-w-0 flex-1 md:w-48" />}
          {canPick && (
            <NativeSelect
              label="Lọc theo lĩnh vực"
              value={field ?? ""}
              options={choices}
              empty="Mọi lĩnh vực"
              onChange={(v) => setField(v || null)}
              className="field-sizing-content max-w-[45%] min-h-11! border-0! pr-6! pl-2! text-ellipsis bg-position-[right_0.125rem_center]! font-medium text-foreground! focus-visible:ring-3! md:max-w-44"
            />
          )}
        </div>
      )}
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      {/* Đang lọc một lĩnh vực thì ghi chú mới vào luôn lĩnh vực đó, để không biến mất khỏi danh sách đang xem */}
      <NewNoteForm field={field && fields.includes(field) ? field : ""} onError={setError} />

      {notes.length === 0 ? (
        <p className="pt-5 text-pretty text-muted-foreground">Đọc được, nghe được điều gì hay thì ghi vào đây.</p>
      ) : (
        <>
          <p role="status" className="sr-only">
            {filtering ? `${shown.length} trên ${notes.length} ghi chú` : ""}
          </p>
          {shown.length === 0 ? (
            <p className="flex flex-wrap items-center gap-x-3 pt-3">
              Không tìm thấy ghi chú nào.
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setField(null);
                }}
                className="min-h-11 font-semibold text-primary underline-offset-4 hover:underline"
              >
                Xem tất cả
              </button>
            </p>
          ) : (
            <ul>
              {shown.map((n) => (
                <NoteRow key={n.id} note={n} today={today} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/** Ngày và lĩnh vực ở lề, tên và vài dòng nội dung bên phải. Nguồn và ghi chú liên quan nằm trong ngăn chi tiết. */
function NoteRow({ note: n, today }: { note: Knowledge; today: string }) {
  return (
    <li data-note-id={n.id} className="lane-grid border-b border-line py-3 md:py-4.5">
      <p className="text-[0.9375rem] text-muted-foreground tabular-nums md:pt-0.5">
        {shortDay(noteDay(n), today)}
        {n.field && (
          <>
            <span className="md:hidden">, </span>
            <span className="break-words md:block">{n.field}</span>
          </>
        )}
      </p>
      <div className="min-w-0">
        <h2 className="leading-snug font-semibold">
          <ItemLink to={itemRef("note", n.id)} className="block py-2 break-words no-underline! hover:text-primary md:-mt-2">
            {n.title}
          </ItemLink>
        </h2>
        {n.summary && (
          <p className="line-clamp-3 max-w-[44em] text-pretty break-words">
            <MentionText text={n.summary} />
          </p>
        )}
      </div>
    </li>
  );
}
