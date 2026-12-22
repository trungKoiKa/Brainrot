import Link from "next/link";
import { Button } from "@/components/ui/button";

// Trang 404 tiếng Việt (rà soát A2 lỗi 6), thay trang tiếng Anh mặc định của Next.
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <h1 className="text-2xl leading-8 font-semibold tracking-tight md:text-[1.75rem] md:leading-9">Không tìm thấy trang này</h1>
        <p className="mt-3 text-[0.9375rem] text-pretty text-muted-foreground">Đường link có thể bị gõ sai, hoặc trang đã được dời đi. Dữ liệu của bạn vẫn còn nguyên.</p>
        <Button className="mt-6" nativeButton={false} render={<Link href="/today" />}>
          Về Hôm nay
        </Button>
      </div>
    </main>
  );
}
