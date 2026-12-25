// Bản tải về của người dùng (SPEC.md mục 5.5): một trang HTML đọc được ở mọi máy, hoặc JSON để mang sang app khác. Hàm thuần.
import { formatDay, todayVN } from "./date";
import { sayPerWeek } from "./habits";
import { plainText } from "./links/mentions";
import { periodLabel, periodOf, type Level } from "./period";
import { REFLECTION_QUESTIONS, type ReflectionFields } from "./reflections";
import { sayRepeat } from "./repeat";

export type ExportData = {
  name: string;
  email: string | null;
  countdown: { date: string; label: string } | null;
  projects: string[];
  fields: string[];
  tasks: { title: string; status: string; project: string | null; priority: string | null; plannedOn: string | null; deadline: string | null; doneOn: string | null; repeat: string | null; note: string; createdAt: string }[];
  habits: { name: string; fromMonth: string; toMonth: string | null; perWeek: number | null; days: string[]; /** Các lần tạm nghỉ đã xong, từ `from` tới trước `to` */ pauses: { from: string; to: string }[] }[];
  goals: { title: string; level: Level; start: string; done: boolean; partOf: string | null; habit: string | null; habitPercent: number | null; tasks: string[] }[];
  journal: { day: string; done: string; dropped: string; learned: string }[];
  reflections: ({ level: Level; start: string } & ReflectionFields)[];
  ideas: { text: string; createdAt: string }[];
  notes: { title: string; field: string | null; level: string; summary: string; sourceUrl: string | null; learnedOn: string | null; related: string[] }[];
};

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);
/** Chữ người dùng gõ: bỏ mã link, giữ xuống dòng */
const text = (s: string) => escapeHtml(plainText(s)).replace(/\n/g, "<br>");

const section = (title: string, count: number, body: string) => (count ? `<h2>${title} (${count})</h2>\n${body}\n` : "");
const list = (items: string[]) => `<ul>\n${items.map((i) => `<li>${i}</li>`).join("\n")}\n</ul>`;
const small = (parts: (string | null | false | undefined)[]) => {
  const said = parts.filter(Boolean);
  return said.length ? ` <small>${said.join(", ")}</small>` : "";
};
const lines = (pairs: [label: string, value: string][]) =>
  pairs
    .filter(([, v]) => v.trim())
    .map(([l, v]) => `<p><b>${l}</b><br>${text(v)}</p>`)
    .join("\n");

function taskItem(t: ExportData["tasks"][number]): string {
  const facts = small([
    t.project && escapeHtml(t.project),
    t.status === "Xong" ? t.doneOn && `xong ${formatDay(t.doneOn)}` : t.plannedOn && `làm ${formatDay(t.plannedOn)}`,
    t.deadline && `hạn ${formatDay(t.deadline)}`,
    t.status !== "Xong" && t.repeat && `lặp lại ${sayRepeat(t.repeat)}`,
  ]);
  return `${text(t.title)}${facts}${t.note.trim() ? `<p>${text(t.note)}</p>` : ""}`;
}

/** Trang HTML tự đứng một mình: mở bằng trình duyệt nào cũng đọc và in được. */
export function exportHtml(d: ExportData, now: Date = new Date()): string {
  const open = d.tasks.filter((t) => t.status !== "Xong");
  const done = d.tasks.filter((t) => t.status === "Xong").sort((a, b) => (b.doneOn ?? "").localeCompare(a.doneOn ?? ""));
  const day = formatDay(todayVN(now));
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brainrot, ${day}</title>
<style>
body { max-width: 44rem; margin: 2rem auto; padding: 0 1rem; font: 1.0625rem/1.55 system-ui, sans-serif; color: #16201b; }
h1, h2 { color: #00653c; line-height: 1.2; }
h2 { margin-top: 3rem; border-bottom: 2px solid; }
h3 { margin: 2rem 0 .25rem; }
p { margin: .35rem 0; }
li { margin: .4rem 0; }
small { color: #54625a; font-size: .9375rem; }
</style>
</head>
<body>
<h1>${d.name.trim() ? escapeHtml(d.name.trim()) : "Brainrot"}</h1>
<p>Tải về ngày ${day}.</p>
${section("Việc chưa xong", open.length, list(open.map(taskItem)))}${section("Việc đã xong", done.length, list(done.map(taskItem)))}${section(
    "Mục tiêu",
    d.goals.length,
    list(d.goals.map((g) => `${text(g.title)}${small([periodLabel(periodOf(g.level, g.start)), g.done && "đã xong", g.partOf && `thuộc “${text(g.partOf)}”`, g.habit && `theo thói quen “${escapeHtml(g.habit)}”`])}${g.tasks.length ? list(g.tasks.map(text)) : ""}`)),
  )}${section("Thói quen", d.habits.length, d.habits.map((h) => `<h3>${escapeHtml(h.name)}${small([!!h.perWeek && sayPerWeek(h.perWeek)])}</h3>\n<p>${h.days.length ? `Đã làm ${h.days.length} ngày: ${h.days.map((x) => formatDay(x)).join(", ")}` : "Chưa có ngày nào"}</p>`).join("\n"))}${section(
    "Nhật ký",
    d.journal.length,
    d.journal
      .map((l) => `<h3>${formatDay(l.day)}</h3>\n${lines([["Hôm nay thế nào?", l.done], ["Còn dở", l.dropped], ["Học được", l.learned]])}`)
      .join("\n"),
  )}${section(
    "Nhìn lại",
    d.reflections.length,
    d.reflections
      .map((r) => `<h3>${periodLabel(periodOf(r.level, r.start))}</h3>\n${lines([["Châm ngôn", r.motto], ...REFLECTION_QUESTIONS.map((q): [string, string] => [q.label, r[q.key]])])}`)
      .join("\n"),
  )}${section(
    "Ghi chú",
    d.notes.length,
    d.notes
      .map((n) => `<h3>${text(n.title)}</h3>\n<p>${small([n.field && escapeHtml(n.field), n.learnedOn && formatDay(n.learnedOn), n.related.length > 0 && `liên quan: ${n.related.map(text).join("; ")}`]).trim()}</p>\n<p>${text(n.summary)}</p>${n.sourceUrl ? `\n<p><small>Nguồn: ${escapeHtml(n.sourceUrl)}</small></p>` : ""}`)
      .join("\n"),
  )}${section("Ý tưởng", d.ideas.length, list(d.ideas.map((i) => `${text(i.text)}${small([formatDay(todayVN(new Date(i.createdAt)))])}`)))}
</body>
</html>
`;
}
