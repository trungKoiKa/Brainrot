// Đổi tên một mục thì các chỗ nhắc `[[tên cũ]]` đổi theo (SPEC.md mục 13.1). Mọi câu đọc / ghi đều lọc theo `userId`.

import { and, eq, isNull, like, or } from "drizzle-orm";
import type { Db } from "./client";
import { dailyLogs, fields, goals, habits, knowledge, projects, reflections, tasks } from "./schema";
import { canMention, mentionKey, mentionsIn, renameMention } from "@/lib/links/mentions";
import { MAX_LOG, MAX_TEXT } from "@/lib/quick-capture";

const HAS_MENTION = "%[[%";

/** Tên của mọi mục chưa xoá (sau khi đã đổi tên mục đang xét). */
async function allNames(db: Db, userId: string): Promise<string[]> {
  const rows = await Promise.all([
    db.select({ n: knowledge.title }).from(knowledge).where(eq(knowledge.userId, userId)),
    db.select({ n: goals.title }).from(goals).where(and(eq(goals.userId, userId), isNull(goals.deletedAt))),
    db.select({ n: tasks.title }).from(tasks).where(eq(tasks.userId, userId)),
    db.select({ n: habits.name }).from(habits).where(eq(habits.userId, userId)),
    db.select({ n: projects.name }).from(projects).where(eq(projects.userId, userId)),
    db.select({ n: fields.name }).from(fields).where(eq(fields.userId, userId)),
  ]);
  return rows.flat().map((r) => r.n);
}

/**
 * Gọi **sau khi** đã đổi tên mục. Trả số ô chữ đã sửa. Không làm gì khi: chỉ khác hoa thường / khoảng trắng (vẫn nhận ra),
 * tên mới không nhắc được, hoặc còn mục khác mang tên cũ (không biết chữ đó nói về mục nào). Ô sẽ dài quá 2000 ký tự thì
 * bỏ qua. Mỗi ô chỉ ghi khi nội dung vẫn đúng như lúc đọc, nên không đè lên chữ người dùng vừa sửa ở chỗ khác.
 */
export async function renameMentions(db: Db, userId: string, from: string, to: string): Promise<number> {
  const old = mentionKey(from);
  if (!old || old === mentionKey(to) || !canMention(to)) return 0;

  const [taskRows, noteRows, logRows, refRows] = await Promise.all([
    db.select({ id: tasks.id, note: tasks.note }).from(tasks).where(and(eq(tasks.userId, userId), like(tasks.note, HAS_MENTION))),
    db.select({ id: knowledge.id, summary: knowledge.summary }).from(knowledge).where(and(eq(knowledge.userId, userId), like(knowledge.summary, HAS_MENTION))),
    db
      .select({ id: dailyLogs.id, done: dailyLogs.done, dropped: dailyLogs.dropped, learned: dailyLogs.learned })
      .from(dailyLogs)
      .where(and(eq(dailyLogs.userId, userId), or(like(dailyLogs.done, HAS_MENTION), like(dailyLogs.dropped, HAS_MENTION), like(dailyLogs.learned, HAS_MENTION)))),
    db
      .select({ id: reflections.id, wentWell: reflections.wentWell, lesson: reflections.lesson, grateful: reflections.grateful, nextFocus: reflections.nextFocus })
      .from(reflections)
      .where(
        and(
          eq(reflections.userId, userId),
          or(like(reflections.wentWell, HAS_MENTION), like(reflections.lesson, HAS_MENTION), like(reflections.grateful, HAS_MENTION), like(reflections.nextFocus, HAS_MENTION)),
        ),
      ),
  ]);

  const changed = (text: string, max = MAX_TEXT): string | null => {
    if (!mentionsIn(text).includes(old)) return null;
    const next = renameMention(text, from, to);
    return next.length <= max ? next : null;
  };
  const writes: (() => Promise<{ id: string }[]>)[] = [];
  for (const r of taskRows) {
    const next = changed(r.note);
    if (next !== null)
      writes.push(async () => db.update(tasks).set({ note: next }).where(and(eq(tasks.id, r.id), eq(tasks.userId, userId), eq(tasks.note, r.note))).returning({ id: tasks.id }));
  }
  for (const r of noteRows) {
    const next = changed(r.summary);
    if (next !== null)
      writes.push(async () =>
        db.update(knowledge).set({ summary: next }).where(and(eq(knowledge.id, r.id), eq(knowledge.userId, userId), eq(knowledge.summary, r.summary))).returning({ id: knowledge.id }),
      );
  }
  for (const r of logRows)
    for (const col of ["done", "dropped", "learned"] as const) {
      const next = changed(r[col], MAX_LOG);
      if (next !== null)
        writes.push(async () =>
          db.update(dailyLogs).set({ [col]: next }).where(and(eq(dailyLogs.id, r.id), eq(dailyLogs.userId, userId), eq(dailyLogs[col], r[col]))).returning({ id: dailyLogs.id }),
        );
    }
  for (const r of refRows)
    for (const col of ["wentWell", "lesson", "grateful", "nextFocus"] as const) {
      const next = changed(r[col]);
      if (next !== null)
        writes.push(async () =>
          db.update(reflections).set({ [col]: next }).where(and(eq(reflections.id, r.id), eq(reflections.userId, userId), eq(reflections[col], r[col]))).returning({ id: reflections.id }),
        );
    }
  if (writes.length === 0) return 0;
  if ((await allNames(db, userId)).some((n) => mentionKey(n) === old)) return 0;
  return (await Promise.all(writes.map((w) => w()))).flat().length;
}

/** Như trên nhưng không làm hỏng thao tác đổi tên: tên đã lưu xong, chỗ nhắc sửa không được thì chỉ ghi log. */
export async function followRename(db: Db, userId: string, from: string, to: string): Promise<void> {
  if (from === to) return;
  try {
    await renameMentions(db, userId, from, to);
  } catch (e) {
    console.error("renameMentions failed:", e instanceof Error ? e.message : String(e));
  }
}
