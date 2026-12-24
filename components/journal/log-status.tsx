import { Button } from "@/components/ui/button";
import type { useLog } from "./use-log";

/** Dòng nhỏ dưới ô nhật ký: đang lưu, đã lưu, hoặc chưa lưu được kèm nút thử lại. */
export function LogStatus({ log: { status, problem, save } }: { log: ReturnType<typeof useLog> }) {
  if (problem)
    return (
      <p role="alert" className="flex flex-wrap items-center gap-x-1 text-danger">
        Chưa lưu được. {problem} Chữ vẫn còn trong máy này.
        <Button variant="ghost" className="px-3 text-primary" onClick={() => void save()}>
          Thử lại
        </Button>
      </p>
    );
  return (
    <p role="status" className="min-h-6 text-[0.9375rem] text-muted-foreground">
      {status === "saving" ? "Đang lưu…" : status === "saved" ? "Đã lưu" : ""}
    </p>
  );
}
