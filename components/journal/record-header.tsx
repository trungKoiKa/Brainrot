"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";

const TABS = [
  { id: "journal", href: "/journal", label: "Nhật ký" },
  { id: "notes", href: "/knowledge", label: "Ghi chú" },
  { id: "ideas", href: "/journal?tab=ideas", label: "Ý tưởng" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Đầu trang chung của Ghi chép: ba thẻ là ba link thật, nên Back và gửi link đều đúng thẻ. */
export function RecordHeader() {
  return (
    <>
      <PageHeader title="Ghi chép" subtitle="Nơi cất những gì đã qua, đã học và chợt nghĩ ra." />
      <Suspense fallback={<Tabs current={null} />}>
        <CurrentTabs />
      </Suspense>
    </>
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
    <nav aria-label="Các phần của Ghi chép" className="mb-6">
      <ul className="flex flex-wrap gap-1 text-[0.9375rem]">
        {TABS.map((t) => {
          const on = t.id === current;
          return (
            <li key={t.id}>
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-10 items-center rounded-full px-4 transition-colors max-md:min-h-11 ${
                  on ? "bg-selected font-semibold text-primary" : "font-medium text-muted-foreground hover:bg-selected/60 hover:text-foreground"
                }`}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
