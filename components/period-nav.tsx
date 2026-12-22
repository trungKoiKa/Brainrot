// Thẻ chuyển cách xem và đầu trang theo kỳ (Thói quen, Mục tiêu, Việc theo tuần). Đều là link thật: Back chạy đúng, gửi link được.

import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { underline } from "@/components/text-tabs";

const tab = (on: boolean) =>
  `relative flex h-11 items-center justify-center px-3.5 transition-colors max-md:flex-1 max-md:px-0 max-md:text-[min(1.0625rem,5vw)] ${on ? `font-semibold ${underline} after:inset-x-0 md:after:inset-x-3.5` : "text-muted-foreground hover:text-foreground"}`;

export function LinkTabs({ label, items }: { label: string; items: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex max-md:w-full md:-mr-3.5">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.on ? "page" : undefined} className={tab(i.on)}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

const step = "flex size-11 shrink-0 items-center justify-center rounded-sm transition-colors hover:bg-accent-soft";

/** Tên trang chính là kỳ đang xem ("Tuần này", "Tháng 12"), kèm nút lùi / tới. */
export function PeriodHeader({
  page,
  title,
  word,
  prev,
  next,
  now,
  aside,
}: {
  /** Tên màn, chỉ cho trình đọc màn hình: thẻ đang mở trên gáy lịch đã nói với người nhìn */
  page: string;
  title: string;
  /** "tuần", "tháng"… */
  word: string;
  prev: string;
  next: string;
  /** Đường về kỳ hiện tại; null khi đang ở đó */
  now: string | null;
  aside?: React.ReactNode;
}) {
  return (
    <PageHeader
      title={
        <>
          <span className="sr-only">{page}: </span>
          {title}
        </>
      }
      aside={aside}
    >
      <nav aria-label={`Đổi ${word}`} className="flex shrink-0 items-center max-md:-mr-2.5">
        <Link href={prev} aria-label={`Xem ${word} trước`} className={step}>
          <ChevronLeftIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
        </Link>
        <Link href={next} aria-label={`Xem ${word} sau`} className={step}>
          <ChevronRightIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
        </Link>
      </nav>
      {now && (
        <Link href={now} className="flex h-11 items-center rounded-sm px-3 font-semibold text-primary hover:bg-accent-soft max-md:-ml-3 max-md:basis-full">
          Về {word === "năm" ? "năm nay" : `${word} này`}
        </Link>
      )}
    </PageHeader>
  );
}
