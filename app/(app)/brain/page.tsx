import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { BrainView } from "@/components/brain/brain-view";
import { Card, Empty } from "@/components/card";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getBrainGraph } from "@/lib/db/graph";

export const metadata: Metadata = { title: "Brain · Brainrot" };

const linkClass = "font-medium text-primary underline-offset-4 hover:underline";

// SPEC.md mục 5.7: bản đồ 3D nối việc với mục tiêu và dự án, mục tiêu với nhau và với thói quen, ghi chú với lĩnh vực và
// với những mục nó nhắc tới.
export default function BrainPage() {
  return (
    <>
      <PageHeader title="Brain" subtitle="Mọi thứ nối với nhau thế nào. Bấm một mục để mở." />
      <Suspense fallback={<Skeleton className="h-[calc(100dvh-13rem)] min-h-96 rounded-xl" />}>
        <BrainContent />
      </Suspense>
    </>
  );
}

async function BrainContent() {
  await connection(); // dữ liệu của người đang đăng nhập
  const graph = await getBrainGraph();
  // Chưa có gì để vẽ → không tải three.js, chỉ nói rõ và chỉ chỗ thêm
  const empty = !graph.nodes.some((n) => n.kind !== "field" && n.kind !== "project");

  return (
    <>
      {empty ? (
        <Card>
          <Empty>
            Chưa có ghi chú, mục tiêu hay việc nào để vẽ.{" "}
            <Link href="/knowledge" className={linkClass}>
              Thêm ghi chú ở Knowledge
            </Link>{" "}
            hoặc{" "}
            <Link href="/tasks" className={linkClass}>
              thêm việc ở Tasks
            </Link>
            .
          </Empty>
        </Card>
      ) : (
        <BrainView data={graph} />
      )}
    </>
  );
}
