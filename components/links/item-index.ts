"use client";

// Danh sách mọi mục (chỉ tên) cho Ctrl+K và "Nhắc tới…" (SPEC.md mục 13.1): tải khi cần, dùng lại tới khi dữ liệu đổi.

import { useEffect, useState } from "react";
import { SESSION_EXPIRED_MESSAGE } from "./messages";
import { useDataStamp } from "./data-stamp";
import { fold } from "@/lib/text";
import type { IndexItem } from "@/lib/links/types";

type Loaded = { stamp: number; items: IndexItem[] };
let cache: Loaded | null = null;

/** Rời khung app (đăng xuất): bỏ danh sách, để người đăng nhập sau trong cùng tab không thấy tên mục của người trước. */
export const clearItemIndex = () => {
  cache = null;
};

export function useItemIndex(open: boolean): { items: IndexItem[]; loading: boolean; error: string | null } {
  const stamp = useDataStamp();
  const [loaded, setLoaded] = useState<Loaded | null>(cache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || cache?.stamp === stamp) return;
    const abort = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/index", { signal: abort.signal, cache: "no-store" });
        if (!res.ok) return setError(res.status === 401 ? SESSION_EXPIRED_MESSAGE : "Chưa tải được danh sách, thử lại sau ít phút.");
        cache = { stamp, items: (await res.json()) as IndexItem[] };
        setError(null);
        setLoaded(cache);
      } catch {
        if (!abort.signal.aborted) setError("Chưa tải được danh sách, thử lại sau ít phút.");
      }
    })();
    return () => abort.abort();
  }, [open, stamp]);

  const current = cache ?? loaded; // bản cũ vẫn dùng được trong lúc tải bản mới
  return { items: current?.items ?? [], loading: open && !current && !error, error };
}

/** Tìm không dấu: khớp đầu tên → đầu một từ → giữa tên; cùng hạng thì việc đã xong xuống dưới. */
export function searchIndex(items: readonly IndexItem[], query: string, limit: number): IndexItem[] {
  const q = fold(query);
  const hits: { item: IndexItem; rank: number }[] = [];
  for (const item of items) {
    const at = fold(item.title);
    const i = at.indexOf(q);
    if (i === -1) continue;
    const rank = q === "" || i === 0 ? 0 : at.includes(` ${q}`) ? 1 : 2;
    hits.push({ item, rank: rank + (item.done ? 0.5 : 0) });
  }
  return hits.sort((a, b) => a.rank - b.rank).slice(0, limit).map((h) => h.item);
}
