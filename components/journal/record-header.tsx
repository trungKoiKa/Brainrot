"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const TABS = [
  { id: "journal", href: "/journal", label: "Nhật ký" },
  { id: "notes", href: "/knowledge", label: "Ghi chú" },
  { id: "ideas", href: "/journal?tab=ideas", label: "Ý tưởng" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Đầu trang chung của Ghi chép: ba tên trang chữ lớn, cũng là ba link thật nên Back và gửi link đều đúng chỗ. */
export function RecordHeader() {
  return (
    <Suspense fallback={<Tabs current={null} />}>
      <CurrentTabs />
    </Suspense>
  );
}

function CurrentTabs() {
  const pathname = usePathname();
  const ideas = useSearchParams().get("tab") === "ideas";
  const router = useRouter();
  // Link cũ /journal#y-tuong: phần sau dấu # không tới được server nên phải chuyển ở trình duyệt
  useEffect(() => {
    const follow = () => {
      if (window.location.hash === "#y-tuong") router.replace("/journal?tab=ideas");
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [router]);
  return <Tabs current={pathname.startsWith("/knowledge") ? "notes" : ideas ? "ideas" : "journal"} />;
}

function Tabs({ current }: { current: TabId | null }) {
  return (
    <nav aria-label="Ghi chép" className="mb-4 md:mb-7">
      {/* Điện thoại: cỡ chữ theo bề ngang màn để ba tên luôn vừa một hàng, kể cả 320px */}
      <ul className="display flex flex-wrap gap-x-[0.55em] text-[clamp(1.5rem,calc((100vw-2rem)/11.3),2.375rem)] md:text-[3.25rem]">
        {TABS.map((t) => {
          const on = t.id === current;
          const link = (
            <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center whitespace-nowrap transition-colors ${on ? "" : "text-input-border hover:text-foreground"}`}>
              {t.label}
            </Link>
          );
          return <li key={t.id}>{on ? <h1>{link}</h1> : link}</li>;
        })}
      </ul>
    </nav>
  );
}
