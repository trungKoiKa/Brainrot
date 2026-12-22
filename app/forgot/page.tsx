import type { Metadata } from "next";
import { ForgotScreen } from "./forgot-screen";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function ForgotPage() {
  return <ForgotScreen />;
}
