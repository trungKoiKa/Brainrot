import { DayLeaf } from "@/components/day-leaf";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Lưới của màn Hôm nay. Máy tính: tờ lịch và thói quen ở cột trái, việc ở cột phải. Điện thoại: tờ lịch, việc, rồi thói quen.
 * Hàng thứ hai giãn hết phần thừa để thói quen luôn đứng sát dưới tờ lịch dù danh sách việc dài.
 */
export const TODAY_GRID = "grid grid-cols-1 gap-x-18 lg:grid-cols-[var(--leaf-col,27rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start";
/** Cột việc trong lưới trên */
export const WORK_COLUMN = "min-w-0 max-lg:mt-3.5 lg:col-start-2 lg:row-span-2 lg:row-start-1";

/** Cùng bố cục với trang thật để không giật khi dữ liệu tới. */
export function TodaySkeleton() {
  return (
    <div className={TODAY_GRID}>
      <DayLeaf />
      <div className={WORK_COLUMN}>
        <p role="status" className="sr-only">
          Đang tải…
        </p>
        {["w-3/5", "w-1/2", "w-2/5", "w-1/2"].map((w, i) => (
          <div key={i} aria-hidden="true" className="flex min-h-13.5 items-center gap-5 border-b border-line">
            <Skeleton className="size-6" />
            <Skeleton className={`h-4 ${w}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
