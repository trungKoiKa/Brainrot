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
  it("giờ đứng sau ngày thì ở lại trong tên", () => {
    expect(day("Họp nhóm mai 9h")).toEqual(["Họp nhóm 9h", "2026-12-23", null]);
    expect(day("Họp thứ 6 lúc 14:30")).toEqual(["Họp lúc 14:30", "2026-12-25", null]);
    expect(day("hop nhom mai 9 gio sang")).toEqual(["hop nhom 9 gio sang", "2026-12-23", null]);
    expect(day("họp 9h mai")).toEqual(["họp 9h", "2026-12-23", null]);
    expect(day("khám răng 28/12 9h30")).toEqual(["khám răng 9h30", "2026-12-28", null]);
    expect(day("mai 9h")).toEqual(null);
  });
  it("đầu, giữa, cuối tuần sau và tháng sau", () => {
    expect(day("họp lớp cuối tuần sau")).toEqual(["họp lớp", "2027-01-02", null]);
    expect(day("họp đầu tuần sau")).toEqual(["họp", "2026-12-28", null]);
    expect(day("họp giữa tuần tới")).toEqual(["họp", "2026-12-30", null]);
    expect(day("đóng học phí đầu tháng sau")).toEqual(["đóng học phí", "2027-01-01", null]);
    expect(day("đóng học phí cuối tháng sau")).toEqual(["đóng học phí", "2027-01-31", null]);
  });
  it("thứ mấy tuần này gồm cả hôm nay; đã qua thì không đoán", () => {
    expect(day("họp thứ ba tuần này")).toEqual(["họp", T, null]);
    expect(day("họp thứ hai tuần này")).toEqual(null);
  });
  it("nhiều ngày, thứ tự, ngày vừa qua: để nguyên chữ", () => {
    for (const s of ["xin nghỉ 28/12 đến 30/12", "xin nghỉ 28/12 - 30/12", "học thứ 2 và thứ 4", "kiểm tra lần thứ 2", "đọc chương thứ 3", "gọi mẹ 20/12", "nộp bài hạn 20/12"]) expect([s, day(s)]).toEqual([s, null]);
    expect(day("nộp bài thứ 6")).toEqual(["nộp bài", "2026-12-25", null]);
  });
  it("giữ lại buổi trong ngày", () => {
    // "tối mai": buổi còn nguyên trong tên, ngày vẫn đọc được
    expect(day("ăn tối với Lan tối mai")).toEqual(["ăn tối với Lan tối", "2026-12-23", null]);
  });
  it("nói ngày bằng lời", () => {
    expect([sayDay(T, T), sayDay("2026-12-23", T), sayDay("2026-12-25", T), sayDay("2027-01-03", T)]).toEqual(["hôm nay", "ngày mai", "thứ Sáu 25/12", "Chủ nhật 3/1/2027"]);
  });
});

describe("đọc việc lặp lại", () => {
  const again = (s: string) => {
    const r = readQuickDate(s, T);
    return r ? [r.title, r.repeat ?? null, r.day ?? null] : null;
  };
  it("mỗi ngày, mỗi thứ, mỗi tháng", () => {
    expect(again("uống thuốc mỗi ngày")).toEqual(["uống thuốc", "day", T]);
    expect(again("Hằng ngày tưới cây")).toEqual(["tưới cây", "day", T]);
    expect(again("đọc 20 trang mỗi ngày")).toEqual(["đọc 20 trang", "day", T]);
    expect(again("đổ rác mỗi thứ 6")).toEqual(["đổ rác", "week:5", "2026-12-25"]);
    expect(again("Mỗi chủ nhật gọi về nhà")).toEqual(["gọi về nhà", "week:0", "2026-12-27"]);
    expect(again("họp nhóm thứ hai hằng tuần")).toEqual(["họp nhóm", "week:1", "2026-12-28"]);
    expect(again("điểm danh các ngày trong tuần")).toEqual(["điểm danh", "weekdays", T]);
    expect(again("đóng tiền nhà ngày 5 hàng tháng")).toEqual(["đóng tiền nhà", "month:5", "2027-01-05"]);
    expect(again("chốt sổ cuối mỗi tháng")).toEqual(["chốt sổ", "month:31", "2026-12-31"]);
    expect(again("do rac moi thu 6")).toEqual(["do rac", "week:5", "2026-12-25"]);
  });
  it("mỗi tuần, mỗi tháng lấy theo ngày làm trong câu", () => {
    expect(again("nộp báo cáo mỗi tuần")).toEqual(["nộp báo cáo", "week:2", T]);
    expect(again("nộp báo cáo thứ 6 mỗi tuần")).toEqual(["nộp báo cáo", "week:5", "2026-12-25"]);
    expect(again("cắt tóc mai hằng tháng")).toEqual(["cắt tóc", "month:23", "2026-12-23"]);
  });
  it("không phải lặp lại thì để nguyên", () => {
    expect(again("tập gym 3 lần mỗi tuần")).toBeNull();
    expect(again("mỗi ngày")).toBeNull();
    expect(again("ghi chép mỗi ngày một ít")).toBeNull();
  });
});
