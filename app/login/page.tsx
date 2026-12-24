import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Contact } from "@/components/contact";
import { signUpHref } from "@/lib/next-path";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

type Search = Promise<{ next?: string | string[]; out?: string | string[] }>;

/** Vì sao đang ở trang này (`?out=`) */
const OUT_MESSAGES = new Map<unknown, string>([
  ["1", "Bạn đã đăng xuất."],
  ["xoa", "Tài khoản của bạn đã được xoá."],
  ["doi", "Mật khẩu của tài khoản này vừa được đổi. Bạn đăng nhập lại bằng mật khẩu mới nhé."],
]);

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthShell
      title="Đăng nhập"
      other={
        <>
          Chưa có tài khoản?{" "}
          <Suspense fallback={<SignUpLink href="/signup" />}>
            <SignUpWithNext searchParams={searchParams} />
          </Suspense>
          <span className="block">
            <Contact before="Cần giúp thì viết cho" />
          </span>
        </>
      }
    >
      {/* Đọc ?next lúc request → bọc Suspense; vỏ trang vẫn dựng sẵn */}
      <Suspense fallback={<LoginForm next="" />}>
        <LoginWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

const SignUpLink = ({ href }: { href: string }) => (
  <Link href={href} className="inline-block py-2.5 font-semibold text-primary underline underline-offset-4">
    Tạo tài khoản
  </Link>
);

async function SignUpWithNext({ searchParams }: { searchParams: Search }) {
  return <SignUpLink href={signUpHref((await searchParams).next)} />;
}

async function LoginWithNext({ searchParams }: { searchParams: Search }) {
  const { next, out } = await searchParams;
  return (
    <>
      {OUT_MESSAGES.has(out) && (
        <p role="status" className="mb-4 text-muted-foreground">
          {OUT_MESSAGES.get(out)}
        </p>
      )}
      <LoginForm next={typeof next === "string" ? next : ""} />
    </>
  );
}
