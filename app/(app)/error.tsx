"use client"; // Error boundary phải là Client Component

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// Đọc database lỗi → trang này, thanh bên vẫn còn. h1 nhận focus nên trình đọc màn hình đọc ngay (rà soát A3).
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    console.error(error);
    heading.current?.focus();
  }, [error]);

  return (
    <div className="max-w-xl pt-6">
      <h1 ref={heading} tabIndex={-1} className="text-2xl leading-8 font-semibold tracking-tight outline-none md:text-[1.75rem] md:leading-9">
        Chưa tải được dữ liệu, thử lại sau ít phút
      </h1>
      <p className="mt-3 text-[0.9375rem] text-pretty text-muted-foreground">Có thể mạng đang chập chờn. Những gì bạn đã lưu vẫn còn nguyên.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={() => retry()}>Thử lại</Button>
        <Button variant="secondary" nativeButton={false} render={<Link href="/today" />}>
          Về Hôm nay
        </Button>
      </div>
    </div>
  );
}
