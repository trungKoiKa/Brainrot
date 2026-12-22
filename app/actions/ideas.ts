"use server";

import { BAD_REQUEST, okOnly, runWrite, type OkResult } from "@/lib/db/actions-db";
import { convertIdea, deleteIdea, IDEA_GONE, restoreIdea, undoConvertIdea, type IdeaTarget } from "@/lib/db/ideas";
import { isId } from "@/lib/ids";
import { MAX_TEXT } from "@/lib/quick-capture";
import { SESSION_EXPIRED, isSignedIn } from "@/lib/session";
import type { Idea } from "@/lib/types";

// Ý tưởng ở trang Ghi chép (SPEC.md mục 13.3). userId luôn lấy từ cookie trong runWrite().

const EXPIRED = { ok: false, error: SESSION_EXPIRED } as const;
const INVALID = { ok: false, error: BAD_REQUEST } as const;
const KNOWN = { [IDEA_GONE]: IDEA_GONE };

const isTarget = (to: unknown): to is IdeaTarget => to === "task" || to === "note";
/** Ảnh chụp do trình duyệt gửi lại khi Hoàn tác → kiểm tra lại từng trường. */
const isIdea = (v: unknown): v is Idea => {
  const i = v as Partial<Idea> | null;
  return (
    i !== null &&
    typeof i === "object" &&
    isId(i.id) &&
    typeof i.text === "string" &&
    i.text.trim() !== "" &&
    i.text.length <= MAX_TEXT &&
    typeof i.createdTime === "string" &&
    !Number.isNaN(Date.parse(i.createdTime))
  );
};

export async function deleteIdeaAction(id: string): Promise<{ ok: true; idea: Idea } | { ok: false; error: string }> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id)) return INVALID;
  const r = await runWrite("deleteIdea", (db, userId) => deleteIdea(db, userId, id), KNOWN);
  return r.ok ? { ok: true, idea: r.value } : r;
}

export async function restoreIdeaAction(idea: Idea): Promise<OkResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isIdea(idea)) return INVALID;
  return okOnly(await runWrite("restoreIdea", (db, userId) => restoreIdea(db, userId, idea)));
}

export async function convertIdeaAction(id: string, to: IdeaTarget): Promise<{ ok: true; id: string; idea: Idea } | { ok: false; error: string }> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id) || !isTarget(to)) return INVALID;
  const r = await runWrite("convertIdea", (db, userId) => convertIdea(db, userId, id, to), KNOWN);
  return r.ok ? { ok: true, ...r.value } : r;
}

export async function undoConvertIdeaAction(to: IdeaTarget, id: string, idea: Idea): Promise<OkResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isTarget(to) || !isId(id) || !isIdea(idea)) return INVALID;
  return okOnly(await runWrite("undoConvertIdea", (db, userId) => undoConvertIdea(db, userId, to, id, idea)));
}
