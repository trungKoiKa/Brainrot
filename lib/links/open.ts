"use client";

import type { ItemRef } from "./types";

// Mở / đóng ngăn chi tiết bằng `?xem=` (SPEC.md mục 13.1). Next 16 nối `history.pushState` với useSearchParams,
// nên không tải lại trang; Back đóng ngăn. `xemDepth`: số lần mở kể từ lúc chưa có ngăn, để ✕ về đúng trang trước đó.

export const ITEM_PARAM = "xem";

type State = { xemDepth?: number } | null;
const depth = () => (window.history.state as State)?.xemDepth ?? 0;

export function itemHref(ref: ItemRef): string {
  return `?${new URLSearchParams({ [ITEM_PARAM]: ref })}`;
}

export function openItem(ref: ItemRef) {
  const url = new URL(window.location.href);
  if (url.searchParams.get(ITEM_PARAM) === ref) return;
  const opened = url.searchParams.has(ITEM_PARAM);
  url.searchParams.set(ITEM_PARAM, ref);
  window.history.pushState({ xemDepth: opened && depth() === 0 ? 0 : depth() + 1 }, "", url);
}

/** `only`: chỉ đóng khi ngăn vẫn đang mở đúng mục này (xoá xong mục cũ mà người dùng đã mở mục khác). Trả true nếu có đóng. */
export function closeItem(only?: ItemRef): boolean {
  if (only && new URLSearchParams(window.location.search).get(ITEM_PARAM) !== only) return false;
  const n = depth();
  if (n > 0) {
    window.history.go(-n);
    return true;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete(ITEM_PARAM);
  window.history.replaceState(null, "", url);
  return true;
}
