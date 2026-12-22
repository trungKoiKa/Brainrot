// Hộp ý tưởng (SPEC.md mục 13.3): đọc, xoá, chuyển thành việc / ghi chú, hoàn tác. Lọc theo `userId`.

import { and, desc, eq } from "drizzle-orm";
import type { Db } from "./client";
import { ideas, knowledge, tasks } from "./schema";
import type { Idea } from "@/lib/types";

export async function createIdea(db: Db, userId: string, idea: string): Promise<void> {
  await db.insert(ideas).values({ userId, text: idea });
}

const toIdea = (r: { id: string; text: string; createdAt: Date }): Idea => ({ id: r.id, text: r.text, createdTime: r.createdAt.toISOString() });

/** Mới nhất trước. */
export async function listIdeas(db: Db, userId: string): Promise<Idea[]> {
  const rows = await db.select().from(ideas).where(eq(ideas.userId, userId)).orderBy(desc(ideas.createdAt));
  return rows.map(toIdea);
}

export const IDEA_GONE = "Ý tưởng này không còn nữa.";

/** Xoá và trả lại ý tưởng để Hoàn tác. Không còn (đã xoá / đã chuyển / của người khác) → lỗi IDEA_GONE. */
export async function deleteIdea(db: Db, userId: string, id: string): Promise<Idea> {
  const [row] = await db.delete(ideas).where(and(eq(ideas.id, id), eq(ideas.userId, userId))).returning();
  if (!row) throw new Error(IDEA_GONE);
  return toIdea(row);
}

/** Chèn lại đúng id; id đã có thì không làm gì. */
export async function restoreIdea(db: Db, userId: string, idea: Idea): Promise<void> {
  await db.insert(ideas).values({ id: idea.id, userId, text: idea.text, createdAt: new Date(idea.createdTime) }).onConflictDoNothing();
}

const MAX_TITLE = 200;

/** Dòng đầu làm tên; ý tưởng dài hoặc nhiều dòng thì nguyên văn nằm ở phần chữ dài. */
export function splitIdea(raw: string): { title: string; body: string } {
  const text = raw.trim();
  const first = text.split("\n")[0].trim();
  const title = first.length > MAX_TITLE ? `${first.slice(0, MAX_TITLE - 1).trimEnd()}…` : first;
  return { title, body: title === text ? "" : text };
}

export type IdeaTarget = "task" | "note";

/**
 * Chuyển ý tưởng thành việc / ghi chú. Xoá trước (một câu lệnh, chỉ một lần thành công) nên bấm đúp không tạo hai mục;
 * tạo mục mới lỗi thì trả ý tưởng về chỗ cũ.
 */
export async function convertIdea(db: Db, userId: string, id: string, to: IdeaTarget): Promise<{ id: string; idea: Idea }> {
  const idea = await deleteIdea(db, userId, id);
  try {
    const { title, body } = splitIdea(idea.text);
    const [row] =
      to === "task"
        ? await db.insert(tasks).values({ userId, title, note: body }).returning({ id: tasks.id })
        : await db.insert(knowledge).values({ userId, title, summary: body }).returning({ id: knowledge.id });
    return { id: row.id, idea };
  } catch (e) {
    await restoreIdea(db, userId, idea);
    throw e;
  }
}

/** Hoàn tác chuyển: trả ý tưởng về trước rồi mới xoá mục vừa tạo (đứt giữa chừng thì thừa chứ không mất). */
export async function undoConvertIdea(db: Db, userId: string, to: IdeaTarget, id: string, idea: Idea): Promise<void> {
  await restoreIdea(db, userId, idea);
  if (to === "task") await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
  else await db.delete(knowledge).where(and(eq(knowledge.id, id), eq(knowledge.userId, userId)));
}
