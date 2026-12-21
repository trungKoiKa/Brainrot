"use client";

import { Textarea } from "@/components/ui/textarea";

/** Ô chữ dài có nút "Nối với…" (SPEC.md mục 13.1). Nhận đúng các prop của Textarea. */
export function MentionTextarea(props: React.ComponentProps<typeof Textarea>) {
  return <Textarea {...props} />;
}
