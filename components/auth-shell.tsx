import type { ReactNode } from "react";
import Link from "next/link";
import { DayLeaf } from "@/components/day-leaf";
import { ForgetSaved } from "@/components/offline";

/** Khung chung của Đăng nhập và Đăng ký: gáy lịch, tờ lịch hôm nay bên trái, form bên phải. */
export function AuthShell({ title, lead, children, other }: { title: string; /** Một câu nói app làm gì, cho người chưa biết */ lead?: string; children: ReactNode; other?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <ForgetSaved />
      <header className="bg-band text-on-band">
        <div className="mx-auto flex h-[3.125rem] max-w-[79rem] items-center px-4 md:h-15 md:px-8">
          <Link href="/" className="display text-[1.4375rem] md:pt-1 md:text-[1.625rem]">
            Brainrot
          </Link>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-[79rem] flex-1 content-start gap-x-18 gap-y-9 px-4 pt-6 pb-16 md:px-8 md:pt-12 lg:grid-cols-[27rem_minmax(0,1fr)]">
        <DayLeaf />
        <div className="max-w-[28.75rem] md:pt-1.5">
          <h1 className="display text-[2.375rem] md:text-[3.25rem]">{title}</h1>
          {lead && <p className="mt-2 text-pretty">{lead}</p>}
          <div className="mt-6">{children}</div>
          {other && <p className="mt-5">{other}</p>}
        </div>
      </main>
    </div>
  );
}
