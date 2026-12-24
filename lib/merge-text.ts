// Ghép chữ được viết ở hai nơi (hai máy, hoặc bản nháp cũ và bản đã lưu). Hàm thuần. Nguyên tắc: thà thừa chữ còn hơn mất chữ.

const tidy = (s: string) => s.replace(/\r\n/g, "\n").trim();

/** `base`: bản lúc bắt đầu viết; `mine`: chữ vừa viết ở đây; `theirs`: bản đang lưu trên máy chủ. */
export function mergeText(base: string, mine: string, theirs: string): string {
  const [b, m, t] = [tidy(base), tidy(mine), tidy(theirs)];
  if (m === b) return theirs;
  if (t === b || t === m || m.includes(t)) return mine;
  if (t.includes(m)) return theirs;
  // Hai bên cùng viết tiếp vào sau bản cũ
  if (b && m.startsWith(b) && t.startsWith(b)) return `${t}\n${m.slice(b.length).trim()}`;
  // Bên kia chỉ thêm chữ quanh bản cũ: thay đúng đoạn đó bằng chữ mới
  if (b && t.includes(b)) return t.replace(b, () => m);
  if (b && m.includes(b)) return m.replace(b, () => t);
  return `${t}\n\n${m}`;
}

/** `mergeText` cho từng ô chữ. */
export function mergeFields<K extends string>(keys: readonly K[], base: Record<K, string>, mine: Record<K, string>, theirs: Record<K, string>): Record<K, string> {
  return Object.fromEntries(keys.map((k) => [k, mergeText(base[k], mine[k], theirs[k])])) as Record<K, string>;
}
