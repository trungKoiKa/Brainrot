// Đọc ngày viết bằng lời trong tên việc: "nộp bài thứ 6", "mai gọi cho mẹ", "làm slide hạn 25/12" (SPEC.md mục 5.2). Hàm thuần.
import { addDays, daysBetween, mondayOf } from "./date";
import { firstRepeat, monthlyOn, weeklyOn } from "./repeat";

export type QuickDate = {
  /** Tên việc sau khi bỏ phần chỉ ngày */
  title: string;
  /** Ngày làm; undefined = không nhắc tới */
  day?: string;
  /** Hạn, khi có chữ "hạn" hoặc "trước" đứng trước ngày */
  deadline?: string;
  /** Lặp lại: "mỗi thứ 6", "hằng tháng" (lib/repeat.ts) */
  repeat?: string;
};

// Có dấu trước, không dấu sau. Không dấu chỉ dùng khi cả câu không có dấu nào, để "tôi mai" không lẫn với chữ khác.
const WEEKDAY: [accented: string, plain: string, offset: number][] = [
  ["thứ\\s?(?:2|hai)|t2", "thu\\s?(?:2|hai)|t2", 0],
  ["thứ\\s?(?:3|ba)|t3", "thu\\s?(?:3|ba)|t3", 1],
  ["thứ\\s?(?:4|tư)|t4", "thu\\s?(?:4|tu)|t4", 2],
  ["thứ\\s?(?:5|năm)|t5", "thu\\s?(?:5|nam)|t5", 3],
  ["thứ\\s?(?:6|sáu)|t6", "thu\\s?(?:6|sau)|t6", 4],
  ["thứ\\s?(?:7|bảy|bẩy)|t7", "thu\\s?(?:7|bay)|t7", 5],
  ["chủ\\s?nhật|cn", "chu\\s?nhat|cn", 6],
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Ngày không ghi năm mà mới qua chừng này ngày thì là chuyện vừa rồi, không phải năm sau */
const JUST_PAST = 60;

/** Ngày d/m (và năm) có thật; không ghi năm mà đã qua lâu thì là năm sau, mới qua thì không đọc. */
function calendarDay(d: number, m: number, y: number | null, today: string): string | null {
  const build = (year: number) => {
    const s = `${year}-${pad(m)}-${pad(d)}`;
    const t = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(t.getTime()) && t.getUTCMonth() + 1 === m && t.getUTCDate() === d ? s : null;
  };
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (y !== null) return build(y < 100 ? 2000 + y : y);
  const year = Number(today.slice(0, 4));
  const here = build(year);
  if (here && here >= today) return here;
  return here && daysBetween(here, today) <= JUST_PAST ? null : build(year + 1);
}

const lastDay = (today: string) => addDays(`${addDays(`${today.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1);

type Rule = { re: string; plain: string | null; read: (m: RegExpMatchArray, today: string) => string | null; /** Chỉ nhận ở cuối câu: đứng đầu thì dễ là chuyện khác ("1/2 chương") */ endOnly?: boolean };

const num = (s: string) => Number(s);
const RULES: Rule[] = [
  { re: "(?:ngày\\s)?(\\d{1,2})\\s?/\\s?(\\d{1,2})(?:\\s?/\\s?(\\d{4}|\\d{2}))?", plain: "(?:ngay\\s)?(\\d{1,2})\\s?/\\s?(\\d{1,2})(?:\\s?/\\s?(\\d{4}|\\d{2}))?", read: (m, t) => calendarDay(num(m[1]), num(m[2]), m[3] ? num(m[3]) : null, t), endOnly: true },
  { re: "(?:ngày\\s)?(\\d{1,2})\\stháng\\s(\\d{1,2})", plain: "(?:ngay\\s)?(\\d{1,2})\\sthang\\s(\\d{1,2})", read: (m, t) => calendarDay(num(m[1]), num(m[2]), null, t) },
  {
    re: "ngày\\s(\\d{1,2})",
    plain: "ngay\\s(\\d{1,2})",
    read: (m, t) => {
      // Ngày 30 mà tháng này không có hoặc đã qua thì tìm ở các tháng sau
      const [y, mo] = t.split("-").map(Number);
      for (let i = 0; i < 3; i++) {
        const month = ((mo - 1 + i) % 12) + 1;
        const found = calendarDay(num(m[1]), month, y + Math.floor((mo - 1 + i) / 12), t);
        if (found && found >= t) return found;
      }
      return null;
    },
  },
  { re: "(\\d{1,2})\\s(ngày|tuần)\\snữa", plain: "(\\d{1,2})\\s(ngay|tuan)\\snua", read: (m, t) => addDays(t, num(m[1]) * (m[2][0] === "t" ? 7 : 1)) },
  ...WEEKDAY.map(
    ([re, plain, offset]): Rule => ({
      re: `(?:${re})(\\s(?:tuần\\s(?:sau|tới)|tuần\\snày|tới|này))?`,
      plain: `(?:${plain})(\\s(?:tuan\\s(?:sau|toi)|tuan\\snay|toi|nay))?`,
      read: (m, t) => {
        const which = (m[1] ?? "").trim();
        const inWeek = addDays(mondayOf(t), offset);
        if (/^(tuần|tuan)\s(sau|tới|toi)$/i.test(which)) return addDays(inWeek, 7);
        if (/^(tuần|tuan)\s(này|nay)$/i.test(which)) return inWeek >= t ? inWeek : null;
        return inWeek > t ? inWeek : addDays(inWeek, 7);
      },
    }),
  ),
  { re: "hôm\\snay", plain: "hom\\snay", read: (_, t) => t },
  { re: "(?:ngày\\s)?mai", plain: "(?:ngay\\s)?mai", read: (_, t) => addDays(t, 1) },
  { re: "ngày\\skia|ngày\\smốt|mốt", plain: "ngay\\skia", read: (_, t) => addDays(t, 2) },
  { re: "(đầu|giữa|cuối)\\stuần\\s(?:sau|tới)", plain: "(dau|giua|cuoi)\\stuan\\s(?:sau|toi)", read: (m, t) => addDays(mondayOf(t), 7 + ({ đ: 0, d: 0, g: 2, c: 5 }[m[1][0].toLowerCase()] ?? 0)) },
  { re: "(đầu|cuối)\\stháng\\s(?:sau|tới)", plain: "(dau|cuoi)\\sthang\\s(?:sau|toi)", read: (m, t) => (/^c/i.test(m[1]) ? lastDay(addDays(lastDay(t), 1)) : addDays(lastDay(t), 1)) },
  { re: "cuối\\stuần(?:\\snày)?", plain: "cuoi\\stuan(?:\\snay)?", read: (_, t) => (addDays(mondayOf(t), 6) === t ? t : addDays(mondayOf(t), 5)) },
  { re: "tuần\\s(?:sau|tới)", plain: "tuan\\s(?:sau|toi)", read: (_, t) => addDays(mondayOf(t), 7) },
  { re: "cuối\\stháng(?:\\snày)?", plain: "cuoi\\sthang(?:\\snay)?", read: (_, t) => lastDay(t) },
];

/** "chị Mai", "hoa mai": đây là tên, không phải ngày mai. */
const NAME_BEFORE = /(?:^|\s)(?:anh|chị|chi|em|bạn|ban|cô|co|chú|chu|bác|bac|bà|ba|ông|ong|thầy|thay|bé|be|hoa|cây|cay|cành|canh|mai|tên|ten|cho|của|cua|với|voi|gặp|gap)$/i;

/** "lần thứ 2", "chương thứ 3": thứ tự, không phải thứ trong tuần. */
const ORDER_BEFORE = /(?:^|\s)(?:lần|lan|tập|tap|chương|chuong|hạng|hang|vòng|vong|người|nguoi|quyển|quyen|cuốn|cuon|buổi|buoi|tuần|tuan|tháng|thang|năm|nam|con|đời|doi)$/i;
/** "28/12 đến 30/12", "thứ 2 và thứ 4": nhiều ngày, đọc một ngày thì sai nghĩa. */
const RANGE_BEFORE = /(?:^|[\s\d])(?:đến|den|tới|toi|và|va|hoặc|hoac|hay|-|–)\s*$/i;

/** Giờ viết sau ngày: "mai 9h", "thứ 6 lúc 14:30". Giờ ở lại trong tên việc. */
const TIME = "(?<time>\\s(?:(?:lúc|luc)\\s)?\\d{1,2}(?:h(?:\\d{2})?|:\\d{2}|\\s?(?:giờ|gio)(?:\\s(?:\\d{1,2}|rưỡi|ruoi))?)(?:\\s(?:sáng|sang|trưa|trua|chiều|chieu|tối|toi))?)?";

/** "mai 9h": bỏ ngày đi thì chỉ còn giờ, chưa có tên việc */
const ONLY_TIME = new RegExp(`^${TIME.slice(0, -1)}$`, "iu");

const DUE = { accented: "(?:hạn(?:\\schót|\\snộp)?|trước)\\s", plain: "(?:han(?:\\schot|\\snop)?|truoc|deadline)\\s" };
const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s,:;–-]+|[\s,:;–-]+$/g, "");

