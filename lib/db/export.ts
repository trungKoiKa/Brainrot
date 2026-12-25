import "server-only";
import { asc, desc, eq, inArray } from "drizzle-orm";
import type { ExportData } from "@/lib/export";
import type { Db } from "./client";
import { dailyLogs, fields, goals, goalTasks, habitDays, habitPauses, habits, ideas, knowledge, knowledgeLinks, projects, reflections, tasks, users } from "./schema";

/** Toàn bộ dữ liệu của một người, để tải về (SPEC.md mục 5.5). Không có mật khẩu, không có id của người dùng. */
export async function loadExport(db: Db, userId: string): Promise<ExportData | null> {
  const [[user], projectRows, fieldRows, taskRows, habitRows, goalRows, logRows, reflectionRows, ideaRows, noteRows] = await Promise.all([
    db.select({ name: users.name, email: users.email, targetDate: users.targetDate, targetLabel: users.targetLabel }).from(users).where(eq(users.id, userId)),
    db.select({ id: projects.id, name: projects.name }).from(projects).where(eq(projects.userId, userId)),
    db.select({ id: fields.id, name: fields.name }).from(fields).where(eq(fields.userId, userId)),
    db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(asc(tasks.createdAt)),
    db.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.sort)),
    db.select().from(goals).where(eq(goals.userId, userId)).orderBy(desc(goals.start)),
    db.select().from(dailyLogs).where(eq(dailyLogs.userId, userId)).orderBy(desc(dailyLogs.day)),
    db.select().from(reflections).where(eq(reflections.userId, userId)).orderBy(desc(reflections.start)),
    db.select({ text: ideas.text, createdAt: ideas.createdAt }).from(ideas).where(eq(ideas.userId, userId)).orderBy(desc(ideas.createdAt)),
    db.select().from(knowledge).where(eq(knowledge.userId, userId)).orderBy(desc(knowledge.createdAt)),
  ]);
  if (!user) return null;
  // Bảng nối không có user_id: chỉ đọc theo id của chính người này
  const none = <T>(ids: string[], read: () => Promise<T[]>) => (ids.length ? read() : Promise.resolve([]));
  const [dayRows, pauseRows, goalTaskRows, linkRows] = await Promise.all([
    none(habitRows.map((h) => h.id), () => db.select().from(habitDays).where(inArray(habitDays.habitId, habitRows.map((h) => h.id))).orderBy(asc(habitDays.day))),
    none(habitRows.map((h) => h.id), () => db.select().from(habitPauses).where(inArray(habitPauses.habitId, habitRows.map((h) => h.id))).orderBy(asc(habitPauses.fromDay))),
    none(goalRows.map((g) => g.id), () => db.select().from(goalTasks).where(inArray(goalTasks.goalId, goalRows.map((g) => g.id)))),
    none(noteRows.map((n) => n.id), () => db.select().from(knowledgeLinks).where(inArray(knowledgeLinks.fromId, noteRows.map((n) => n.id)))),
  ]);

  const nameOf = (rows: { id: string; name: string }[]) => new Map(rows.map((r) => [r.id, r.name]));
  const project = nameOf(projectRows);
  const field = nameOf(fieldRows);
  const habitName = nameOf(habitRows);
  const taskTitle = new Map(taskRows.map((t) => [t.id, t.title]));
  const goalTitle = new Map(goalRows.map((g) => [g.id, g.title]));
  const noteTitle = new Map(noteRows.map((n) => [n.id, n.title]));
  const has = <T>(v: T | undefined): v is T => v !== undefined;

  return {
    name: user.name,
    email: user.email,
    countdown: user.targetDate ? { date: user.targetDate, label: user.targetLabel } : null,
    projects: projectRows.map((p) => p.name),
    fields: fieldRows.map((f) => f.name),
    tasks: taskRows.map((t) => ({
      title: t.title,
      status: t.status,
      project: (t.projectId && project.get(t.projectId)) || null,
      priority: t.priority,
      plannedOn: t.plannedOn,
      deadline: t.deadline,
      doneOn: t.doneOn,
      repeat: t.repeat,
      note: t.note,
      createdAt: t.createdAt.toISOString(),
    })),
    habits: habitRows.map((h) => ({ name: h.name, fromMonth: h.fromMonth, toMonth: h.toMonth, perWeek: h.perWeek, days: dayRows.filter((d) => d.habitId === h.id).map((d) => d.day), pauses: pauseRows.filter((p) => p.habitId === h.id).map((p) => ({ from: p.fromDay, to: p.toDay })) })),
    goals: goalRows
      .filter((g) => !g.deletedAt)
      .map((g) => ({
        title: g.title,
        level: g.level,
        start: g.start,
        done: g.done,
        partOf: (g.parentId && goalTitle.get(g.parentId)) || null,
        habit: (g.habitId && habitName.get(g.habitId)) || null,
        habitPercent: g.threshold,
        tasks: goalTaskRows.filter((r) => r.goalId === g.id).map((r) => taskTitle.get(r.taskId)).filter(has),
      })),
    journal: logRows.map((l) => ({ day: l.day, done: l.done, dropped: l.dropped, learned: l.learned })),
    reflections: reflectionRows.map((r) => ({ level: r.level, start: r.start, wentWell: r.wentWell, lesson: r.lesson, grateful: r.grateful, nextFocus: r.nextFocus, motto: r.motto })),
    ideas: ideaRows.map((i) => ({ text: i.text, createdAt: i.createdAt.toISOString() })),
    notes: noteRows.map((n) => ({
      title: n.title,
      field: (n.fieldId && field.get(n.fieldId)) || null,
      level: n.level,
      summary: n.summary,
      sourceUrl: n.sourceUrl,
      learnedOn: n.learnedOn,
      related: linkRows
        .filter((l) => l.fromId === n.id || l.toId === n.id)
        .map((l) => noteTitle.get(l.fromId === n.id ? l.toId : l.fromId))
        .filter(has),
    })),
  };
}
