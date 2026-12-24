// Việc (Tasks): đọc + ghi. Mọi hàm nhận `userId` và mọi truy vấn đều lọc theo nó (SPEC.md mục 3).

import { and, asc, count, eq, exists, gte, isNull, inArray, ne, or, sql } from "drizzle-orm";
import type { Db } from "./client";
import { goals, goalTasks, projects, tasks } from "./schema";
import type { Task } from "@/lib/types";
import { workdayVN } from "@/lib/date";
import { periodOf } from "@/lib/period";
import { firstRepeat, nextRepeat } from "@/lib/repeat";
import { MAX_TOP } from "@/lib/today";
import type { NewTask } from "@/lib/task-form";
import { followRename } from "./mentions";
import { checkRoom } from "./quota";
import { UserError } from "./user-error";

/**
 * Việc của người dùng, cũ trước. `doneSince`: bỏ việc đã xong trước ngày đó, để màn dùng hằng ngày không phải tải cả lịch sử;
 * `linked`: vẫn giữ việc đã xong đang gắn mục tiêu (tiến độ của mục tiêu cần đếm).
 */
export async function listTasks(db: Db, userId: string, { doneSince, linked = false }: { doneSince?: string; linked?: boolean } = {}): Promise<Task[]> {
  const recent = doneSince
    ? or(ne(tasks.status, "Xong"), gte(tasks.doneOn, doneSince), linked ? exists(db.select({ one: sql`1` }).from(goalTasks).where(eq(goalTasks.taskId, tasks.id))) : undefined)
    : undefined;
  const [rows, links] = await Promise.all([
    db
      .select({ t: tasks, project: projects.name })
      .from(tasks)
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .where(and(eq(tasks.userId, userId), recent))
      .orderBy(asc(tasks.createdAt)),
    db
      .select({ goalId: goalTasks.goalId, taskId: goalTasks.taskId })
      .from(goalTasks)
      .innerJoin(goals, eq(goalTasks.goalId, goals.id))
      .where(and(eq(goals.userId, userId), isNull(goals.deletedAt))),
  ]);
  const goalsOf = new Map<string, string[]>();
  for (const l of links) goalsOf.set(l.taskId, [...(goalsOf.get(l.taskId) ?? []), l.goalId]);
  return rows.map(({ t, project }) => ({
    id: t.id,
    title: t.title,
    project,
    status: t.status,
    priority: t.priority,
    deadline: t.deadline,
    plannedOn: t.plannedOn,
    note: t.note,
    doneOn: t.doneOn,
    topOn: t.topOn,
    repeat: t.repeat,
    createdTime: t.createdAt.toISOString(),
    goalIds: goalsOf.get(t.id) ?? [],
  }));
}

/** Đã xong bao nhiêu việc từ trước tới giờ. */
export async function countDone(db: Db, userId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.status, "Xong")));
  return row.n;
}

/** id dự án theo tên (của đúng user); tên rỗng / không có → null. */
async function projectId(db: Db, userId: string, name: string | null): Promise<string | null> {
  if (!name) return null;
  const [row] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.userId, userId), eq(projects.name, name)));
  return row?.id ?? null;
}

export const ownTask = (userId: string, id: string) => and(eq(tasks.id, id), eq(tasks.userId, userId));

/**
 * Tích xong task: Trạng thái = Xong, Ngày xong = ngày làm việc hôm nay. Đổi ngày lúc 4:00 như Daily Log (SPEC.md mục 13.3),
 * nên việc xong lúc 1 giờ sáng nằm cùng ngày với nhật ký đêm đó.
 * `day`: ngày bấm, khi tích lúc mất mạng rồi hôm sau mới gửi được.
 * Việc lặp lại thì tạo lần kế tiếp **trước** khi đánh dấu xong: đứt giữa chừng thì tích lại là được, không mất chuỗi.
 */
export async function markTaskDone(db: Db, userId: string, id: string, day: string = workdayVN()): Promise<void> {
  const [t] = await db.select().from(tasks).where(ownTask(userId, id));
  if (t?.repeat && t.status !== "Xong") await createNext(db, userId, t, t.repeat, day);
  const res = await db.update(tasks).set({ status: "Xong", doneOn: day }).where(ownTask(userId, id)).returning({ id: tasks.id });
  if (!res.length) throw new Error("Không tìm thấy task");
}

async function createNext(db: Db, userId: string, t: typeof tasks.$inferSelect, repeat: string, day: string): Promise<void> {
  const { on, plannedOn, deadline } = nextRepeat(repeat, t, day);
  const [next] = await db
    .insert(tasks)
    .values({ userId, title: t.title, projectId: t.projectId, priority: t.priority, note: t.note, plannedOn, deadline, repeat, repeatOf: t.id })
    .onConflictDoNothing({ target: tasks.repeatOf })
    .returning({ id: tasks.id });
  if (!next) return;
  // Mục tiêu còn chạy tới ngày đó thì lần sau vẫn thuộc về nó; hết kỳ rồi thì thôi, không thì mục tiêu tuần không bao giờ xong
  const linked = await db
    .select({ id: goals.id, level: goals.level, start: goals.start })
    .from(goalTasks)
    .innerJoin(goals, eq(goalTasks.goalId, goals.id))
    .where(and(eq(goalTasks.taskId, t.id), eq(goals.userId, userId), isNull(goals.deletedAt)));
  const still = linked.filter((g) => periodOf(g.level, g.start).end >= on);
  if (still.length) await db.insert(goalTasks).values(still.map((g) => ({ goalId: g.id, taskId: next.id })));
}

