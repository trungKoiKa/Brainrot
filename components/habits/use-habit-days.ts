"use client";

import { useMemo, useRef, useState } from "react";
import { toggleHabitDayAction } from "@/app/actions/habits";
import { toggleHabit } from "@/lib/habits";
import { useOutbox, writeOrKeep } from "@/lib/outbox";
import { withHabitOps } from "@/lib/sync";

type Days = Record<string, string[]>;
type HabitRef = { id: string; name: string };
/** Một lần tích chưa thấy trong dữ liệu server; `saved`: server đã nhận, chờ trang tải lại. */
type Op = { day: string; name: string; on: boolean; n: number; saved: boolean };

const has = (days: Days, day: string, name: string) => (days[day] ?? []).includes(name);
const keyOf = (day: string, name: string) => `${day}|${name}`;

/**
 * Thói quen đã làm theo ngày, tích là thấy ngay. Mỗi lần tích chỉ gửi **một** thói quen của một ngày, nên không đụng tới
 * những gì vừa tích ở màn khác (bản cũ gửi cả danh sách của ngày). Màn hình = dữ liệu server + các lần tích đang chờ:
 * server gửi bản mới thì bản đó thắng, trừ những lần tích chưa lưu xong. Lỗi thì bỏ đúng lần tích đó và báo; mất mạng thì
 * lần tích nằm trong máy chờ gửi (lib/outbox.ts).
 */
export function useHabitDays(server: Days) {
  const outbox = useOutbox();
  const base = useMemo(() => withHabitOps(server, outbox), [server, outbox]);
  const [ops, setOps] = useState<Record<string, Op>>({});
  const [seen, setSeen] = useState(server);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const count = useRef(0);

  // Có bản server mới → các lần tích đã lưu nằm trong đó rồi. Lưu xong sau khi bản mới tới thì so giá trị để bỏ.
  const fresh = server !== seen;
  const list = Object.entries(ops);
  const kept = list.filter(([, o]) => !(o.saved && (fresh || has(server, o.day, o.name) === o.on)));
  if (fresh) setSeen(server);
  if (kept.length !== list.length) setOps(Object.fromEntries(kept));

  const days = kept.reduce<Days>((acc, [, o]) => ({ ...acc, [o.day]: toggleHabit(acc[o.day] ?? [], o.name, o.on) }), base);

  function toggle(day: string, habit: HabitRef, on: boolean) {
    const key = keyOf(day, habit.name);
    const n = ++count.current;
    setError(null);
    setOps((s) => ({ ...s, [key]: { day, name: habit.name, on, n, saved: false } }));
    // Xếp hàng: bấm hai lần liền trên một ô thì server nhận đúng thứ tự
    queue.current = queue.current.then(async () => {
      let message: string | null = null;
      let inBox = false;
      try {
        const res = await writeOrKeep({ k: "habit", id: habit.id, name: habit.name, day, on }, () => toggleHabitDayAction(day, habit.id, on));
        if (!res.ok) message = res.error;
        inBox = "kept" in res;
      } catch {
        message = "Mất kết nối, thử lại sau.";
      }
      if (message) setError(`Chưa lưu được “${habit.name}”. ${message}`);
      setOps((s) => {
        if (s[key]?.n !== n) return s; // đã có lần bấm mới hơn trên ô này
        const { [key]: op, ...rest } = s;
        return message || inBox ? rest : { ...rest, [key]: { ...op, saved: true } };
      });
    });
  }

  return { days, toggle, error, dismissError: () => setError(null) };
}
