"use client";

import { useEffect, useSyncExternalStore } from "react";

// "Dấu" đổi mỗi lần server vẽ lại layout (tức là sau mọi thao tác ghi nhờ refreshData). Ngăn chi tiết và danh sách mục
// tự đọc bằng fetch, không nằm trong cây RSC, nên nhìn dấu này để biết phải đọc lại.
let stamp = 0;
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useDataStamp = () =>
  useSyncExternalStore(
    subscribe,
    () => stamp,
    () => 0,
  );

export function DataStamp({ value }: { value: number }) {
  useEffect(() => {
    if (value === stamp) return;
    stamp = value;
    listeners.forEach((l) => l());
  }, [value]);
  return null;
}
