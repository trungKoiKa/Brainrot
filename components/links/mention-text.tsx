import { Fragment } from "react";
import { splitMentions } from "@/lib/links/mentions";
import { itemRef } from "@/lib/links/types";
import { ItemLink } from "./item-link";

/** Chữ người dùng gõ, `[[Tên]]` thành liên kết (SPEC.md mục 13.1). Giữ xuống dòng bằng `whitespace-pre-line` ở thẻ ngoài. */
export function MentionText({ text }: { text: string }) {
  return splitMentions(text).map((p, i) =>
    p.mention !== undefined ? (
      <ItemLink key={i} to={itemRef("name", p.mention)} className="font-medium text-foreground underline">
        {p.mention}
      </ItemLink>
    ) : (
      <Fragment key={i}>{p.text}</Fragment>
    ),
  );
}
