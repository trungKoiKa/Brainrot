"use client";

// Nhật ký tự lưu (SPEC.md mục 13.3). Chữ đang gõ nằm trong máy tới khi máy chủ nhận, kèm bản gốc lúc bắt đầu gõ, để máy chủ
// ghép được với chữ viết ở máy khác thay vì đè lên.

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { saveDailyLogAction } from "@/app/actions/capture";
import { formatDay } from "@/lib/date";
import type { LogText } from "@/lib/journal";
import { logDraftKey, logDrafts, readJson, writeJson } from "@/lib/local-store";
import { mergeFields } from "@/lib/merge-text";
import { reach } from "@/lib/reach";

/** Ngừng gõ chừng này thì lưu */
const IDLE = 1200;
const KEYS = ["done", "dropped", "learned"] as const;
const EMPTY: LogText = { done: "", dropped: "", learned: "" };
const same = (a: LogText, b: LogText) => KEYS.every((k) => a[k].trim() === b[k].trim());
const merge = (base: LogText, mine: LogText, theirs: LogText) => mergeFields(KEYS, base, mine, theirs);
const pick = (l: LogText): LogText => ({ done: l.done, dropped: l.dropped, learned: l.learned });

type Draft = { base: LogText; text: LogText };
const asLog = (v: unknown): LogText | null => {
  const d = v as Partial<LogText> | null;
  return d && KEYS.every((k) => typeof d[k] === "string") ? pick(d as LogText) : null;
};
/** Bản nháp trước 25/12/2026 chỉ có chữ, không có bản gốc: coi như viết từ ô trống, cùng lắm là thừa chữ. */
const asDraft = (v: unknown): Draft | null => {
  const d = v as { base?: unknown; text?: unknown } | null;
  const [base, text] = [asLog(d?.base), asLog(d?.text)];
  if (base && text) return { base, text };
  const old = asLog(v);
  return old && { base: EMPTY, text: old };
};

/** Các ngày đang có ô viết mở: chỗ đó tự gửi bản nháp của mình */
const open = new Set<string>();

const send = (day: string, draft: Draft) => reach(() => saveDailyLogAction(day, draft.text, draft.base));

/** Gửi các bản nháp còn sót trong máy (đóng trình duyệt lúc mất mạng, sang ngày mới mà chưa kịp lưu). */
export async function sendLogDrafts(owner: string) {
  for (const { key, day } of logDrafts(owner)) {
    if (open.has(key)) continue;
    const draft = readJson(key, asDraft);
    if (!draft) continue;
    const res = await send(day, draft);
    if (!res.ok) return;
    const now = readJson(key, asDraft);
    if (!open.has(key) && now && same(now.text, draft.text)) writeJson(key, null);
    toast(`Đã lưu phần nhật ký viết dở ngày ${formatDay(day, true)}.`);
  }
}

export function useLog({ owner, day, log, onSaved }: { owner: string; day: string; log: LogText | null; onSaved?: () => void }) {
  const server = log ? pick(log) : EMPTY;
  const key = logDraftKey(owner, day);
  const [values, setValues] = useState(server);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<string | null>(null);
  // Phần dùng chung giữa các lần lưu: luôn là bản mới nhất, không chờ React vẽ lại
  const live = useRef({ values: server, base: server, known: [server], busy: false, alive: false });

  const put = (next: LogText) => {
    const l = live.current;
    l.values = next;
    writeJson(key, same(next, l.base) ? null : ({ base: l.base, text: next } satisfies Draft));
    setValues(next);
  };

  async function save(): Promise<boolean> {
    const l = live.current;
    if (l.busy) return false; // lần đang gửi xong thì gửi tiếp phần gõ thêm
    if (same(l.values, l.base)) return true;
    l.busy = true;
    const sent = l.values;
    setStatus("saving");
    setProblem(null);
    const res = await send(day, { base: l.base, text: sent });
    l.busy = false;
    if (!res.ok) {
      setStatus("idle");
      setProblem(res.error);
      if (!l.alive) toast.error(`Chưa lưu được nhật ký. ${res.error} Chữ vẫn còn trong máy này, có mạng sẽ tự gửi.`);
      return false;
    }
    const typedMore = !same(l.values, sent);
    l.base = res.log;
    l.known.push(res.log);
    // Máy chủ có ghép thêm chữ của máy khác thì đưa vào ô; không thì để nguyên từng dấu cách đang gõ
    put(same(res.log, sent) ? l.values : merge(sent, l.values, res.log));
    setStatus("saved");
    onSaved?.();
    return typedMore ? save() : true;
  }

  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });

  // Nhật ký đổi ở nơi khác: ghép vào chữ đang có. Bản do chính ô này gửi quay về thì bỏ qua.
  const { done, dropped, learned } = server;
  useEffect(() => {
    const l = live.current;
    const now = { done, dropped, learned };
    if (l.known.some((k) => same(k, now))) return;
    const next = merge(l.base, l.values, now);
    l.base = now;
    l.known.push(now);
    put(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, dropped, learned]);

  useEffect(() => {
    const l = live.current;
    l.alive = true;
    open.add(key);
    const draft = readJson(key, asDraft);
    if (draft) put(merge(draft.base, draft.text, l.base));
    const flush = () => void latest.current();
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", flush);
      l.alive = false;
      open.delete(key);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vừa lỗi thì chờ gõ tiếp, rời ô, có mạng lại hoặc bấm "Thử lại"
  useEffect(() => {
    if (problem) return;
    const timer = setTimeout(() => void latest.current(), IDLE);
    return () => clearTimeout(timer);
  }, [values, problem]);

  return {
    values,
    status,
    problem,
    save,
    change: (name: keyof LogText, value: string) => {
      setProblem(null);
      setStatus("idle");
      put({ ...live.current.values, [name]: value });
    },
  };
}
