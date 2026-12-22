// Thông báo đẩy (SPEC.md mục 5.5) theo chuẩn Web Push, không thêm thư viện. Chỉ gửi một tín hiệu RỖNG tới dịch vụ thông báo của trình duyệt
// (Google, Mozilla, Apple, Microsoft); máy nhận được thì tự hỏi app nội dung (app/api/remind), nên không dịch vụ nào thấy tên việc.
import { createECDH, createPrivateKey, hkdfSync, sign, type KeyObject } from "node:crypto";
import { SITE_URL } from "./site";

/** Nơi được phép gửi tới. Địa chỉ do trình duyệt gửi lên nên phải chặn, nếu không người lạ sai được máy chủ gọi đi bất cứ đâu. */
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)+notify\.windows\.com$/];

export function isPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > 1000) return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return url.protocol === "https:" && !url.port && !url.username && !url.password && HOSTS.some((h) => h.test(url.hostname));
}

type Keys = { publicKey: string; key: KeyObject };
let made: { from: string; keys: Keys } | null = null;

/** Cặp khoá để dịch vụ thông báo biết ai gửi. Suy ra từ AUTH_SECRET nên không cần thêm biến môi trường; đổi AUTH_SECRET thì phải bật nhắc lại. */
function keys(): Keys {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET chưa đặt hoặc ngắn hơn 32 ký tự");
  if (made?.from === secret) return made.keys;
  const ecdh = createECDH("prime256v1");
  for (let i = 0; ; i++) {
    try {
      ecdh.setPrivateKey(Buffer.from(hkdfSync("sha256", secret, "", `brainrot web push ${i}`, 32)));
      break;
    } catch {
      if (i > 8) throw new Error("Không tạo được khoá thông báo"); // số ngoài miền của đường cong: gần như không xảy ra
    }
  }
  const pub = ecdh.getPublicKey(); // 0x04 | x | y
  const b64 = (b: Buffer) => b.toString("base64url");
  const d = Buffer.alloc(32);
  const priv = ecdh.getPrivateKey();
  priv.copy(d, 32 - priv.length);
  const key = createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)), d: b64(d) } });
  made = { from: secret, keys: { publicKey: b64(pub), key } };
  return made.keys;
}

/** Khoá công khai cho trình duyệt lúc bật nhắc. */
export const pushPublicKey = () => keys().publicKey;

/** Đầu Authorization theo RFC 8292, sống 12 giờ. */
export function pushAuth(endpoint: string, now = Date.now()): string {
  const { publicKey, key } = keys();
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SITE_URL })}`;
  return `vapid t=${body}.${sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}, k=${publicKey}`;
}

/** "gone": máy đã tắt thông báo hay gỡ app → xoá dòng đó. */
export async function sendPush(endpoint: string): Promise<"sent" | "gone" | "failed"> {
  if (!isPushEndpoint(endpoint)) return "gone";
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      // Máy tắt quá 4 giờ thì thôi, không báo lúc nửa đêm
      headers: { Authorization: pushAuth(endpoint), TTL: String(4 * 3600), Urgency: "normal", Topic: "nhac", "Content-Length": "0" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return "sent";
    if (res.status === 404 || res.status === 410) return "gone";
    console.error("sendPush:", new URL(endpoint).hostname, res.status);
  } catch (e) {
    console.error("sendPush:", new URL(endpoint).hostname, e instanceof Error ? e.name : "lỗi");
  }
  return "failed";
}
