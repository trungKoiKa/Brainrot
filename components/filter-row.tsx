"use client";

import { TextTabs } from "@/components/text-tabs";

/** Hàng lọc một lựa chọn ("Tất cả" + các giá trị). Dùng ở Việc và Ghi chú. */
export function FilterRow<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: readonly T[]; onChange: (v: T | null) => void }) {
  return (
    <TextTabs<T | "">
      label={label}
      value={value ?? ""}
      options={[{ value: "", label: "Tất cả" }, ...options.map((o) => ({ value: o, label: o }))]}
      onChange={(v) => onChange(v === "" ? null : v)}
    />
  );
}