/**
 * Bỏ tích xong (SPEC.md mục 3, 07/11/2026): về Chưa làm (hoặc trạng thái trước khi tích, khi Hoàn tác), xoá Ngày xong;
 * liên kết mục tiêu giữ nguyên. Lần kế tiếp mà lúc tích đã tạo ra thì bỏ đi, trừ khi đã xong hoặc đã được sửa.
 */
export async function reopenTask(db: Db, userId: string, id: string, status: "Chưa làm" | "Đang làm" = "Chưa làm"): Promise<void> {
  const [t] = await db.select().from(tasks).where(ownTask(userId, id));
  if (!t) throw new Error("Không tìm thấy task");
  await db.update(tasks).set({ status, doneOn: null }).where(ownTask(userId, id));
  if (t.repeat && t.doneOn) {
    // Còn y như lúc tự tạo ra thì mới bỏ: đã dời ngày, đổi hạn, đổi dự án hay sửa chữ là người dùng đã nhận nó
    const made = nextRepeat(t.repeat, t, t.doneOn);
    await db
      .delete(tasks)
      .where(
        and(
          eq(tasks.repeatOf, id),
          eq(tasks.userId, userId),
          eq(tasks.status, "Chưa làm"),
          eq(tasks.title, t.title),
          eq(tasks.note, t.note),
          eq(tasks.repeat, t.repeat),
          sql`${tasks.plannedOn} is not distinct from ${made.plannedOn}::date`,
          sql`${tasks.deadline} is not distinct from ${made.deadline}::date`,
          sql`${tasks.projectId} is not distinct from ${t.projectId}::uuid`,
        ),
      );
  }
}

/** Xóa hẳn task (SPEC.md mục 3, 05/11/2026); goal_tasks tự xóa theo (ON DELETE CASCADE). */
export async function deleteTask(db: Db, userId: string, id: string): Promise<void> {
  const res = await db.delete(tasks).where(ownTask(userId, id)).returning({ id: tasks.id });
  if (!res.length) throw new Error("Không tìm thấy task");
}

/**
 * Đặt / bỏ Ngày làm (SPEC.md mục 3). Việc đang là "3 việc" của hôm nay / ngày tới mà dời sang ngày khác (hoặc bỏ lịch)
 * thì mất sao (SPEC.md mục 12.1); sao của ngày đã qua giữ lại làm lịch sử cho Dashboard.
 */
export async function setTaskPlannedOn(db: Db, userId: string, id: string, day: string | null): Promise<void> {
  const today = workdayVN();
  const keepTop = day
    ? sql`case when ${tasks.topOn} >= ${today} and ${tasks.topOn} <> ${day} then null else ${tasks.topOn} end`
    : sql`case when ${tasks.topOn} >= ${today} then null else ${tasks.topOn} end`;
  const res = await db.update(tasks).set({ plannedOn: day, topOn: keepTop }).where(ownTask(userId, id)).returning({ id: tasks.id });
  if (!res.length) throw new Error("Không tìm thấy task");
}

/** Dời nhiều việc một lượt; việc của người khác hoặc đã xong thì bỏ qua. */
export async function setTasksPlannedOn(db: Db, userId: string, moves: readonly { id: string; day: string | null }[]): Promise<void> {
  const byDay = new Map<string | null, string[]>();
  for (const m of moves) byDay.set(m.day, [...(byDay.get(m.day) ?? []), m.id]);
  for (const [day, ids] of byDay) await db.update(tasks).set({ plannedOn: day }).where(and(eq(tasks.userId, userId), inArray(tasks.id, ids), ne(tasks.status, "Xong")));
}

export const TOP_FULL = "Mỗi ngày chỉ chọn 3 việc quan trọng. Bỏ một việc trước đã.";

/**
 * Gắn / bỏ sao "3 việc" (SPEC.md mục 12.1). Gắn cho ngày `day` thì Ngày làm cũng thành `day` (việc trễ được kéo về).
 * Ngày đó đã đủ 3 việc khác chưa xong → lỗi TOP_FULL. `day` null = bỏ sao, giữ Ngày làm.
 */
export async function setTaskTop(db: Db, userId: string, id: string, day: string | null): Promise<void> {
  if (day) {
    const [{ n }] = await db
      .select({ n: count() })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.topOn, day), ne(tasks.id, id), ne(tasks.status, "Xong")));
    if (n >= MAX_TOP) throw new Error(TOP_FULL);
  }
  const res = await db
    .update(tasks)
    .set(day ? { topOn: day, plannedOn: day } : { topOn: null })
    .where(ownTask(userId, id))
    .returning({ id: tasks.id });
  if (!res.length) throw new Error("Không tìm thấy task");
}

