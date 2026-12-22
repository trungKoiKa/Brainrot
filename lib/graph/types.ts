// Dữ liệu graph Brain (SPEC.md mục 5.7, 13.1) — dùng chung server (dựng) và client (vẽ).
import type { ItemRef } from "@/lib/links/types";

export type GraphNodeKind = "field" | "project" | "goal" | "habit" | "note" | "task";

export type GraphNode = {
  id: string;
  kind: GraphNodeKind;
  label: string;
  /** Bấm node mở ngăn chi tiết của đúng mục này */
  ref: ItemRef;
  /** Lĩnh vực — quyết định màu của node field/note */
  field?: string | null;
  /** Dự án — quyết định màu của node project/task */
  project?: string | null;
};

export type GraphLink = {
  source: string;
  target: string;
  /**
   * belongs: ghi chú → lĩnh vực, việc → dự án, việc → mục tiêu, mục tiêu → mục tiêu lớn hơn, mục tiêu → thói quen;
   * mention: hai mục "liên quan tới" nhau hoặc nhắc nhau bằng `[[Tên]]`
   */
  kind: "belongs" | "mention";
};

export type GraphData = {
  nodes: GraphNode[];
  links: GraphLink[];
  /** Danh sách của người dùng theo thứ tự ở Cài đặt (kể cả cụm trống) — quyết định màu và hàng chip chú thích */
  fields: string[];
  projects: string[];
};
