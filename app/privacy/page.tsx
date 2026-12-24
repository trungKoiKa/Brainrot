import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/contact";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Quyền riêng tư", description: "Brainrot lưu những gì, ở đâu, và cách lấy lại hoặc xoá đi." };

// Chỉ ghi điều code đang làm thật (SPEC.md mục 4). Đổi nơi lưu, thêm công cụ đo đếm thì phải sửa trang này.
const PARTS: { title: string; lines: string[] }[] = [
  {
    title: "Brainrot lưu gì",
    lines: [
      "Email và tên bạn đặt. Mật khẩu chỉ lưu dạng đã băm, không ai đọc lại được.",
      "Những gì bạn ghi trong app: việc, thói quen, mục tiêu, nhật ký, ghi chú, ý tưởng.",
      "Nếu bạn bật nhắc: địa chỉ nhận thông báo của máy đó và giờ nhắc.",
      "Lần đăng nhập sai và lần đăng ký gần đây, để chặn người dò mật khẩu.",
    ],
  },
  { title: "Lưu ở đâu", lines: ["Cơ sở dữ liệu của Neon, đặt tại Singapore. Trang web chạy trên Vercel. Hai dịch vụ này giữ dữ liệu giúp Brainrot.", "Máy bạn cũng giữ bản mới nhất của các trang chính để xem khi mất mạng. Đăng xuất là bản đó bị xoá. Việc bạn thêm hay tích lúc mất mạng và chữ nhật ký chưa kịp lưu cũng nằm trong máy tới khi gửi được.", "Thông báo nhắc đi qua dịch vụ của trình duyệt (Google, Apple, Mozilla hoặc Microsoft). Brainrot chỉ gửi một tín hiệu rỗng, không kèm tên việc hay tên bạn."] },
  { title: "Không làm gì", lines: ["Không quảng cáo, không mã theo dõi, không bán dữ liệu. Cookie duy nhất là để giữ bạn đăng nhập.", "Dữ liệu chưa được mã hoá đầu cuối, nên người quản trị về mặt kỹ thuật có thể xem được. Đừng ghi mật khẩu hay số thẻ vào đây."] },
  { title: "Lấy lại hoặc xoá", lines: ["Vào Cài đặt để tải về toàn bộ dữ liệu.", "Xoá tài khoản cũng ở Cài đặt: mọi thứ của bạn bị xoá khỏi cơ sở dữ liệu ngay lúc đó."] },
];

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-band text-on-band">
        <div className="mx-auto flex h-[3.125rem] max-w-[79rem] items-center px-4 md:h-15 md:px-8">
          <Link href="/" className="display text-[1.4375rem] md:pt-1 md:text-[1.625rem]">
            Brainrot
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[79rem] flex-1 px-4 pt-8 pb-24 md:px-8 md:pt-12">
        <h1 className="display text-[2.375rem] md:text-[3.25rem]">Quyền riêng tư</h1>
        {PARTS.map((p) => (
          <section key={p.title} className="mt-9 max-w-[42rem]">
            <h2 className="text-[1.3125rem] font-semibold">{p.title}</h2>
            {p.lines.map((l) => (
              <p key={l} className="mt-2 text-pretty">
                {l}
              </p>
            ))}
          </section>
        ))}
        {CONTACT_EMAIL && (
          <section className="mt-9 max-w-[42rem]">
            <h2 className="text-[1.3125rem] font-semibold">Liên hệ</h2>
            <p className="mt-2">
              <Contact before="Có gì cần hỏi thì viết cho" />
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
