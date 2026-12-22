import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { logInHref } from "@/lib/next-path";
import { SignUpForm } from "./signup-form";

export const metadata: Metadata = { title: "Tạo tài khoản" };

type Search = Promise<{ next?: string | string[] }>;

export default function SignUpPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthShell
      title="Tạo tài khoản"
      lead="Ghi việc, giữ thói quen, theo mục tiêu. Miễn phí."
      other={
        <>
          Đã có tài khoản?{" "}
          <Suspense fallback={<LogInLink href="/login" />}>
            <LogInWithNext searchParams={searchParams} />
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<SignUpForm next="" />}>
        <FormWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

const LogInLink = ({ href }: { href: string }) => (
  <Link href={href} className="inline-block py-2.5 font-semibold text-primary underline underline-offset-4">
    Đăng nhập
  </Link>
);

async function LogInWithNext({ searchParams }: { searchParams: Search }) {
  return <LogInLink href={logInHref((await searchParams).next)} />;
}

async function FormWithNext({ searchParams }: { searchParams: Search }) {
  const { next } = await searchParams;
  return <SignUpForm next={typeof next === "string" ? next : ""} />;
}