/** Bỏ một cụm ngày ở cuối (ưu tiên) hoặc ở đầu câu. */
function takeOne(text: string, today: string, plainText: boolean): { rest: string; day: string; due: boolean } | null {
  for (const at of ["end", "start"] as const) {
    for (const rule of RULES) {
      const body = plainText ? rule.plain : rule.re;
      if (!body || (at === "start" && rule.endOnly)) continue;
      const due = `(?:${plainText ? DUE.plain : `${DUE.accented}|deadline\\s`})`;
      const re = at === "end" ? new RegExp(`(?:^|[\\s,])(?<due>${due})?(?:vào\\s|vao\\s)?(?<when>${body})${TIME}$`, "iu") : new RegExp(`^(?<due>${due})?(?<when>${body})(?=[\\s,:])`, "iu");
      const m = text.match(re);
      if (!m) continue;
      const rest = at === "end" ? text.slice(0, m.index) : text.slice(m[0].length);
      const word = m.groups!.when;
      if (/^mai$/i.test(word) && at === "end" && !m.groups!.due && (NAME_BEFORE.test(rest) || (word === "Mai" && rest.trim() !== ""))) continue;
      if (at === "end" && (RANGE_BEFORE.test(rest) || (/^th[ứu]\s?\S+$/i.test(word) && ORDER_BEFORE.test(rest)))) return null;
      // Các nhóm có tên cũng chiếm số thứ tự: đọc lại riêng phần ngày để số nhóm khớp với luật
      const day = rule.read(word.match(new RegExp(`^(?:${body})$`, "iu"))!, today);
      if (day) return { rest: clean(`${rest}${m.groups!.time ?? ""}`), day, due: !!m.groups!.due };
    }
  }
  return null;
}

