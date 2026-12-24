import "server-only";
import { cache } from "react";
import { getDb } from "./client";
import { getProfileRow } from "./account";
import { listAllDailyLogs, listDailyLogsBetween, listRecentDailyLogs } from "./daily-logs";
import { listGoals, listReflections } from "./goals";
import { listHabits } from "./habits";
import { listIdeas } from "./ideas";
import { listProjectNames, listProjectsWithCounts } from "./projects";
import { countDone, listTasks } from "./tasks";
import { listFieldNames, listFieldsWithCounts, listKnowledge } from "./knowledge";
import { requireUserId } from "@/lib/session";
import { DEFAULT_USER_ID } from "./schema";
import type { Goal } from "@/lib/goals";
import type { Reflection } from "@/lib/reflections";
import type { DailyLog, Habit, Idea, Knowledge, Task } from "@/lib/types";

// Lớp đọc mà trang dùng — cùng tên hàm như thời Notion (lib/notion/data.ts) nhưng đọc Postgres, theo người đang đăng nhập.
// Không cache dùng chung giữa người dùng (SPEC.md mục 2). Lỗi database thì ném lỗi, app/(app)/error.tsx hiện.

// React cache(): mỗi getter chỉ chạy một lần trong MỘT request (nhiều thành phần cùng gọi → dùng lại kết quả).
// Không dùng chung giữa các request hay người dùng, nên vẫn đúng quy tắc "không cache dữ liệu dùng chung" (rà soát A4).
const scope = cache(async () => ({ db: getDb(), userId: await requireUserId() }));

export const getTasks = cache(async (): Promise<Task[]> => {
  const { db, userId } = await scope();
  return await listTasks(db, userId);
});

/** Việc chưa xong, kèm việc xong từ ngày `doneSince`; `linked`: kèm việc đã xong đang gắn mục tiêu. */
export const getOpenTasks = cache(async (doneSince: string, linked = false): Promise<Task[]> => {
  const { db, userId } = await scope();
  return await listTasks(db, userId, { doneSince, linked });
});

export async function getDoneCount(): Promise<number> {
  const { db, userId } = await scope();
  return countDone(db, userId);
}

/** Ghi chú kiến thức của người đang đăng nhập (SPEC.md mục 5.6). */
export const getKnowledge = cache(async (): Promise<Knowledge[]> => {
  const { db, userId } = await scope();
  return await listKnowledge(db, userId);
});

/** Lĩnh vực chọn được khi thêm / sửa ghi chú. */
export const getKnowledgeFields = cache(async (): Promise<string[]> => {
  const { db, userId } = await scope();
  return listFieldNames(db, userId);
});

/** Lĩnh vực + số ghi chú gắn (trang Cài đặt). */
export async function getFieldsWithCounts() {
  const { db, userId } = await scope();
  return listFieldsWithCounts(db, userId);
}

export const getRecentDailyLogs = cache(async (): Promise<DailyLog[]> => {
  const { db, userId } = await scope();
  return await listRecentDailyLogs(db, userId);
});

export const getDailyLogsBetween = cache(async (start: string, end: string): Promise<DailyLog[]> => {
  const { db, userId } = await scope();
  return await listDailyLogsBetween(db, userId, start, end);
});

/** Mọi ngày có Daily Log, mới nhất trước (Journal). */
export const getAllDailyLogs = cache(async (): Promise<DailyLog[]> => {
  const { db, userId } = await scope();
  return await listAllDailyLogs(db, userId);
});

/** Hộp ý tưởng, mới nhất trước (SPEC.md mục 13.3). */
export const getIdeas = cache(async (): Promise<Idea[]> => {
  const { db, userId } = await scope();
  return await listIdeas(db, userId);
});

export const getHabits = cache(async (): Promise<Habit[]> => {
  const { db, userId } = await scope();
  return await listHabits(db, userId);
});

export const getGoals = cache(async (): Promise<Goal[]> => {
  const { db, userId } = await scope();
  return await listGoals(db, userId);
});

export const getReflections = cache(async (): Promise<Reflection[]> => {
  const { db, userId } = await scope();
  return await listReflections(db, userId);
});

/** Dự án chọn được khi thêm/sửa task: danh sách dự án của người dùng. */
export const getTaskProjects = cache(async (): Promise<string[]> => {
  const { db, userId } = await scope();
  return listProjectNames(db, userId);
});

export type { Profile } from "./account";

/**
 * Hồ sơ + đếm ngược của người đang đăng nhập. Thẻ đếm ngược: hạn trong Cài đặt; riêng user mặc định (Trung) chưa đặt thì
 * dùng `THESIS_DEADLINE` như trước (SPEC.md mục 3). Người khác chưa đặt hạn → không hiện thẻ.
 */
export const getProfile = cache(async () => {
  const { db, userId } = await scope();
  const p = (await getProfileRow(db, userId)) ?? { name: "", email: null, targetDate: null, targetLabel: "" };
  const fromEnv = userId === DEFAULT_USER_ID ? (process.env.THESIS_DEADLINE ?? null) : null;
  return {
    ...p,
    target: { date: p.targetDate ?? fromEnv, label: p.targetLabel.trim() || (p.targetDate === null && fromEnv ? "hạn nộp đồ án" : "hạn chót") },
  };
});

/** Dự án + số việc gắn (trang Cài đặt). */
export async function getProjectsWithCounts() {
  const { db, userId } = await scope();
  return listProjectsWithCounts(db, userId);
}
