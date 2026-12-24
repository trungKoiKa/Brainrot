"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { PasswordInput } from "@/components/password-input";
import { RecoveryCode } from "@/components/recovery-code";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { HOME_PATH, logInHref } from "@/lib/next-path";
import { reach } from "@/lib/reach";
import { signUp, type SignUpState } from "./actions";

export function SignUpScreen({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignUpState, FormData>((prev, form) => reach(() => signUp(prev, form)), {});
  // Giữ mật khẩu đã gõ khi chỉ sai email: form tự xoá ô không kiểm soát sau mỗi lần gửi
  const [password, setPassword] = useState("");
  useEffect(() => {
    if (state.emailError || state.passwordError) document.getElementById(state.emailError ? "email" : "password")?.focus();
  }, [state]);

  if (state.code) {
    return (
      <AuthShell title="Lưu mã này" lead="Quên mật khẩu thì chỉ mã này mở lại được tài khoản. Muốn xem lại thì vào Cài đặt.">
        <RecoveryCode code={state.code} email={state.email} next={state.next ?? HOME_PATH} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Tạo tài khoản"
      lead="Ghi việc, giữ thói quen, theo mục tiêu. Miễn phí."
      other={
        <>
          Đã có tài khoản?{" "}
          <Link href={logInHref(next)} className="inline-block py-2.5 font-semibold text-primary underline underline-offset-4">
            Đăng nhập
          </Link>
        </>
      }
    >
      {/* noValidate: lỗi do server trả về bằng tiếng Việt, hiện dưới từng ô, thay bong bóng của trình duyệt */}
      <form action={action} noValidate>
        <input type="hidden" name="next" value={next} />
        {/* Ô bẫy cho chương trình tự điền; người dùng và trình đọc màn hình không gặp */}
        <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
          <input name="nickname" tabIndex={-1} autoComplete="off" />
        </div>
        <FieldGroup>
          <Field data-invalid={!!state.emailError}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input id="email" name="email" type="email" autoFocus autoComplete="email" defaultValue={state.email} aria-invalid={!!state.emailError} aria-describedby={state.emailError ? "email-error" : undefined} />
            {state.emailError && (
              <FieldError id="email-error">
                {state.emailError}{" "}
                {state.taken && (
                  <Link href={logInHref(next)} className="font-semibold underline underline-offset-4">
                    Đăng nhập
                  </Link>
                )}
              </FieldError>
            )}
          </Field>
          <Field data-invalid={!!state.passwordError}>
            <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
            <PasswordInput id="password" name="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!state.passwordError} aria-describedby="password-note" />
            {state.passwordError ? <FieldError id="password-note">{state.passwordError}</FieldError> : <FieldDescription id="password-note">Từ 8 ký tự.</FieldDescription>}
          </Field>
          {state.error && <FieldError>{state.error}</FieldError>}
          <Button type="submit" disabled={pending} className="h-13.5">
            {pending ? "Đang tạo…" : "Tạo tài khoản"}
          </Button>
        </FieldGroup>
      </form>
    </AuthShell>
  );
}
