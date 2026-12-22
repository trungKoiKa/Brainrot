// Trang giới thiệu cho người chưa đăng nhập (SPEC.md mục 14). Đã đăng nhập thì proxy.ts đưa thẳng tới Hôm nay.

import type { Metadata } from "next";
import Link from "next/link";
import { DayLeaf } from "@/components/day-leaf";
import { DatePhrases, TryIt } from "@/components/landing/try-it";
import { TODAY_GRID } from "@/components/today/today-skeleton";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: { absolute: "Brainrot: mỗi ngày một tờ lịch, trên đó là việc phải làm" },
  alternates: { canonical: "/" },
};

const WRAP = "mx-auto w-full max-w-[79rem] px-4 md:px-8";
/** Số ngày làm được trong từng tháng: con số càng nhiều ngày càng to, như trang Thói quen */
const YEAR = [12, 15, 9, 18, 21, 17, 22, 19, 24, 20, 26, 14];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-band text-on-band">
        <div className={`${WRAP} flex h-[3.125rem] items-center md:h-15`}>
          <p className="display text-[1.4375rem] md:pt-1 md:text-[1.625rem]">Brainrot</p>
          <Link href="/login" className="-mr-3 ml-auto flex h-11 items-center rounded-sm px-3 font-medium transition-colors hover:bg-band-hover md:mt-1">
            Đăng nhập
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div className={`${WRAP} ${TODAY_GRID} pt-6 pb-20 md:pt-12 md:pb-28`}>
          <DayLeaf />
          <div className="min-w-0 max-lg:mt-9">
            <h1 className="display text-[2.5rem] text-balance md:text-[3.75rem]">Mỗi ngày một tờ lịch, trên đó là việc phải làm</h1>
            <p className="mt-4 mb-8 max-w-[38rem] text-[1.1875rem] text-pretty">Việc, thói quen, mục tiêu và nhật ký của bạn nằm chung một chỗ. Mở ra là biết hôm nay làm gì.</p>
            <TryIt />
          </div>
        </div>

        <Feature title="Gõ như đang nói" text="Viết ngày ngay trong câu, có dấu hay không dấu đều được. Không phải mở lịch ra chọn.">
          <DatePhrases />
        </Feature>

        <Feature title="Lỡ một ngày không sao" text="Brainrot đếm những ngày bạn đã làm, không bắt giữ chuỗi. Tháng nào chăm thì con số tháng đó to lên.">
          <div role="img" aria-label="Đọc sách 20 phút: 217 ngày trong năm, chia theo 12 tháng" className="border-y border-line py-6">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-semibold">Đọc sách 20 phút</span>
              <span className="text-primary">
                <span className="num text-[1.75rem]">{YEAR.reduce((a, b) => a + b)}</span> ngày
              </span>
            </p>
            <ol className="mt-6 grid grid-cols-6 items-end gap-y-6 md:grid-cols-12">
              {YEAR.map((n, i) => (
                <li key={i} className="flex flex-col items-center gap-2.5">
                  <span className="num" style={{ fontSize: `${(1 + (n / 26) * 1.6).toFixed(2)}rem` }}>
                    {n}
                  </span>
                  <span className="text-[0.9375rem] text-muted-foreground">Th {i + 1}</span>
                </li>
              ))}
            </ol>
          </div>
        </Feature>

        <Feature title="Việc nhỏ đẩy mục tiêu lớn" text="Gắn việc vào mục tiêu tuần, tháng, quý hay năm. Tích một việc là mục tiêu tiến thêm một bước.">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-7 border-y border-line py-6 md:gap-x-10">
            <p className="num text-[4.5rem] text-primary md:text-[6.5rem]">
              2<span className="ml-[0.08em] font-sans text-[0.4em] font-semibold tracking-normal">/3</span>
            </p>
            <div>
              <p className="text-[1.3125rem] font-semibold">Thi được IELTS 6.5</p>
              <p className="mt-1 text-[0.9375rem] text-muted-foreground">Quý 1</p>
              <ul className="mt-3">
                {["Đăng ký lịch thi", "Làm xong 4 đề Cambridge", "Viết 10 bài Task 2"].map((t, i) => (
                  <li key={t} className={`border-t border-line py-2.5 ${i < 2 ? "text-muted-foreground line-through" : ""}`}>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Feature>

        <Feature title="Dữ liệu là của bạn" text="Không quảng cáo, không mã theo dõi. Tải về mọi thứ hoặc xoá tài khoản bất cứ lúc nào, ngay trong Cài đặt.">
          <p className="border-y border-line py-5">
            Chạy trên trình duyệt, cài được lên màn hình chính của điện thoại và máy tính.{" "}
            <Link href="/privacy" className="font-semibold text-primary underline underline-offset-4">
              Brainrot lưu những gì
            </Link>
          </p>
        </Feature>
      </main>

      <footer className="mt-10 bg-band text-on-band">
        <div className={`${WRAP} pt-14 pb-10 md:pt-20`}>
          <p className="display max-w-[14ch] text-[2.75rem] text-balance md:text-[5rem]">Tờ đầu tiên là hôm nay</p>
          <Button className="mt-8 h-13.5 bg-on-band px-7 text-band hover:bg-band-soft max-md:w-full" nativeButton={false} render={<Link href="/signup" />}>
            Tạo tài khoản
          </Button>
          <p className="mt-14 flex flex-wrap gap-x-6">
            <Link href="/login" className="py-2.5 underline underline-offset-4">
              Đăng nhập
            </Link>
            <Link href="/privacy" className="py-2.5 underline underline-offset-4">
              Quyền riêng tư
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

/** Một điều app làm được: lời ở trái, chính thứ đó ở phải. */
function Feature({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className={`${WRAP} grid gap-x-18 gap-y-7 pb-20 md:pb-28 lg:grid-cols-[27rem_minmax(0,1fr)]`}>
      <div>
        <h2 className="display text-[2.125rem] text-balance md:text-[2.75rem]">{title}</h2>
        <p className="mt-3 max-w-[27rem] text-pretty">{text}</p>
      </div>
      <div className="min-w-0 lg:pt-2.5">{children}</div>
    </section>
  );
}
