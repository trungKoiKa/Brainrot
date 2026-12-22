import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Change } from "./sync";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const add = (n: number): Change => ({ k: "add", id: id(n), fields: { title: `Việc ${n}` } });
const tick = (n: number, on: boolean): Change => ({ k: "tick", id: id(n), title: "", on, day: "2026-12-23", status: "Chưa làm" });
type Sent = { owner: string; ops: (Change & { n: string })[] };
type Store = { k: string; id: string; on?: boolean; owner: string; sent?: number }[];

let box: typeof import("./outbox");
let store: Map<string, string>;
let net: { onLine: boolean };
const kept = (): Store => JSON.parse(store.get("brainrot-cho-gui") ?? "[]");
const down = () => Promise.reject(new TypeError("Failed to fetch"));
const server = (reply: (b: Sent) => Response) => {
  const calls: Sent[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Sent;
    calls.push(body);
    return reply(body);
  });
  return calls;
};
const accept = (b: Sent) => Response.json({ at: 1000, results: b.ops.map((o) => ({ n: o.n })) });

beforeEach(async () => {
  store = new Map();
  net = { onLine: true };
  vi.stubGlobal("navigator", net);
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  vi.resetModules();
  box = await import("./outbox");
  box.settle("A", 1);
});
afterEach(() => vi.unstubAllGlobals());

describe("kho thao tác lúc mất mạng", () => {
  it("có mạng thì ghi thẳng; máy chủ không tới được thì cất; đang có hàng chờ thì xếp sau", async () => {
    const call = vi.fn(async () => ({ ok: true as const }));
    expect(await box.writeOrKeep(add(1), call)).toEqual({ ok: true });
    expect(kept()).toEqual([]);
    expect(await box.writeOrKeep(add(1), down)).toEqual({ ok: true, kept: true });
    await box.writeOrKeep(tick(1, true), call);
    expect(call).toHaveBeenCalledTimes(1);
    expect(kept().map((o) => o.k)).toEqual(["add", "tick"]);
  });

  it("server trả lỗi thì đưa lỗi về, không cất", async () => {
    expect(await box.writeOrKeep(add(1), async () => ({ ok: false as const, error: "x" }))).toEqual({ ok: false, error: "x" });
    expect(kept()).toEqual([]);
  });

  it("không cất được thì báo lỗi, không giả vờ đã xong", async () => {
    net.onLine = false;
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("đầy"); }, removeItem: () => {} });
    expect((await box.writeOrKeep(add(1), down)).ok).toBe(false);
  });

  it("bấm đi bấm lại thì giữ lần cuối; hoàn tác thêm khi chưa gửi thì bỏ hẳn", async () => {
    net.onLine = false;
    for (const on of [true, false, true]) await box.writeOrKeep(tick(1, on), down);
    expect(kept()).toMatchObject([{ k: "tick", on: true }]);
    await box.writeOrKeep(add(2), down);
    await box.writeOrKeep(tick(2, true), down);
    await box.writeOrKeep({ k: "drop", id: id(2) }, down);
    expect(kept()).toHaveLength(1);
  });

  it("gửi đúng thứ tự, giữ tới khi trang có dữ liệu mới", async () => {
    net.onLine = false;
    await box.writeOrKeep(add(1), down);
    await box.writeOrKeep(tick(1, true), down);
    const calls = server(accept);
    expect(await box.flush()).toEqual({ sent: 2, problems: [], stuck: null });
    expect(calls).toHaveLength(1);
    expect(calls[0].ops.map((o) => o.k)).toEqual(["add", "tick"]);
    expect(kept().every((o) => o.sent === 1000)).toBe(true);
    box.settle("A", 999);
    expect(kept()).toHaveLength(2);
    box.settle("A", 1000);
    expect(kept()).toEqual([]);
  });

  it("gửi dở thì giữ phần còn lại; hỏng hẳn thì báo; hết phiên thì giữ hết", async () => {
    net.onLine = false;
    for (const n of [1, 2, 3]) await box.writeOrKeep(add(n), down);
    server((b) => Response.json({ at: 5, results: [{ n: b.ops[0].n }, { n: b.ops[1].n, error: "đã xoá" }] }));
    expect(await box.flush()).toEqual({ sent: 1, problems: ["đã xoá"], stuck: "failed" });
    expect(kept().filter((o) => !o.sent).map((o) => o.id)).toEqual([id(3)]);
    server(() => new Response(null, { status: 401 }));
    expect(await box.flush()).toMatchObject({ sent: 0, stuck: "login" });
    expect(kept().filter((o) => !o.sent)).toHaveLength(1);
  });

  it("tích lại trong lúc đang gửi thì lần sau vẫn được gửi", async () => {
    net.onLine = false;
    await box.writeOrKeep(tick(1, true), down);
    const calls = server(accept);
    const sending = box.flush();
    await box.writeOrKeep(tick(1, false), down);
    await sending;
    expect(calls.flatMap((c) => c.ops.map((o) => "on" in o && o.on))).toEqual([true, false]);
  });

  it("người khác đăng nhập trên máy này không thấy và không gửi việc của người trước", async () => {
    net.onLine = false;
    await box.writeOrKeep(add(1), down);
    box.forgetSent(false);
    box.settle("B", 2);
    const calls = server(accept);
    await box.flush();
    expect(calls).toEqual([]);
    box.settle("A", 3);
    await box.flush();
    expect(calls).toMatchObject([{ owner: "A" }]);
  });
});