type RepeatRule = { re: string; plain: string; read: (m: RegExpMatchArray) => string };
const EVERY = ["(?:mỗi|hằng|hàng)", "(?:moi|hang)"];
/** "week", "month" chưa có ngày neo: lấy theo ngày làm. */
const REPEATS: RepeatRule[] = [
  { re: "(?:mỗi|các)\\sngày\\strong\\stuần", plain: "(?:moi|cac)\\sngay\\strong\\stuan", read: () => "weekdays" },
  { re: `ngày\\s([1-9]|[12]\\d|3[01])\\s${EVERY[0]}\\stháng`, plain: `ngay\\s([1-9]|[12]\\d|3[01])\\s${EVERY[1]}\\sthang`, read: (m) => `month:${Number(m[1])}` },
  { re: `cuối\\s${EVERY[0]}\\stháng|${EVERY[0]}\\scuối\\stháng`, plain: `cuoi\\s${EVERY[1]}\\sthang|${EVERY[1]}\\scuoi\\sthang`, read: () => "month:31" },
  ...WEEKDAY.map(([re, plain, offset]): RepeatRule => ({
    re: `${EVERY[0]}\\s(?:${re})|(?:${re})\\s${EVERY[0]}\\stuần`,
    plain: `${EVERY[1]}\\s(?:${plain})|(?:${plain})\\s${EVERY[1]}\\stuan`,
    read: () => `week:${(offset + 1) % 7}`,
  })),
  { re: `${EVERY[0]}\\sngày`, plain: `${EVERY[1]}\\sngay`, read: () => "day" },
  { re: `${EVERY[0]}\\stuần`, plain: `${EVERY[1]}\\stuan`, read: () => "week" },
  { re: `${EVERY[0]}\\stháng`, plain: `${EVERY[1]}\\sthang`, read: () => "month" },
];

