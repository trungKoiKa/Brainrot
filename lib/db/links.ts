// Tải một lần mọi dữ liệu cần để biết "mục này nối với những gì" (SPEC.md mục 13.1), chỉ của `userId`.

import type { Db } from "./client";
import { listAllDailyLogs } from "./daily-logs";
import { listGoals, listReflections } from "./goals";
import { listHabits } from "./habits";
import { listFieldNames, listKnowledge } from "./knowledge";
import { listProjectNames } from "./projects";
import { listTasks } from "./tasks";
import { todayVN } from "@/lib/date";
import { autoStatus, type Goal } from "@/lib/goals";
import { doneHabits } from "@/lib/habits";
import { buildIndex, type LinkData } from "@/lib/links/item";
import type { IndexItem } from "@/lib/links/types";
import { periodOf } from "@/lib/period";

export async function loadLinkData(db: Db, userId: string, today: string = todayVN()): Promise<LinkData> {
  const [tasks, goals, notes, habits, projects, fields, logs, reflections] = await Promise.all([
    listTasks(db, userId),
    listGoals(db, userId),
    listKnowledge(db, userId),
    listHabits(db, userId),
    listProjectNames(db, userId),
    listFieldNames(db, userId),
    listAllDailyLogs(db, userId),
    listReflections(db, userId),
  ]);
  const doneByDay: Record<string, string[]> = {};
  for (const l of logs) if (l.date) doneByDay[l.date] = doneHabits(l);
  const taskDone = new Map(tasks.map((t) => [t.id, t.status === "Xong"]));
  const resolved: Goal[] = goals.map((g) => ({ ...g, ...autoStatus(g, { period: periodOf(g.level, g.start), today, habits, doneByDay, taskDone }) }));
  return { tasks, goals: resolved, notes, habits, projects, fields, logs, reflections, today };
}

/** Tên mọi mục cho Ctrl+K và "Nối với…": không cần Daily Log, Nhìn lại. Mục tiêu tự xong tính theo việc gắn (đủ cho danh sách). */
export async function loadIndex(db: Db, userId: string): Promise<IndexItem[]> {
  const [tasks, goals, notes, habits, projects, fields] = await Promise.all([
    listTasks(db, userId),
    listGoals(db, userId),
    listKnowledge(db, userId),
    listHabits(db, userId),
    listProjectNames(db, userId),
    listFieldNames(db, userId),
  ]);
  const taskDone = new Map(tasks.map((t) => [t.id, t.status === "Xong"]));
  const today = todayVN();
  const withTasks = goals.map((g) => ({ ...g, autoDone: autoStatus({ ...g, habitId: null }, { period: periodOf(g.level, g.start), today, habits: [], doneByDay: {}, taskDone }).autoDone }));
  return buildIndex({ tasks, goals: withTasks, notes, habits, projects, fields });
}
