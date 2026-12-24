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

/** Tên màn, rồi kỳ đang xem ("Tuần này", "Tháng 12") nằm giữa nút lùi và tới. */
export function PeriodHeader({
  page,
  title,
  word,
  prev,
  next,
  now,
  aside,
}: {
  page: string;
  title: string;
  /** "tuần", "tháng"… */
  word: string;
  prev: string;
  /** null: không có gì ở phía sau để xem (kỳ hiện tại) */
  next: string | null;
  /** Đường về kỳ hiện tại; null khi đang ở đó */
  now: string | null;
  aside?: React.ReactNode;
}) {
  return (
    <PageHeader title={page} aside={aside}>
      <nav aria-label={`Đổi ${word}`} className="flex min-w-0 flex-wrap items-center max-md:-ml-2.5 max-md:w-full md:ml-5">
        <Link href={prev} aria-label={`Xem ${word} trước`} className={step}>
          <ChevronLeftIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
        </Link>
        <h2 className="min-w-0 px-1 text-xl leading-tight font-semibold md:text-[1.4375rem]">{title}</h2>
        {next && (
          <Link href={next} aria-label={`Xem ${word} sau`} className={step}>
            <ChevronRightIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
          </Link>
        )}
        {now && (
          <Link href={now} className="flex h-11 items-center rounded-sm px-3 font-semibold text-primary hover:bg-accent-soft">
            Về {word === "năm" ? "năm nay" : `${word} này`}
          </Link>
        )}
      </nav>
    </PageHeader>
  );
}
