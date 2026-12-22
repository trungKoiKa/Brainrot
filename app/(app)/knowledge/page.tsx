import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { RecordHeader } from "@/components/journal/record-header";
import { KnowledgeBoard } from "@/components/knowledge/knowledge-board";
import { Skeleton } from "@/components/ui/skeleton";
import { workdayVN } from "@/lib/date";
import { getKnowledge, getKnowledgeFields } from "@/lib/db/data";

export const metadata: Metadata = { title: "Ghi chú" };

// SPEC.md mục 5.6: Ghi chú của Ghi chép. Học được gì thì ghi lại, tìm lại được.
export default function KnowledgePage({ searchParams }: PageProps<"/knowledge">) {
  return (
    <div className="slim relative">
      <RecordHeader />
      <Suspense
        fallback={
          <div role="status" aria-label="Đang tải" className="flex flex-col gap-4 pt-16">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-15" />
            ))}
          </div>
        }
      >
        <KnowledgeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function KnowledgeContent({ searchParams }: Pick<PageProps<"/knowledge">, "searchParams">) {
  await connection();
  const { field } = await searchParams;
  const [data, fields] = await Promise.all([getKnowledge(), getKnowledgeFields()]);
  return <KnowledgeBoard notes={data} fields={fields} today={workdayVN()} initialField={typeof field === "string" && field ? field : null} />;
}
