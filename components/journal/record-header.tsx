"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/journal", label: "Nhật ký" },
  { href: "/knowledge", label: "Ghi chú" },
] as const;

/** Đầu trang chung của Ghi chép: hai tên trang chữ lớn, cũng là hai link thật nên Back và gửi link đều đúng chỗ. */
export function RecordHeader() {
  return (
    <Suspense fallback={<Tabs current={null} />}>
      <CurrentTabs />
    </Suspense>
  );
}

function CurrentTabs() {
  return <Tabs current={usePathname()} />;
}

function Tabs({ current }: { current: string | null }) {
  return (
    <nav aria-label="Ghi chép" className="mb-4 md:mb-7">
      <ul className="display flex flex-wrap gap-x-[0.55em] text-[2.375rem] md:text-[3.25rem]">
        {TABS.map((t) => {
          const on = t.href === current;
          const link = (
            <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center whitespace-nowrap transition-colors ${on ? "" : "text-input-border hover:text-foreground"}`}>
              {t.label}
            </Link>
          );
          return <li key={t.href}>{on ? <h1>{link}</h1> : link}</li>;
        })}
      </ul>
    </nav>
  );
}
