// Chạy nền (SPEC.md mục 5.5). Có mạng: luôn lấy trang mới. Mất mạng: mở bản đã lưu của trang đó, chưa có thì trang báo mất mạng.
// Bản lưu nằm trong máy người dùng, do lib/offline.ts ghi và xoá khi đăng xuất; file này chỉ đọc.
const SHELL = "brainrot-offline-2";
const PAGES = "brainrot-pages"; // trùng lib/offline.ts
const FILES = "brainrot-files"; // CSS, JS, chữ: tên file đổi theo nội dung nên lưu được mãi
const MAX_FILES = 250;
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.add(new Request(OFFLINE, { cache: "reload" }))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (![SHELL, PAGES, FILES].includes(key)) await caches.delete(key);
      // Tải trang song song với lúc đánh thức file này, để mở trang không chậm đi
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

/** Bản lưu của trang, đánh dấu trên <html> để giao diện biết mà báo. */
async function savedPage(url) {
  const pages = await caches.open(PAGES);
  const path = url.pathname === "/" ? "/today" : url.pathname;
  const hit = await pages.match(path);
  if (!hit) return null;
  const html = (await hit.text()).replace("<html ", "<html data-saved ");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function page(e) {
  try {
    return (await e.preloadResponse) || (await fetch(e.request));
  } catch {
    return (await savedPage(new URL(e.request.url))) || (await caches.match(OFFLINE)) || Response.error();
  }
}

async function file(request) {
  const files = await caches.open(FILES);
  const hit = await files.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    await files.put(request, res.clone()).catch(() => {}); // hết chỗ thì thôi, vẫn trả file
    const keys = await files.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_FILES))) await files.delete(old);
  }
  return res;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(page(e));
  else if (url.pathname.startsWith("/_next/static/")) e.respondWith(file(e.request));
});
