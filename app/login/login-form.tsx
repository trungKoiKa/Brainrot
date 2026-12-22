"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CircleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/reui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";
import { reach } from "@/lib/reach";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>((prev, form) => reach(() => login(prev, form)), {});

  return (
    <form action={action}>
      {/* Trang định mở trước khi bị chuyển sang đăng nhập (rà soát A2 lỗi 4); server kiểm tra lại */}
      <input type="hidden" name="next" value={next} />
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" name="email" type="email" required autoFocus autoComplete="username" defaultValue={state.email} />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
          <PasswordInput id="password" name="password" required autoComplete="current-password" />
          <Link href="/forgot" className="w-fit! py-1.5 text-primary underline underline-offset-4">
            Quên mật khẩu?
          </Link>
        </Field>
        {state.error && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={pending} className="h-13.5">
          {pending ? "Đang kiểm tra…" : "Đăng nhập"}
        </Button>
      </FieldGroup>
    </form>
  );
}
