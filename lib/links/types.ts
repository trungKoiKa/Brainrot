// Mục và liên kết giữa các mục (SPEC.md mục 13.1). Dùng chung server và client.
import { isDay, isId } from "@/lib/ids";

export const ITEM_KINDS = ["task", "goal", "note", "habit", "project", "field", "day", "name"] as const;
/** `name`: chỉ biết tên (từ `[[Tên]]`), server tìm ra mục thật. */
export type ItemKind = (typeof ITEM_KINDS)[number];
export type RealKind = Exclude<ItemKind, "name">;

/** Địa chỉ một mục, dùng ở `?xem=`: `task:<uuid>`, `day:2026-12-22`, `project:<tên>`, `name:<tên>`. */
export type ItemRef = `${ItemKind}:${string}`;

export const itemRef = (kind: ItemKind, id: string): ItemRef => `${kind}:${id}`;

const MAX_NAME = 300;

/** Đọc địa chỉ từ URL; sai loại hoặc sai dạng → null. Ngày phải có thật. */
export function parseRef(raw: unknown): { kind: ItemKind; id: string } | null {
  if (typeof raw !== "string") return null;
  const at = raw.indexOf(":");
  const kind = raw.slice(0, at) as ItemKind;
  const id = raw.slice(at + 1);
  if (at < 1 || !ITEM_KINDS.includes(kind)) return null;
  if (kind === "day") return isDay(id) ? { kind, id } : null;
  if (kind === "project" || kind === "field" || kind === "name") return id.trim() && id.length <= MAX_NAME ? { kind, id } : null;
  return isId(id) ? { kind, id } : null;
}

export const KIND_LABEL: Record<RealKind, string> = {
  task: "Việc",
  goal: "Mục tiêu",
  note: "Ghi chú",
  habit: "Thói quen",
  project: "Dự án",
  field: "Lĩnh vực",
  day: "Ngày",
};

/** Một dòng trong danh sách mục (tìm nhanh, "Nối với…"). `hint`: dòng phụ ngắn, vd. "Tuần 52", "Đồ án". */
export type IndexItem = { ref: ItemRef; kind: RealKind; title: string; hint?: string; done?: boolean };

/** Một dòng liên kết trong ngăn chi tiết. */
export type LinkRow = IndexItem & {
  /** Đoạn chữ có nhắc tới mục đang xem (mục "Được nhắc trong") */
  snippet?: string;
  /** Mở trang này thay vì ngăn chi tiết (vd. Nhìn lại của một kỳ, không phải một mục riêng) */
  href?: string;
};

export type ItemSection = { title: string; rows: LinkRow[] };
/** Chữ dài của mục (ghi chú việc, tóm tắt, Daily Log…), hiện bằng <MentionText>. */
export type ItemText = { label: string; text: string };
export type ItemFact = { label: string; value: string; ref?: ItemRef; tone?: "danger" };
