import { Suspense } from "react";
import type { Metadata } from "next";
import { Card } from "@/components/card";
import { Moon } from "@/components/moon";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Đăng nhập · Brainrot",
  description: "Brainrot giúp bạn biết hôm nay cần làm gì, giữ thói quen và tiến dần tới mục tiêu.",
};

type Search = Promise<{ next?: string; out?: string }>;

const POINTS = [
  { value: 0.25, title: "Việc hôm nay", text: "Mở ra là biết hôm nay cần làm gì." },
  { value: 0.6, title: "Thói quen", text: "Mỗi ngày làm được thì chạm một cái, trăng đầy dần." },
  { value: 1, title: "Mục tiêu", text: "Việc nhỏ mỗi ngày góp dần thành điều bạn muốn." },
];

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      {/* Điện thoại: giới thiệu → form → ba ý. Máy tính: chữ bên trái, form bên phải. */}
      <div className="grid w-full max-w-md gap-x-16 gap-y-8 lg:max-w-4xl lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-center">
        <header className="lg:self-end">
          <h1 className="font-heading text-[2rem] leading-10 font-semibold tracking-tight">Brainrot</h1>
          <p className="mt-3 max-w-[42ch] text-lg leading-7 text-pretty">Giúp bạn biết hôm nay cần làm gì, giữ thói quen và tiến dần tới mục tiêu.</p>
        </header>
        <Card title="Đăng nhập" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {/* Đọc ?next lúc request → bọc Suspense; vỏ trang vẫn dựng sẵn */}
          <Suspense fallback={<LoginForm next="" />}>
            <LoginWithNext searchParams={searchParams} />
          </Suspense>
          <p className="mt-5 text-[0.8125rem] text-pretty text-muted-foreground">Chưa có tài khoản? Nhờ người quản lý trang này tạo giúp bạn.</p>
        </Card>
        <ul className="flex flex-col gap-5 lg:self-start">
          {POINTS.map((p) => (
            <li key={p.title} className="flex items-start gap-4">
              <Moon value={p.value} size={40} />
              <div className="text-[0.9375rem]">
                <h2 className="font-semibold">{p.title}</h2>
                <p className="text-pretty text-muted-foreground">{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

async function LoginWithNext({ searchParams }: { searchParams: Search }) {
  const { next, out } = await searchParams;
  return (
    <>
      {out === "1" && (
        <p role="status" className="mb-4 text-[0.9375rem] text-muted-foreground">
          Bạn đã đăng xuất.
        </p>
      )}
      <LoginForm next={next ?? ""} />
    </>
  );
}
