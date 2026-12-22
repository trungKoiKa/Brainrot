import { hourVN, todayVN } from "@/lib/date";
import { getDb } from "@/lib/db/client";
import { claimDue, dropDevices } from "@/lib/db/push";
import { sendPush } from "@/lib/push";

/**
 * Vercel gọi mỗi giờ (vercel.json). Địa chỉ này ai cũng gọi được, nên nó không nhận tham số, không trả thông tin gì, và gọi bao nhiêu lần
 * thì mỗi máy vẫn chỉ được nhắc một lần mỗi ngày, đúng giờ máy đó đặt (`claimDue`).
 */
export async function POST() {
  // Bản xem thử dùng chung database với bản thật: không được nhận mất lượt nhắc
  if (process.env.VERCEL_ENV === "preview") return new Response(null, { status: 204 });
  try {
    const db = getDb();
    const due = await claimDue(db, { day: todayVN(), hour: hourVN() });
    const results = await Promise.all(due.map(async (d) => ({ id: d.id, result: await sendPush(d.endpoint) })));
    await dropDevices(db, results.filter((r) => r.result === "gone").map((r) => r.id));
  } catch (e) {
    console.error("remind/send failed:", e instanceof Error ? e.message : String(e));
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
