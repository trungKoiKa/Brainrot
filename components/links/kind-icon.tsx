import { CalendarDaysIcon, CircleCheckIcon, FileTextIcon, FolderIcon, RepeatIcon, TagIcon, TargetIcon, type LucideIcon } from "lucide-react";
import { KIND_LABEL, type RealKind } from "@/lib/links/types";

const ICON: Record<RealKind, LucideIcon> = {
  task: CircleCheckIcon,
  goal: TargetIcon,
  note: FileTextIcon,
  habit: RepeatIcon,
  project: FolderIcon,
  field: TagIcon,
  day: CalendarDaysIcon,
};

/** Biểu tượng loại mục, có tên loại cho trình đọc màn hình. */
export function KindIcon({ kind, className = "" }: { kind: RealKind; className?: string }) {
  const Icon = ICON[kind];
  return <Icon role="img" aria-label={KIND_LABEL[kind]} className={`size-4 shrink-0 text-ink-3 ${className}`} />;
}