/**
 * Thêm việc, trả id. `goalId`: gắn luôn vào mục tiêu đó (của đúng user, chưa xoá; không có thì báo lỗi, không tạo việc).
 * `id`: máy người dùng đặt sẵn, để mạng chập chờn mà gửi lại thì không ra hai việc; id của người khác thì báo lỗi.
 */
export async function createTask(db: Db, userId: string, input: NewTask): Promise<string> {
  if (input.goalId) {
    const [goal] = await db.select({ id: goals.id }).from(goals).where(and(eq(goals.id, input.goalId), eq(goals.userId, userId), isNull(goals.deletedAt)));
    if (!goal) throw new Error(GOAL_GONE);
  }
  await checkRoom(db, userId, "task");
  const [row] = await db
    .insert(tasks)
    .values({
      ...(input.id && { id: input.id }),
      userId,
      title: input.title,
      projectId: await projectId(db, userId, input.project),
      priority: input.priority,
      deadline: input.deadline,
      plannedOn: input.plannedOn,
      repeat: input.repeat ?? null,
    })
    .onConflictDoNothing({ target: tasks.id })
    .returning({ id: tasks.id });
  const id = row?.id ?? input.id!;
  if (!row && !(await db.select({ id: tasks.id }).from(tasks).where(ownTask(userId, id))).length) throw new UserError("Không thêm được việc này.");
  if (input.goalId) await db.insert(goalTasks).values({ goalId: input.goalId, taskId: id }).onConflictDoNothing();
  return id;
}

export const GOAL_GONE = "Mục tiêu này không còn nữa.";

/** Ngăn chi tiết: ô nào đổi thì gửi ô đó. `null` = để trống. */
export type TaskPatch = { title?: string; note?: string; deadline?: string | null; project?: string | null; repeat?: string | null };

export const PROJECT_GONE = "Dự án này không còn nữa.";

/** Sửa đúng những ô có trong `patch`, việc đã xong cũng sửa được: trạng thái, Ngày xong và các ô khác giữ nguyên. */
export async function patchTask(db: Db, userId: string, id: string, { title, note, deadline, project, repeat }: TaskPatch): Promise<void> {
  const [old] = await db.select({ title: tasks.title, plannedOn: tasks.plannedOn, deadline: tasks.deadline }).from(tasks).where(ownTask(userId, id));
  if (!old) throw new Error("Không tìm thấy task");
  const newProject = project === undefined ? undefined : await projectId(db, userId, project);
  if (project && !newProject) throw new Error(PROJECT_GONE);
  // Việc "Để sau" mà đặt lặp lại thì phải có ngày bắt đầu
  const startOn = repeat && !old.plannedOn && !old.deadline ? firstRepeat(repeat, workdayVN()) : null;
  const set = { ...(title !== undefined && { title }), ...(note !== undefined && { note }), ...(deadline !== undefined && { deadline }), ...(newProject !== undefined && { projectId: newProject }), ...(repeat !== undefined && { repeat }), ...(startOn && { plannedOn: startOn }) };
  if (Object.keys(set).length === 0) return;
  await db.update(tasks).set(set).where(ownTask(userId, id));
  if (title !== undefined) await followRename(db, userId, old.title, title);
}

/** Ảnh chụp một task để hoàn tác xoá (SPEC.md mục 3): chèn lại **đúng id**, giữ cả liên kết mục tiêu. */
export type TaskSnapshot = {
  id: string;
  title: string;
  project: string | null;
  status: "Chưa làm" | "Đang làm" | "Xong" | null;
  priority: "Cao" | "Vừa" | "Thấp" | null;
  deadline: string | null;
  plannedOn: string | null;
  doneOn: string | null;
  /** Thiếu ở ảnh chụp cũ → không gắn sao */
  topOn?: string | null;
  repeat?: string | null;
  note: string;
  createdTime: string;
  goalIds: string[];
};

/** Hoàn tác xoá: chèn lại task với id cũ. Không ghi đè nếu id đang tồn tại; mục tiêu không còn / của người khác thì bỏ qua. */
export async function restoreTask(db: Db, userId: string, s: TaskSnapshot): Promise<void> {
  const [exists] = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, s.id));
  if (exists) throw new Error("Task đã tồn tại");
  await db.insert(tasks).values({
    id: s.id,
    userId,
    title: s.title,
    projectId: await projectId(db, userId, s.project),
    status: s.status ?? "Chưa làm",
    priority: s.priority,
    deadline: s.deadline,
    plannedOn: s.plannedOn,
    doneOn: s.doneOn,
    topOn: s.topOn ?? null,
    repeat: s.repeat ?? null,
    note: s.note,
    createdAt: new Date(s.createdTime),
  });
  if (s.goalIds.length) {
    const mine = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.userId, userId), isNull(goals.deletedAt), inArray(goals.id, s.goalIds)));
    if (mine.length) await db.insert(goalTasks).values(mine.map((g) => ({ goalId: g.id, taskId: s.id })));
  }
}
