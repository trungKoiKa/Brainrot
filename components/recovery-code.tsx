"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Mã lấy lại mật khẩu, kèm cách giữ nó. `next`: có thì thêm nút đi tiếp vào app (sau khi tạo tài khoản, đặt lại mật khẩu). */
export function RecoveryCode({ code, next }: { code: string; next?: string }) {
  const [note, setNote] = useState("");

  function download() {
    const text = ["Mã lấy lại mật khẩu Brainrot", "", code, "", `Quên mật khẩu thì mở ${location.origin}/forgot rồi nhập email và mã này.`, "Đổi mật khẩu thì mã này hết dùng được. Đừng đưa mã cho ai.", ""].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    link.download = "brainrot-ma-lay-lai-mat-khau.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setNote("Đã tải về.");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setNote("Đã chép.");
    } catch {
      setNote("Chưa chép được, bạn bôi đen mã rồi chép tay nhé.");
    }
  }

  return (
    <div>
      <p className="border-y border-line py-4 text-[min(1.5rem,6vw)] font-semibold tracking-wide whitespace-nowrap text-primary tabular-nums select-all">{code}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" onClick={download}>
          Tải về
        </Button>
        <Button type="button" variant="secondary" onClick={() => void copy()}>
          Sao chép
        </Button>
        <p role="status" className="px-2 text-muted-foreground">
          {note}
        </p>
      </div>
      {next && (
        <Button nativeButton={false} render={<Link href={next} />} className="mt-7 h-13.5 w-full">
          Vào Brainrot
        </Button>
      )}
    </div>
  );
}
