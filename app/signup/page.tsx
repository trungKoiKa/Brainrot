import { Suspense } from "react";
import type { Metadata } from "next";
import { SignUpScreen } from "./signup-screen";

export const metadata: Metadata = { title: "Tạo tài khoản" };

type Search = Promise<{ next?: string | string[] }>;

/** Đọc ?next lúc request → bọc Suspense; vỏ trang vẫn dựng sẵn */
export default function SignUpPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<SignUpScreen next="" />}>
      <WithNext searchParams={searchParams} />
    </Suspense>
  );
}

async function WithNext({ searchParams }: { searchParams: Search }) {
  const { next } = await searchParams;
  return <SignUpScreen next={typeof next === "string" ? next : ""} />;
}
