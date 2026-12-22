import "server-only";
import { todayVN } from "@/lib/date";
import { buildGraph } from "@/lib/graph/build";
import type { GraphData } from "@/lib/graph/types";
import { getGoals, getHabits, getKnowledge, getKnowledgeFields, getTaskProjects, getTasks } from "./data";

/** Dữ liệu graph Brain của người đang đăng nhập (SPEC.md mục 5.7). Quy tắc dựng nằm ở `lib/graph/build.ts`. */
export async function getBrainGraph(): Promise<GraphData> {
  const [notes, tasks, goals, habits, fields, projects] = await Promise.all([getKnowledge(), getTasks(), getGoals(), getHabits(), getKnowledgeFields(), getTaskProjects()]);
  return buildGraph({ notes, tasks, goals, habits, fields, projects, today: todayVN() });
}
