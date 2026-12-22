import { createPublicKey, verify } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isPushEndpoint, pushAuth, pushPublicKey, sendPush } from "./push";

const FCM = "https://fcm.googleapis.com/fcm/send/abc:def";

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret-for-unit-tests-only-0123456789"; // chỉ dùng cho test
});
afterEach(() => vi.unstubAllGlobals());

describe("thông báo đẩy", () => {
  it("chỉ gửi tới dịch vụ thông báo của trình duyệt", () => {
    for (const ok of [FCM, "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-sg2p.notify.windows.com/w/?token=x"]) expect(isPushEndpoint(ok)).toBe(true);
    for (const bad of [
      "http://fcm.googleapis.com/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://evilpush.apple.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://a:b@fcm.googleapis.com/x",
      "https://notify.windows.com.evil.com/",
      "https://localhost/x",
      "https://169.254.169.254/",
      "abc",
      null,
      `${FCM}${"x".repeat(1000)}`,
    ])
      expect(isPushEndpoint(bad)).toBe(false);
  });

  it("chữ ký kiểm được bằng khoá công khai; khoá giữ nguyên khi AUTH_SECRET không đổi", () => {
    const pub = Buffer.from(pushPublicKey(), "base64url");
    expect([pub.length, pub[0]]).toEqual([65, 4]);
    const [, t, k] = pushAuth(FCM).match(/^vapid t=(.+), k=(.+)$/)!;
    expect(k).toBe(pushPublicKey());
    const [head, body, sig] = t.split(".");
    const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") } });
    expect(verify("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url"))).toBe(true);
    const claims = JSON.parse(Buffer.from(body, "base64url").toString());
    expect(claims.aud).toBe("https://fcm.googleapis.com");
    expect(claims.exp - Date.now() / 1000).toBeLessThan(24 * 3600);
    const before = pushPublicKey();
    process.env.AUTH_SECRET = "another-secret-for-unit-tests-only-987654321";
    expect(pushPublicKey()).not.toBe(before);
  });

  it("gửi rỗng; 410 là máy đã tắt; lỗi khác thì giữ lại", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const call = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", call);
    expect(await sendPush(FCM)).toBe("sent");
    expect(call.mock.calls[0][1].body).toBeUndefined();
    vi.stubGlobal("fetch", async () => new Response(null, { status: 410 }));
    expect(await sendPush(FCM)).toBe("gone");
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    expect(await sendPush(FCM)).toBe("failed");
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("mất mạng")));
    expect(await sendPush(FCM)).toBe("failed");
    expect(log.mock.calls.flat().join(" ")).not.toContain("abc:def"); // không ghi địa chỉ máy ra log
    log.mockRestore();
  });
});
