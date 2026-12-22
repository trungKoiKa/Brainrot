"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { workdayVN } from "@/lib/date";
import { lunarText } from "@/lib/lunar";

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

/**
 * Tờ lịch của một ngày: tháng, số ngày thật to, thứ, ngày âm. Chủ nhật mực đỏ như lịch bloc.
 * Điện thoại: số bên trái, chữ bên phải. `children`: dòng thêm dưới ngày âm (đếm ngược).
 * Không truyền `day` (trang đăng nhập được dựng sẵn từ lúc build) thì lấy ngày ở trình duyệt, chừa sẵn chỗ để không giật.
 */
export function DayLeaf({ day: given, heading = false, children }: { day?: string; /** Ngày này là tên trang (h1) */ heading?: boolean; children?: ReactNode }) {
  const here = useSyncExternalStore(
    noSubscribe,
    () => workdayVN(),
    () => null,
  );
  const day = given ?? here;
  const [y, m, d] = day ? day.split("-").map(Number) : [0, 0, 0];
  const dow = day ? new Date(`${day}T00:00:00Z`).getUTCDay() : 1;
  const Name = heading ? "h1" : "p";
  return (
    <div className={`${dow === 0 ? "text-danger" : "text-primary"} grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4 lg:block ${day ? "" : "invisible"}`}>
      <Name className="sr-only">{`${WEEKDAYS[dow]}, ${d} tháng ${m} năm ${y}`}</Name>
      <p aria-hidden="true" className="display hidden justify-between text-[1.5625rem] leading-none font-bold lg:flex">
        <span>Tháng {m}</span>
        <span>{y}</span>
      </p>
      <p aria-hidden="true" className="num -ml-1 text-[10.25rem] leading-[0.74] tracking-[-0.012em] whitespace-nowrap lg:mt-4 lg:mb-6.5 lg:-ml-2.25 lg:text-[27.5rem]">
        {d}
      </p>
      <div className="min-w-0">
        <p aria-hidden="true" className="display text-[1.3125rem] leading-none font-bold lg:hidden">
          Tháng {m}
        </p>
        <p aria-hidden="true" className="display mt-1 text-[2.3125rem] leading-none lg:mt-0 lg:text-[3.75rem]">
          {WEEKDAYS[dow]}
        </p>
        <div className="mt-2 text-[0.9375rem] leading-snug text-foreground lg:mt-3 lg:text-[1.0625rem]">
          {day && <p>{lunarText(day)}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

const noSubscribe = () => () => {};
