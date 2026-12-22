import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createNote, listKnowledge, updateNote } from "./db/knowledge";
import type { Db } from "./db/client";
import { DEFAULT_USER_ID } from "./db/schema";
import { createTestDb } from "./db/test-db";
import { NO_FIELD, cleanFieldName, cleanSourceUrl, filterNotes, noteDay, parseNote, parseNotePatch, sortNotes } from "./knowledge";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const form = (extra: Record<string, unknown> = {}) => ({ title: "YOLOv8 head", field: "", level: "", summary: "", source: "", learnedOn: "", related: "", ...extra });

describe("parseNote", () => {
  it("chỉ cần tên; không gửi mức hiểu thì không tự đặt; trường trống thành null", () => {
    expect(parseNote(form({ title: "  YOLOv8   head " }))).toEqual({
      ok: true,
      data: { title: "YOLOv8 head", field: null, summary: "", source: null, learnedOn: null, related: [] },
    });
  });

  it("xuống dòng kiểu Windows tính là một ký tự", () => {
    const long = Array.from({ length: 40 }, () => "a".repeat(49)).join("\r\n"); // 1999 ký tự khi đếm \n
    expect(parseNote(form({ summary: long })).ok).toBe(true);
  });

  it("sửa từng ô: chỉ trả lại trường có gửi, kiểm tra như khi thêm", () => {
    expect(parseNotePatch({ summary: " mới " })).toEqual({ ok: true, data: { summary: "mới" } });
    expect(parseNotePatch({ field: "" })).toEqual({ ok: true, data: { field: null } });
    expect(parseNotePatch({ title: " " }).ok).toBe(false);
    expect(parseNotePatch({ source: "javascript:alert(1)" }).ok).toBe(false);
    expect(parseNotePatch({}).ok).toBe(false);
  });

  it("từ chối tên rỗng, mức hiểu lạ, ngày sai dạng, id liên quan sai dạng", () => {
    expect(parseNote(form({ title: "   " })).ok).toBe(false);
    expect(parseNote(form({ level: "Siêu" })).ok).toBe(false);
    expect(parseNote(form({ learnedOn: "06/12/2026" })).ok).toBe(false);
    expect(parseNote(form({ related: "abc" })).ok).toBe(false);
    expect(parseNote(form({ summary: "x".repeat(2001) })).ok).toBe(false);
  });

  it("liên quan: tách dấu phẩy, bỏ trùng", () => {
    const r = parseNote(form({ related: `${A}, ${B},${A}` }));
    expect(r.ok && r.data.related).toEqual([A, B]);
  });
});

describe("cleanSourceUrl", () => {
  it("nhận http/https, trống → null", () => {
    expect(cleanSourceUrl("")).toBeNull();
    expect(cleanSourceUrl("https://arxiv.org/abs/1506.02640")).toBe("https://arxiv.org/abs/1506.02640");
  });
  it("từ chối scheme khác (javascript:, data:) và chuỗi không phải URL", () => {
    expect(cleanSourceUrl("javascript:alert(1)")).toHaveProperty("error");
    expect(cleanSourceUrl("data:text/html,x")).toHaveProperty("error");
    expect(cleanSourceUrl("arxiv.org")).toHaveProperty("error");
  });
});

describe("cleanFieldName", () => {
  it("gọn khoảng trắng; rỗng hoặc quá 40 ký tự thì lỗi", () => {
    expect(cleanFieldName("  Computer   Vision ")).toBe("Computer Vision");
    expect(cleanFieldName(" ")).toHaveProperty("error");
    expect(cleanFieldName("x".repeat(41))).toHaveProperty("error");
  });
});

describe("sortNotes / filterNotes", () => {
  const notes = [
    { title: "Đọc paper YOLO", summary: "", field: "Computer Vision", level: "Hiểu", learnedOn: "2026-11-01", createdTime: "2026-11-01T02:00:00Z" },
    { title: "MQTT QoS", summary: "giữ kết nối khi mất Wi-Fi", field: null, level: "Mới học", learnedOn: null, createdTime: "2026-11-05T02:00:00Z" },
    { title: "Chế độ ngủ ESP32", summary: "", field: "Nhúng", level: "Áp dụng được", learnedOn: "2026-11-03", createdTime: "2026-10-20T02:00:00Z" },
  ];

  it("ghi chú không có Ngày học xếp theo ngày tạo ở Việt Nam (0:00–6:59 không lùi về hôm trước)", () => {
    expect(noteDay({ learnedOn: null, createdTime: "2026-12-21T17:30:00.000Z" })).toBe("2026-12-22");
    expect(noteDay({ learnedOn: "2026-12-01", createdTime: "2026-12-21T17:30:00.000Z" })).toBe("2026-12-01");
  });

  it("mới nhất trước: theo Ngày học, không có thì ngày tạo", () => {
    expect(sortNotes(notes).map((n) => n.title)).toEqual(["MQTT QoS", "Chế độ ngủ ESP32", "Đọc paper YOLO"]);
  });

  it("lọc theo lĩnh vực (kể cả 'không có') và tìm không dấu trong tên + tóm tắt", () => {
    expect(filterNotes(notes, { field: "Nhúng", query: "" }).map((n) => n.title)).toEqual(["Chế độ ngủ ESP32"]);
    expect(filterNotes(notes, { field: NO_FIELD, query: "" }).map((n) => n.title)).toEqual(["MQTT QoS"]);
    expect(filterNotes(notes, { field: null, query: "doc" }).map((n) => n.title)).toEqual(["Đọc paper YOLO"]);
    expect(filterNotes(notes, { field: null, query: "mat wi-fi" }).map((n) => n.title)).toEqual(["MQTT QoS"]);
  });
});

describe("sửa ghi chú khi form không còn ô mức hiểu", () => {
  let db: Db;
  let close: () => Promise<void>;
  beforeAll(async () => {
    ({ db, close } = await createTestDb());
  }, 30_000);
  afterAll(() => close());
  const read = async (id: string) => (await listKnowledge(db, DEFAULT_USER_ID)).find((n) => n.id === id);

  it("sửa tên không đổi mức hiểu", async () => {
    const id = await createNote(db, DEFAULT_USER_ID, { title: "Cũ", field: null, level: "Áp dụng được", summary: "nội dung", source: null, learnedOn: "2026-12-01", related: [] });
    // Đúng những gì form sửa gửi: không có `level`
    const parsed = parseNote({ title: "Mới", field: "", summary: "nội dung", source: "", learnedOn: "2026-12-01", related: "" });
    if (!parsed.ok) throw new Error(parsed.error);
    await updateNote(db, DEFAULT_USER_ID, id, parsed.data);
    expect(await read(id)).toMatchObject({ title: "Mới", level: "Áp dụng được", summary: "nội dung", learnedOn: "2026-12-01" });
  });

  it("ghi chú mới không gửi mức hiểu vẫn tạo được", async () => {
    const parsed = parseNote({ title: "Vừa ghi", field: null, summary: null, source: null, learnedOn: null, related: null });
    if (!parsed.ok) throw new Error(parsed.error);
    expect(await read(await createNote(db, DEFAULT_USER_ID, parsed.data))).toMatchObject({ title: "Vừa ghi", level: "Mới học" });
  });
});
