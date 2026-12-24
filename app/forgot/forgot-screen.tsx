"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Contact } from "@/components/contact";
import { PasswordInput } from "@/components/password-input";
import { RecoveryCode } from "@/components/recovery-code";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { HOME_PATH } from "@/lib/next-path";
import { reach } from "@/lib/reach";
import { recover, type RecoverState } from "./actions";

export function ForgotScreen() {
  const [state, action, pending] = useActionState<RecoverState, FormData>((prev, form) => reach(() => recover(prev, form)), {});
  // Giữ mật khẩu mới đã gõ khi chỉ sai mã: form tự xoá ô không kiểm soát sau mỗi lần gửi
  const [password, setPassword] = useState("");
  useEffect(() => {
    const at = state.emailError ? "email" : state.error ? "code" : state.passwordError ? "password" : null;
    if (at) document.getElementById(at)?.focus();
  }, [state]);

  if (state.code) {
    return (
      <AuthShell title="Đã đổi mật khẩu" lead="Đây là mã mới của bạn, mã cũ không dùng được nữa.">
        <RecoveryCode code={state.code} email={state.email} next={HOME_PATH} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Quên mật khẩu"
      lead="Dùng mã bạn đã lưu lúc tạo tài khoản để đặt mật khẩu mới."
      other={
        <>
          Nhớ ra rồi?{" "}
          <Link href="/login" className="inline-block py-2.5 font-semibold text-primary underline underline-offset-4">
            Đăng nhập
          </Link>
        </>
      }
    >
      <form action={action} noValidate>
        <FieldGroup>
          <Field data-invalid={!!state.emailError}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input id="email" name="email" type="email" autoFocus autoComplete="username" defaultValue={state.email} aria-invalid={!!state.emailError} aria-describedby={state.emailError ? "email-error" : undefined} />
            {state.emailError && <FieldError id="email-error">{state.emailError}</FieldError>}
          </Field>
          <Field data-invalid={!!state.error}>
            <FieldLabel htmlFor="code">Mã lấy lại mật khẩu</FieldLabel>
            <Input id="code" name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} defaultValue={state.typed} aria-describedby={state.error ? "code-note code-error" : "code-note"} />
            {state.error && <FieldError id="code-error">{state.error}</FieldError>}
            <FieldDescription id="code-note">16 chữ và số, trong file bạn đã tải hoặc chỗ bạn đã chép.
              <Contact before="Mất cả mã lẫn mật khẩu thì viết cho" />
            </FieldDescription>
          </Field>
          <Field data-invalid={!!state.passwordError}>
            <FieldLabel htmlFor="password">Mật khẩu mới</FieldLabel>
            <PasswordInput id="password" name="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!state.passwordError} aria-describedby="password-note" />
            {state.passwordError ? <FieldError id="password-note">{state.passwordError}</FieldError> : <FieldDescription id="password-note">Từ 8 ký tự.</FieldDescription>}
          </Field>
          <Button type="submit" disabled={pending} className="h-13.5">
            {pending ? "Đang kiểm tra…" : "Đặt mật khẩu mới"}
          </Button>
        </FieldGroup>
      </form>
    </AuthShell>
  );
}
