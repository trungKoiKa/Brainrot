"use client";

import { Button } from "@/components/ui/button";
import { useRef, useState } from "react";
import { format } from "date-fns";
import { vi } from "react-day-picker/locale";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDay } from "@/lib/date";

/** "2026-12-06" → Date lúc 0h giờ máy (chỉ dùng để tô ngày trên lịch, không đổi múi giờ). */
function toDate(day: string): Date | undefined {
  if (!day) return undefined;
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Ô chọn ngày: nút mở lịch trong popover (mẫu ReUI c-calendar-24). Dùng cho Hạn, Làm ngày nào, Ngày học.
 * Giá trị gửi đi dạng "YYYY-MM-DD" qua input ẩn, giống <input type="date">.
 */
export function DeadlineField({
  value,
  onChange,
  triggerClass,
  name = "deadline",
  label = "Hạn",
  valueLabel = label,
  marked = value,
}: {
  value: string;
  /** Ngày tô sẵn trên lịch khi nút không ghi ngày đó (việc đang ở "Mai") */
  marked?: string;
  onChange: (v: string) => void;
  triggerClass: string;
  /** Tên input ẩn gửi kèm form; null = form tự gửi giá trị */
  name?: string | null;
  /** Chữ trên nút khi chưa chọn ngày */
  label?: string;
  /** Chữ đứng trước ngày đã chọn ("Hạn: 25/12/2026"); "" = chỉ hiện ngày */
  valueLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={value} />}
      <PopoverTrigger
        render={
          // Nhãn đọc kèm ngày đã chọn (aria-label thay chữ hiển thị → phải tự ghép ngày vào)
          <button
            type="button"
            aria-label={value ? `${label}: ${formatDay(value)}` : label}
            className={`${triggerClass} inline-flex items-center gap-2`}
          />
        }
      >
        <span>{value ? `${valueLabel ? `${valueLabel}: ` : ""}${formatDay(value)}` : label}</span>
        <CalendarIcon aria-hidden="true" className="size-4 opacity-60" />
      </PopoverTrigger>
      <PopoverContent
        ref={box}
        align="start"
        className="w-auto p-0"
        aria-label={`Lịch: ${label}`}
        // Mở ra là đứng ở ngày đang chọn hoặc hôm nay (ngày duy nhất Tab tới được), mũi tên đi được ngay
        initialFocus={() => box.current?.querySelector<HTMLElement>('td button[tabindex="0"]') ?? true}
      >
        <Calendar
          mode="single"
          locale={vi}
          // "Th 2" của locale vi quá rộng cho ô 28px → "T2"…"CN"
          formatters={{ formatWeekdayName: (d) => (d.getDay() === 0 ? "CN" : `T${d.getDay() + 1}`), formatCaption: (d) => `Tháng ${d.getMonth() + 1}/${d.getFullYear()}` }}
          selected={toDate(marked)}
          defaultMonth={toDate(marked)}
          // Bấm lại đúng ngày đang chọn: giữ nguyên, muốn bỏ thì có nút riêng
          onSelect={(d) => pick(d ? format(d, "yyyy-MM-dd") : marked)}
        />
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => pick("")} className="mx-2.5 mb-2.5 self-start">
            Bỏ ngày này
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
