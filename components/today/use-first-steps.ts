"use client";

// "3 bước đầu" đang ở đâu, nhớ trong trình duyệt theo từng tài khoản: đang làm dở bước nào, hay đã xong / bỏ qua.
// Trình duyệt chặn lưu trữ thì chỉ nhớ trong phiên đang mở.

import { useMemo, useSyncExternalStore } from "react";

export type FirstStepsState =
  /** Đang làm dở; `task`: việc vừa thêm ở bước 1, để bước 3 gắn vào mục tiêu */
  | { step: 1 | 2 | 3; task: { id: string; title: string } | null }
  /** Đã xong hoặc bỏ qua. `tip`: còn hiện gợi ý "bấm vào vòng tròn", tắt sau lần tích đầu */
  | { over: true; tip: boolean };

const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, state: FirstStepsState) {
  const raw = JSON.stringify(state);
  memory.set(key, raw);
  try {
    localStorage.setItem(key, raw);
  } catch {
    // bị chặn → chỉ nhớ trong phiên
  }
  listeners.forEach((l) => l());
}

function parse(raw: string | null): FirstStepsState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { over?: unknown; tip?: unknown; step?: unknown; task?: { id?: unknown; title?: unknown } | null } | null;
    if (v?.over === true) return { over: true, tip: v.tip === true };
    if (v?.step !== 1 && v?.step !== 2 && v?.step !== 3) return null;
    const { id, title } = v.task ?? {};
    return { step: v.step, task: typeof id === "string" && typeof title === "string" ? { id, title } : null };
  } catch {
    return null;
  }
}

/** Trạng thái đã nhớ của tài khoản `userId`; null = chưa có gì (hoặc đang vẽ ở server). */
export function useFirstSteps(userId: string): [FirstStepsState | null, (next: FirstStepsState) => void] {
  const key = `first-steps:${userId}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  return [useMemo(() => parse(raw), [raw]), (next) => write(key, next)];
}
