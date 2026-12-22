import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { KnowledgeBoard } from "@/components/knowledge/knowledge-board";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, todayVN } from "@/lib/date";
import { getKnowledge, getKnowledgeFields } from "@/lib/db/data";
import { KNOWLEDGE_LEVELS, noteDay } from "@/lib/knowledge";

export const metadata: Metadata = { title: "Knowledge · Brainrot" };

// SPEC.md mục 5.6: "Tôi đã học được gì?" — ghi chú kiến thức theo lĩnh vực, mức hiểu, có liên kết giữa các ghi chú.
export default function KnowledgePage({ searchParams }: PageProps<"/knowledge">) {
  return (
    <>
      <PageHeader title="Knowledge" subtitle="Học được gì thì ghi một dòng, rồi nối với những gì đã biết." />
      <Suspense
        fallback={
          <div className="flex flex-col gap-10">
            <Skeleton className="h-9" />
            <Skeleton className="h-80" />
          </div>
        }
      >
        <KnowledgeContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function KnowledgeContent({ searchParams }: Pick<PageProps<"/knowledge">, "searchParams">) {
  await connection(); // "7 ngày qua" phụ thuộc ngày hôm nay
  const { field, level } = await searchParams;
  const today = todayVN();
  const weekAgo = addDays(today, -6);
  const [data, fields] = await Promise.all([getKnowledge(), getKnowledgeFields()]);

  const recent = data.filter((n) => noteDay(n) >= weekAgo && noteDay(n) <= today).length;
  const linked = data.filter((n) => n.related.length > 0).length;
  const facts = [recent > 0 && `${recent} ghi chú trong 7 ngày qua`, linked > 0 && `${linked} ghi chú đã nối với nhau`].filter(Boolean);

  return (
    <>
      {facts.length > 0 && <p className="-mt-5 mb-8 text-sm text-ink-3 tabular-nums">{facts.join(", ")}.</p>}
      <KnowledgeBoard
        notes={data}
        fields={fields}
        initialField={typeof field === "string" && field ? field : null}
        initialLevel={KNOWLEDGE_LEVELS.find((l) => l === level) ?? null}
      />
    </>
  );
}
