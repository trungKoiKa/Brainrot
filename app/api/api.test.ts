import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
const user = vi.hoisted(() => ({ id: null as string | null, load: vi.fn() }));
vi.mock("@/lib/session", () => ({ getUserId: async () => user.id, SESSION_EXPIRED: "hết phiên" }));
vi.mock("@/lib/db/client", () => ({ getDb: () => ({}) }));
vi.mock("@/lib/db/links", () => ({ loadLinkData: user.load, loadIndex: user.load }));

import { proxy } from "@/proxy";
import { GET as getIndex } from "./index/route";
import { GET as getItem } from "./item/route";

const item = (ref: string) => getItem(new Request(`http://localhost/api/item?${new URLSearchParams({ ref })}`));
const empty = { tasks: [], goals: [], notes: [], habits: [], projects: ["Đồ án"], fields: [], logs: [], reflections: [], today: "2026-12-22" };

beforeEach(() => {
  user.id = "me";
  user.load.mockReset().mockResolvedValue(empty);
});

describe("/api/item và /api/index", () => {
  it("hết phiên → 401 JSON, không đọc database", async () => {
    user.id = null;
    for (const res of [await item("project:Đồ án"), await getIndex()]) {
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(await res.json()).toEqual({ error: "hết phiên" });
    }
    expect(user.load).not.toHaveBeenCalled();
  });

  it("có mục → 200, không cho lưu cache; thiếu, sai dạng → cùng một 404", async () => {
    const ok = await item("project:Đồ án");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("private, no-store");
    expect(await ok.json()).toMatchObject({ ref: "project:Đồ án", title: "Đồ án" });
    const bodies = [];
    for (const ref of ["task:00000000-0000-4000-8000-000000000009", "task:abc", "day:2026-02-30", ""]) {
      const res = await item(ref);
      expect(res.status).toBe(404);
      bodies.push(await res.text());
    }
    expect(new Set(bodies).size).toBe(1);
  });

  it("lỗi database → 500, không lộ chi tiết", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    user.load.mockRejectedValue(new Error("password=abc"));
    const res = await getIndex();
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("abc");
    log.mockRestore();
  });
});

describe("proxy khi chưa đăng nhập", () => {
  it("/api/* trả 401 JSON; trang thường về /login và nhớ ?xem=", async () => {
    const api = await proxy(new NextRequest("http://localhost/api/item?ref=x"));
    expect(api.status).toBe(401);
    expect(api.headers.get("content-type")).toContain("application/json");
    const page = await proxy(new NextRequest("http://localhost/today?xem=project%3Aa"));
    expect(new URL(page.headers.get("location")!).searchParams.get("next")).toBe("/today?xem=project%3Aa");
  });

  it("trang giới thiệu và Quyền riêng tư ai cũng xem được", async () => {
    for (const path of ["/", "/privacy", "/login", "/signup"]) {
      const res = await proxy(new NextRequest(`http://localhost${path}`));
      expect([path, res.headers.get("location")]).toEqual([path, null]);
    }
    for (const path of ["/today", "/settings", "/api/export", "/privacy/x"]) {
      const res = await proxy(new NextRequest(`http://localhost${path}`));
      expect(res.status === 401 || res.headers.has("location")).toBe(true);
    }
  });
});
