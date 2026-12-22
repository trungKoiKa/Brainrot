import { formatDay } from "@/lib/date";

/** Ngày ở lề nhỏ: "Hôm nay", "21/12", khác năm nay thì "21/12/2025". */
export const shortDay = (day: string, today: string) => (day === today ? "Hôm nay" : formatDay(day, day.slice(0, 4) === today.slice(0, 4)));
