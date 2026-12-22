import { describe, expect, it } from "vitest";
import { readQuickDate, sayDay } from "./quick-date";

const T = "2026-12-22"; // thứ Ba
const day = (s: string) => {
  const r = readQuickDate(s, T);
  return r ? [r.title, r.day ?? null, r.deadline ?? null] : null;
};

describe("đọc ngày trong tên việc", () => {
  it("ngày gần", () => {
    expect(day("nộp bài mai")).toEqual(["nộp bài", "2026-12-23", null]);
    expect(day("Mai nộp bài")).toEqual(["nộp bài", "2026-12-23", null]);
    expect(day("họp nhóm ngày mai")).toEqual(["họp nhóm", "2026-12-23", null]);
    expect(day("họp nhóm ngày kia")).toEqual(["họp nhóm", "2026-12-24", null]);
    expect(day("đi chợ hôm nay")).toEqual(["đi chợ", T, null]);
    expect(day("gọi mẹ 3 ngày nữa")).toEqual(["gọi mẹ", "2026-12-25", null]);
    expect(day("gọi mẹ 2 tuần nữa")).toEqual(["gọi mẹ", "2027-01-05", null]);
  });
  it("thứ trong tuần: luôn là ngày sắp tới", () => {
    expect(day("họp nhóm thứ 6")).toEqual(["họp nhóm", "2026-12-25", null]);
    expect(day("họp nhóm thứ sáu tới")).toEqual(["họp nhóm", "2026-12-25", null]);
    expect(day("họp nhóm thứ 6 tuần sau")).toEqual(["họp nhóm", "2027-01-01", null]);
    expect(day("họp nhóm thứ hai")).toEqual(["họp nhóm", "2026-12-28", null]);
    expect(day("họp nhóm thứ ba")).toEqual(["họp nhóm", "2026-12-29", null]);
    expect(day("đá bóng CN")).toEqual(["đá bóng", "2026-12-27", null]);
    expect(day("T5: nộp báo cáo")).toEqual(["nộp báo cáo", "2026-12-24", null]);
  });
  it("tuần, tháng, ngày cụ thể", () => {
    expect(day("dọn nhà cuối tuần")).toEqual(["dọn nhà", "2026-12-26", null]);
    expect(day("dọn nhà tuần sau")).toEqual(["dọn nhà", "2026-12-28", null]);
    expect(day("đóng tiền nhà cuối tháng")).toEqual(["đóng tiền nhà", "2026-12-31", null]);
    expect(day("khám răng 5/1")).toEqual(["khám răng", "2027-01-05", null]);
    expect(day("khám răng vào ngày 30/12")).toEqual(["khám răng", "2026-12-30", null]);
    expect(day("khám răng ngày 5")).toEqual(["khám răng", "2027-01-05", null]);
    expect(day("khám răng 14 tháng 2")).toEqual(["khám răng", "2027-02-14", null]);
    expect(day("khám răng 1/3/2027")).toEqual(["khám răng", "2027-03-01", null]);
  });
  it("hạn, và cả hai", () => {
    expect(day("nộp đồ án hạn 25/12")).toEqual(["nộp đồ án", null, "2026-12-25"]);
    expect(day("nộp đồ án trước thứ 6")).toEqual(["nộp đồ án", null, "2026-12-25"]);
    expect(day("làm slide mai hạn thứ 6")).toEqual(["làm slide", "2026-12-23", "2026-12-25"]);
    expect(day("làm slide deadline 25/12")).toEqual(["làm slide", null, "2026-12-25"]);
  });
  it("gõ không dấu", () => {
    expect(day("nop bai mai")).toEqual(["nop bai", "2026-12-23", null]);
    expect(day("hop nhom thu 6 tuan sau")).toEqual(["hop nhom", "2027-01-01", null]);
    expect(day("nop do an han 25/12")).toEqual(["nop do an", null, "2026-12-25"]);
  });
  it("không phải ngày thì để yên", () => {
    for (const s of ["gọi cho Mai", "sinh nhật chị Mai", "mua hoa mai", "mai", "thứ 6", "đọc 1/2 chương", "đọc 14/25", "1/2 chương", "học thu âm", "mua mai mối", "ở nhà tối mai mốt tính", "ngày 40", "làm việc", "khám răng 31/2", ""]) expect([s, day(s)]).toEqual([s, null]);
  });
  it("giữ lại buổi trong ngày", () => {
    // "tối mai": buổi còn nguyên trong tên, ngày vẫn đọc được
    expect(day("ăn tối với Lan tối mai")).toEqual(["ăn tối với Lan tối", "2026-12-23", null]);
  });
  it("nói ngày bằng lời", () => {
    expect([sayDay(T, T), sayDay("2026-12-23", T), sayDay("2026-12-25", T), sayDay("2027-01-03", T)]).toEqual(["hôm nay", "ngày mai", "thứ Sáu 25/12", "Chủ nhật 3/1/2027"]);
  });
});