/** Bỏ cụm lặp lại ở cuối (ưu tiên) hoặc ở đầu câu. "3 lần mỗi tuần" không phải một ngày cụ thể nên giữ nguyên chữ. */
function takeRepeat(text: string, plainText: boolean): { rest: string; repeat: string } | null {
  for (const at of ["end", "start"] as const) {
    for (const rule of REPEATS) {
      const body = plainText ? rule.plain : rule.re;
      const m = text.match(at === "end" ? new RegExp(`(?:^|[\\s,])(?:vào\\s|vao\\s)?(?<when>${body})$`, "iu") : new RegExp(`^(?<when>${body})(?=[\\s,:])`, "iu"));
      if (!m) continue;
      const rest = clean(at === "end" ? text.slice(0, m.index) : text.slice(m[0].length));
      if (!rest || (at === "end" && /\d+\s(?:lần|lan|buổi|buoi|ngày|ngay)$/i.test(rest))) continue;
      return { rest, repeat: rule.read(m.groups!.when.match(new RegExp(`^(?:${body})$`, "iu"))!) };
    }
  }
  return null;
}

/** Tách ngày làm, hạn và lặp lại khỏi tên việc. Không nhắc ngày nào, hoặc bỏ đi thì chẳng còn tên, thì trả null. */
export function readQuickDate(text: string, today: string): QuickDate | null {
  let rest = clean(text.normalize("NFC"));
  const plainText = !/[^\x00-\x7f]/.test(rest);
  const out: QuickDate = { title: rest };
  const again = takeRepeat(rest, plainText);
  if (again) rest = again.rest;
  for (let i = 0; i < 2; i++) {
    const hit = takeOne(rest, today, plainText);
    if (!hit || !hit.rest || ONLY_TIME.test(` ${hit.rest}`) || (hit.due ? out.deadline : out.day)) break;
    rest = hit.rest;
    if (hit.due) out.deadline = hit.day;
    else out.day = hit.day;
  }
  if (again) {
    const near = out.day ?? today;
    out.repeat = again.repeat === "week" ? weeklyOn(near) : again.repeat === "month" ? monthlyOn(near) : again.repeat;
    out.day ??= firstRepeat(out.repeat, today);
  }
  if (!out.day && !out.deadline) return null;
  return { ...out, title: rest };
}

const NAMES = ["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];

/** Ngày nói bằng lời: "hôm nay", "ngày mai", "thứ Sáu 25/12". */
export function sayDay(day: string, today: string): string {
  if (day === today) return "hôm nay";
  if (day === addDays(today, 1)) return "ngày mai";
  const [y, m, d] = day.split("-").map(Number);
  return `${NAMES[new Date(`${day}T00:00:00Z`).getUTCDay()]} ${d}/${m}${day.slice(0, 4) === today.slice(0, 4) ? "" : `/${y}`}`;
}
