import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

/** Lưới của màn Hôm nay: việc bên trái (rộng), thói quen và mục tiêu bên phải. */
export const TODAY_GRID = "grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]";

/** Cùng bố cục với trang thật để không giật khi dữ liệu tới. */
export function TodaySkeleton() {
  return (
    <>
      <PageHeader title="Hôm nay" subtitle="Đang tải…" />
      <div className={TODAY_GRID}>
        <Skeleton className="h-80 rounded-2xl" />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    </>
  );
}
