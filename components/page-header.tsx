/** Tiêu đề trang: h1 + dòng phụ; `aside` căn phải ngang tiêu đề (DESIGN.md). */
export function PageHeader({ title, subtitle, aside }: { title: string; subtitle?: React.ReactNode; /** Bỏ (nhãn nhỏ trên tiêu đề) */ kicker?: string; aside?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl leading-8 font-semibold tracking-tight text-balance md:text-[1.75rem] md:leading-9">{title}</h1>
        {subtitle && <p className="mt-1 text-[0.9375rem] text-pretty text-muted-foreground">{subtitle}</p>}
      </div>
      {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
    </header>
  );
}
