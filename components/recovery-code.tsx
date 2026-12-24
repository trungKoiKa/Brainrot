"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Mã lấy lại mật khẩu, kèm cách giữ nó. `next`: có thì thêm nút đi tiếp vào app (sau khi tạo tài khoản, đặt lại mật khẩu). */
export function RecoveryCode({ code, email, next }: { code: string; /** Email của tài khoản, để kịp nhận ra gõ nhầm và ghi vào file */ email?: string; next?: string }) {
  const [note, setNote] = useState("");
  const [kept, setKept] = useState(false);
  /** Bấm đi tiếp mà chưa giữ mã: nhắc một lần, lần sau thì cho đi */
  const [warned, setWarned] = useState(false);

  function download() {
    const text = ["Mã lấy lại mật khẩu Brainrot", "", ...(email ? [`Email: ${email}`] : []), `Mã: ${code}`, "", `Quên mật khẩu thì mở ${location.origin}/forgot rồi nhập email và mã này.`, "Đổi mật khẩu thì mã này hết dùng được. Đừng đưa mã cho ai.", ""].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    link.download = "brainrot-ma-lay-lai-mat-khau.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setNote("Đã tải về.");
    setKept(true);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setNote("Đã chép.");
      setKept(true);
    } catch {
      setNote("Chưa chép được, bạn bôi đen mã rồi chép tay nhé.");
    }
  }

  return (
    <div>
      {email && <p className="mb-4 break-words">Tài khoản: <span className="font-semibold">{email}</span></p>}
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
        <div className="mt-7">
          {warned && !kept && (
            <p role="alert" className="mb-3 text-pretty">
              Bạn chưa tải hay chép mã. Quên mật khẩu mà không có mã thì không tự vào lại được.
            </p>
          )}
          {kept || warned ? (
            <Button nativeButton={false} render={<Link href={next} />} className="h-13.5 w-full">
              {kept ? "Vào Brainrot" : "Vẫn vào, lưu mã sau"}
            </Button>
          ) : (
            <Button type="button" onClick={() => setWarned(true)} className="h-13.5 w-full">
              Vào Brainrot
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
