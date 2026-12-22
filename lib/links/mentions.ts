// `[[Tên]]` trong các ô chữ (SPEC.md mục 13.1). Hàm thuần.

const MENTION = /\[\[([^[\]\n]{1,300})\]\]/g;

/** So tên: không phân biệt hoa thường và khoảng trắng thừa, có phân biệt dấu. */
export const mentionKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/** Tên có nhắc được bằng `[[ ]]` không (tên chứa ngoặc vuông thì không). */
export const canMention = (title: string) => title.trim() !== "" && title.length <= 300 && !/[[\]\n]/.test(title);

export type TextPart = { text: string; mention?: undefined } | { mention: string; text?: undefined };

/** Tách chữ thường và tên được nhắc, giữ nguyên thứ tự. */
export function splitMentions(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ mention: m[1].trim() });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Các tên được nhắc (đã chuẩn hoá để so). */
export const mentionsIn = (text: string): string[] => [...new Set([...text.matchAll(MENTION)].map((m) => mentionKey(m[1])))];

/** Đổi `[[cũ]]` thành `[[mới]]`; mọi chữ khác giữ nguyên từng ký tự. */
export function renameMention(text: string, from: string, to: string): string {
  const key = mentionKey(from);
  return text.replace(MENTION, (all, name: string) => (mentionKey(name) === key ? `[[${to}]]` : all));
}

/** Chữ để đọc ở ngoài app: `[[Tên]]` thành `Tên`. */
export const plainText = (text: string): string => text.replace(MENTION, (_, name: string) => name.trim());
