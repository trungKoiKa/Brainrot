// Nhắc mỗi ngày. Bằng thông báo: giờ được chọn ở đây, gửi ở lib/push.ts. Bằng chính ứng dụng Lịch của người dùng (SPEC.md mục 5.5): một sự kiện lặp hằng ngày kèm chuông, dạng file .ics.
// Cách dùng Lịch không cần xin quyền, không gửi gì cho dịch vụ nào.
import { TIME_ZONE } from "./date";

/** Giờ nhắc bằng thông báo, trùng lịch chạy trong vercel.json */
export const FIRST_HOUR = 5;
export const LAST_HOUR = 23;
export const isHour = (h: unknown): h is number => Number.isInteger(h) && (h as number) >= FIRST_HOUR && (h as number) <= LAST_HOUR;

export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Dấu phẩy, chấm phẩy, gạch chéo ngược phải thoát theo RFC 5545. */
const escape = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");

/** `day`: ngày đầu tiên được nhắc; `at`: "21:00" giờ Việt Nam; `url`: trang mở khi bấm. */
export function dailyReminderIcs({ title, at, day, url, uid, stamp }: { title: string; at: string; day: string; url: string; uid: string; stamp: Date }): string {
  if (!isTime(at)) throw new Error("Giờ không hợp lệ");
  const start = `${day.replaceAll("-", "")}T${at.replace(":", "")}00`;
  const utc = stamp.toISOString().replace(/[-:]|\.\d+/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Brainrot//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    `TZID:${TIME_ZONE}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0700",
    "TZOFFSETTO:+0700",
    "TZNAME:+07",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${utc}`,
    `DTSTART;TZID=${TIME_ZONE}:${start}`,
    "DURATION:PT10M",
    "RRULE:FREQ=DAILY",
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(url)}`,
    `URL:${url}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(title)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
