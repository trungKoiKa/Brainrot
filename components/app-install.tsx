"use client";

import { useEffect } from "react";
import { watchInstall } from "@/lib/install";

/** Đặt một lần trong khung app. Không vẽ gì. */
export function AppInstall() {
  useEffect(() => watchInstall(), []);
  return null;
}
