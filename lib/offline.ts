// Xem được khi mất mạng (SPEC.md mục 5.5): lưu bản mới nhất của các trang chính vào kho của trình duyệt, public/sw.js đọc ra
// khi không có mạng. Thêm và tích lúc đó nằm ở lib/outbox.ts. Đăng xuất hay xoá tài khoản thì xoá hết (components/offline.tsx).
import { NAV } from "@/lib/nav";

// Trùng public/sw.js
const CACHE = "brainrot-pages";
const FILES = "brainrot-files";
const PAGES = [...NAV.map((n) => n.href), "/knowledge"];
/** Trang không đang mở thì chỉ lưu lại sau ngần này, để không bắt máy chủ vẽ cả sáu trang sau mỗi lần tích */
const STALE = 30 * 60_000;
const SAVED_AT = "x-saved-at";

/** Trang lỗi hoặc trang vẽ dở thì không lưu đè lên bản tốt */
const BROKEN = /\$RX\("|data-dgst=/;

const supported = () => typeof caches !== "undefined" && process.env.NODE_ENV === "production";

async function save(cache: Cache, path: string): Promise<void> {
  const res = await fetch(path, { headers: { Accept: "text/html" } });
  // Đã hết phiên thì server chuyển sang trang đăng nhập
  if (!res.ok || res.redirected || !res.headers.get("content-type")?.includes("text/html")) return;
  const html = await res.text();
  if (BROKEN.test(html)) return;
  await saveFiles(html);
  await cache.put(path, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", [SAVED_AT]: String(Date.now()) } }));
}

const ASSET = /\/_next\/static\/[^"'\\\s()<>]+/g;

/** CSS, JS và chữ mà trang cần: người dùng có thể chưa mở trang đó lần nào, nên trình duyệt chưa tải. */
async function saveFiles(text: string): Promise<void> {
  const files = await caches.open(FILES);
  await Promise.all(
    [...new Set(text.match(ASSET) ?? [])].map(async (url) => {
      if (await files.match(url)) return;
      const res = await fetch(url);
      if (!res.ok) return;
      await files.put(url, res.clone());
      if (url.split("?")[0].endsWith(".css")) await saveFonts(await res.text(), url);
    }),
  );
}

/** Trong CSS, file chữ ghi bằng đường dẫn tương đối */
async function saveFonts(css: string, from: string): Promise<void> {
  const urls = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => new URL(m[1], new URL(from, location.origin)));
  await saveFiles(urls.filter((u) => u.origin === location.origin).map((u) => u.pathname + u.search).join(" "));
}

let running = false;

/** Lưu trang đang mở và Hôm nay; các trang khác chỉ khi bản lưu đã cũ. Lỗi thì thôi, lần sau lưu lại. */
export async function savePages(current: string): Promise<void> {
  if (!supported() || running || !navigator.onLine) return;
  running = true;
  try {
    const cache = await caches.open(CACHE);
    for (const path of PAGES) {
      const at = Number((await cache.match(path))?.headers.get(SAVED_AT) ?? 0);
      if (path === current || path === "/today" || Date.now() - at > STALE) await save(cache, path);
    }
  } catch {
    // mất mạng giữa chừng, hoặc trình duyệt không cho lưu
  } finally {
    running = false;
  }
}

/** Xoá mọi bản lưu trên máy này. */
export async function forgetPages(): Promise<void> {
  if (typeof caches !== "undefined") await caches.delete(CACHE).catch(() => false);
}
