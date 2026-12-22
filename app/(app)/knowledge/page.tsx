import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { RecordHeader } from "@/components/journal/record-header";
import { KnowledgeBoard } from "@/components/knowledge/knowledge-board";
import { Skeleton } from "@/components/ui/skeleton";
import { getKnowledge, getKnowledgeFields } from "@/lib/db/data";

export const metadata: Metadata = { title: "Ghi chú · Brainrot" };

// SPEC.md mục 5.6: thẻ Ghi chú của Ghi chép. Học được gì thì ghi lại, tìm lại được.
export default function KnowledgePage({ searchParams }: PageProps<"/knowledge">) {
  return (
    <>
      <RecordHeader />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <KnowledgeContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function KnowledgeContent({ searchParams }: Pick<PageProps<"/knowledge">, "searchParams">) {
  await connection();
  const { field } = await searchParams;
  const [data, fields] = await Promise.all([getKnowledge(), getKnowledgeFields()]);
  return <KnowledgeBoard notes={data} fields={fields} initialField={typeof field === "string" && field ? field : null} />;
}
