// Thao tác làm lúc mất mạng, giữ trong máy tới khi gửi được (SPEC.md mục 5.5). Chỉ chạy ở trình duyệt.
// Mỗi thao tác ghi kèm người làm: máy dùng chung thì việc của người này không bao giờ gửi vào tài khoản người kia.
import { useSyncExternalStore } from "react";
import { unstable_rethrow } from "next/navigation";
import type { SyncResult } from "@/app/api/sync/route";
import { OFFLINE } from "./reach";
import { MAX_OPS, readOp, type Change, type Op } from "./sync";

const KEY = "brainrot-cho-gui";
/** Mạng có mà quá chậm: thôi chờ, cất vào máy rồi gửi sau. Gửi hai lần cũng không ra hai việc */
const SLOW = 10_000;

/** `sent`: giờ server đã nhận; giữ lại tới khi trang có dữ liệu mới, để danh sách không nháy về bản cũ */
export type Saved = Op & { owner: string; at: number; sent?: number };

let owner = "";
let raw: string | null = null;
let cached: readonly Saved[] = [];
const NONE: readonly Saved[] = [];
const listeners = new Set<() => void>();
/** Đang trên đường gửi: không được sửa hay bỏ nữa */
let flying = new Set<string>();

function readAll(): Saved[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((o) => {
      const op = readOp(o);
      return op && typeof o.owner === "string" && typeof o.at === "number" ? [{ ...op, owner: o.owner, at: o.at, ...(typeof o.sent === "number" && { sent: o.sent }) }] : [];
    });
  } catch {
    return [];
  }
}

function writeAll(list: Saved[]): boolean {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    return false; // trình duyệt không cho lưu: để người gọi báo lỗi như cũ
  }
  listeners.forEach((l) => l());
  return true;
}

function snapshot(): readonly Saved[] {
  let now: string | null = null;
  try {
    now = localStorage.getItem(KEY);
  } catch {
    // như chưa có gì
  }
  const key = `${owner}|${now}`;
  if (key !== raw) {
    raw = key;
    const mine = readAll().filter((o) => o.owner === owner);
    cached = mine.length ? mine : NONE;
  }
  return cached;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb); // thẻ khác của cùng trình duyệt
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

/** Các thao tác của người đang dùng, cũ trước mới sau; gồm cả cái vừa gửi xong mà trang chưa tải lại. */
export const useOutbox = () => useSyncExternalStore(subscribe, snapshot, () => NONE);
const waiting = () => snapshot().filter((o) => !o.sent);

/** Trang vừa có dữ liệu mới, server vẽ lúc `stamp`: những gì đã gửi trước đó thì có trong trang rồi. */
export function settle(user: string, stamp: number) {
  if (user !== owner) {
    owner = user;
    listeners.forEach((l) => l());
  }
  const all = readAll();
  const left = all.filter((o) => !(o.owner === user && o.sent && o.sent <= stamp));
  if (left.length !== all.length) writeAll(left);
}

/** Về trang đăng nhập: bỏ những gì đã gửi. Cái chưa gửi thì giữ, đăng nhập lại là gửi; xoá tài khoản thì bỏ cả. */
export function forgetSent(gone: boolean) {
  const all = readAll();
  const left = all.filter((o) => !o.sent && !(gone && o.owner === owner));
  if (left.length !== all.length) writeAll(left);
}

/** Cất một thao tác. false = không cất được (chưa biết ai đang dùng, trình duyệt chặn lưu). */
function put(change: Change): boolean {
  if (!owner) return false;
  const free = (o: Saved) => o.owner === owner && !o.sent && !flying.has(o.n);
  let all = readAll();
  if (change.k === "drop") {
    const unsentAdd = all.some((o) => free(o) && o.k === "add" && o.id === change.id);
    all = all.filter((o) => !(free(o) && o.id === change.id));
    if (unsentAdd) return writeAll(all); // chưa ai biết tới việc này: bỏ luôn
  } else if (change.k !== "add") {
    // Bấm đi bấm lại một ô thì chỉ lần cuối là đáng gửi
    all = all.filter((o) => !(free(o) && o.k === change.k && o.id === change.id && (o.k !== "habit" || change.k !== "habit" || o.day === change.day)));
  }
  return writeAll([...all, { ...change, n: crypto.randomUUID(), owner, at: Date.now() }]);
}

type Failed = { ok: false; error: string; message: string };

/**
 * Ghi một thao tác: có mạng thì `call` (Server Action), không tới được máy chủ thì cất vào máy và coi như xong. Còn thao tác chờ gửi thì
 * cũng xếp sau chúng, để tới server đúng thứ tự.
 */
export async function writeOrKeep<T extends object>(change: Change, call: () => Promise<T>): Promise<T | { ok: true; kept: true } | Failed> {
  const keep = () => (put(change) ? ({ ok: true, kept: true } as const) : ({ ok: false, error: OFFLINE, message: OFFLINE } as const));
  if (!navigator.onLine || waiting().length) return keep();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([call(), new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("chậm")), SLOW)))]);
  } catch (e) {
    unstable_rethrow(e);
    return keep();
  } finally {
    clearTimeout(timer);
  }
}

export type Flushed = { sent: number; /** Câu báo của thao tác không còn làm được */ problems: string[]; /** Vì sao còn lại; null = hết */ stuck: "login" | "failed" | null };
const NOTHING: Flushed = { sent: 0, problems: [], stuck: null };
let running: Promise<Flushed> | null = null;

/** Gửi mọi thao tác đang chờ, đúng thứ tự. Nhiều thẻ cùng mở thì chỉ một thẻ gửi. */
export function flush(): Promise<Flushed> {
  if (!waiting().length) return Promise.resolve(NOTHING);
  if (running) return running;
  const alone = async (lock: Lock | null) => (lock ? sendAll() : NOTHING);
  const job = Promise.resolve(navigator.locks ? navigator.locks.request(KEY, { ifAvailable: true }, alone) : sendAll()).then((r) => r);
  running = job.finally(() => {
    running = null;
    flying = new Set();
  });
  return running;
}

async function sendAll(): Promise<Flushed> {
  const out: Flushed = { sent: 0, problems: [], stuck: null };
  for (let ops = waiting(); ops.length; ops = waiting()) {
    const batch = ops.slice(0, MAX_OPS);
    const from = owner;
    flying = new Set(batch.map((o) => o.n));
    let done: SyncResult;
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner: from, ops: batch }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) return { ...out, stuck: res.status === 401 || res.status === 409 ? "login" : "failed" };
      done = await res.json();
    } catch {
      return { ...out, stuck: "failed" };
    }
    const result = new Map(done.results.map((r) => [r.n, r]));
    flying = new Set();
    const kept = writeAll(
      readAll().flatMap((o) => {
        const r = result.get(o.n);
        if (!r) return [o];
        return r.error ? [] : [{ ...o, sent: done.at }];
      }),
    );
    for (const r of done.results) {
      if (r.error) out.problems.push(r.error);
      else out.sent++;
    }
    if (!kept || done.results.length < batch.length) return { ...out, stuck: "failed" };
  }
  return out;
}
