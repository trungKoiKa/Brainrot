import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

// Proxy (Next 16 đổi tên từ middleware): chạy trước mỗi request để kiểm tra đăng nhập.
// Chỉ xem chữ ký và hạn của cookie; mật khẩu đã đổi hay tài khoản đã xoá thì lib/session.ts kiểm với database.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const loggedIn = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  // Trang ai cũng xem được
  if (pathname === "/privacy") return NextResponse.next();

  if (pathname === "/" || pathname === "/login" || pathname === "/signup" || pathname === "/forgot") {
    return loggedIn ? NextResponse.redirect(new URL("/today", request.url)) : NextResponse.next();
  }

  // Vercel gọi mỗi giờ, không có cookie; route tự lo để gọi thừa cũng không sao
  if (pathname === "/api/remind/send") return NextResponse.next();

  // Route này tự kiểm phiên rồi về /login; chặn ở đây thì /login?next=/session-ended
  if (pathname === "/session-ended") return NextResponse.next();

  if (!loggedIn) {
    // Route dữ liệu: trả lỗi JSON thay vì trang đăng nhập (fetch sẽ nhận HTML và không hiểu)
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Phiên đăng nhập đã hết, hãy đăng nhập lại." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    }
    // Giữ trang định mở để đăng nhập xong quay lại (rà soát A2 lỗi 4); login/actions.ts kiểm tra lại bằng safeNextPath
    const url = new URL("/login", request.url);
    const target = pathname + request.nextUrl.search;
    url.searchParams.set("next", target);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Bỏ qua file tĩnh và tối ưu ảnh, nếu không trang /login cũng không tải được CSS/JS. Ba file chữ là của trình duyệt và máy tìm kiếm
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw\\.js|offline\\.html|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
