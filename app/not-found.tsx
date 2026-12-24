import Link from "next/link";
import { Button } from "@/components/ui/button";

// Trang 404 tiếng Việt (rà soát A2 lỗi 6), thay trang tiếng Anh mặc định của Next.
export default function NotFound() {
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
        <h1 className="display text-[2.375rem] md:text-[3.25rem]">Không tìm thấy trang này</h1>
        <p className="mt-3 text-pretty">Đường link có thể bị gõ sai, hoặc trang đã được dời đi.</p>
        <Button className="mt-6" nativeButton={false} render={<Link href="/" />}>
          Về trang chính
        </Button>
      </main>
    </div>
  );
}
