# v2 — hợp đồng giữa các phần (xoá khi xong)

Nền đã có: `lib/links/{types,mentions,open}.ts`, `components/links/{item-link,mention-text,mention-textarea}.tsx`, token trong
`app/globals.css`, `Card` (không còn khung), `PageHeader` (bỏ `kicker`), `lib/goals.ts` (`canParent`, `parentOptions`, `goalChain`).

## Ai sở hữu file nào (chỉ sửa file của mình; cần đổi file người khác thì ghi vào báo cáo cuối)

| Phòng | File |
|---|---|
| A dữ liệu | `lib/db/**`, `lib/links/**`, `app/actions/**`, `app/api/**`, `proxy.ts`, `lib/{task-form,knowledge,habits,goals,ids}.ts`, `lib/graph/build.ts`, `types.ts` và mọi `*.test.ts` |
| B ngăn chi tiết | `components/links/**`, `app/(app)/layout.tsx`, `components/ui/sheet.tsx` |
| C khung và Dashboard | `app/globals.css`, `components/{app-shell,sidebar,sidebar-account,card,page-header,pill,readout,filter-row,form-bits,native-select,deadline-field,error-notice,theme-toggle}.tsx`, `components/ui/**` trừ sheet, `components/{dashboard,settings}/**`, `app/(app)/{dashboard,settings,error}*`, `app/login/**`, `lib/dashboard/**`, `DESIGN.md` |
| D Today và Tasks | `app/(app)/{today,tasks}/**`, `components/{today,tasks}/**`, `lib/{today,quick-capture}.ts` |
| E Goal và Thói quen | `app/(app)/goals/**`, `components/{goals,habits}/**`, `lib/week-days.ts` |
| F Journal, Knowledge, Brain | `app/(app)/{journal,knowledge,brain}/**`, `components/{journal,knowledge,brain}/**`, `lib/journal.ts`, `lib/graph/search.ts` |

## Dữ liệu (A viết, mọi người gọi theo đúng chữ ký này; chưa có thì cứ import, tsc sẽ hết lỗi khi A xong)

```ts
// lib/db/data.ts
getIdeas(): Promise<Idea[]>            // Idea = { id; text; createdTime } trong lib/types.ts, mới nhất trước
getAllDailyLogs(): Promise<DailyLog[]> // mọi ngày, mới nhất trước
// app/actions/tasks.ts
createTaskAction(prev, form)           // nhận thêm ô `goal` (id mục tiêu, tuỳ chọn); trả { ok, message, at, id }
updateDoneTaskAction(id, { title, note }): OkResult   // việc đã xong: chỉ sửa chữ, giữ Ngày xong
// app/actions/habits.ts
toggleHabitDayAction(day, habitId, on): OkResult      // thay setDayHabitsAction
// app/actions/capture.ts
saveDailyLogAction(prev, form)         // nhận thêm ô `day` (≤ ngày làm việc hôm nay)
// app/actions/ideas.ts
deleteIdeaAction(id): { ok: true; idea: Idea } | { ok: false; error }
restoreIdeaAction(idea): OkResult
convertIdeaAction(id, to: "task" | "note"): { ok: true; id; idea: Idea } | { ok: false; error }
undoConvertIdeaAction(to, id, idea): OkResult
// app/actions/knowledge.ts
quickNoteAction({ title, summary?, learnedOn? }): { ok: true; id } | { ok: false; error }
// app/actions/goals.ts: createGoalAction / setGoalParentAction nhận cha ở mọi cấp (canParent)
// GET /api/item?ref=<ItemRef> → 200 ItemDetail | 401 | 404 { error } ; GET /api/index → 200 IndexItem[]
// lib/links/item.ts
type ItemDetail = {
  ref: ItemRef; kind: RealKind; title: string;
  chain: LinkRow[];               // cha gần nhất trước (việc: mục tiêu của nó rồi các cha)
  facts: ItemFact[]; texts: ItemText[]; sections: ItemSection[]; // chỉ mục có dữ liệu
  pageHref: string;               // mở mục này ở trang của nó
  task?: Task; note?: Knowledge; goal?: Goal; habit?: Habit; log?: DailyLog | null; day?: string;
  habitDays?: string[];           // thói quen: các ngày đã làm trong 28 ngày qua
  options: { projects: string[]; fields: string[]; goals: { id; label }[]; parents: { id; title }[]; notes: { id; title }[]; tasks: { id; title }[] };
}
```

## Giao diện dùng chung

- `<ItemLink to={itemRef("task", id)}>` cho **mọi** tên việc, mục tiêu, ghi chú, thói quen, dự án, lĩnh vực, ngày.
- `<MentionText text>` mọi nơi hiện chữ dài; `<MentionTextarea>` thay `<Textarea>` cho Ghi chú việc, Tóm tắt, Daily Log, Nhìn lại.
- E: `<HabitToday habits={{ id, name }[]} doneByDay today />` (D gọi), `<HabitBeads days done today … />` trong `components/habits/`.
- Token mới: `bg-selected`, `bg-raised`, `text-ink-3`, `thread` (nét liên kết), `track` (nét nền). Không viết mã màu.
- Không khung hộp, không chữ mono, không nhãn nhỏ viết hoa, không số 01/02. Khoảng cách giữa các mục `gap-10`, dòng cao 48px, kẻ `row-sep`.
- Sợi chỉ chỉ vẽ khi có liên kết thật.

## Cách làm việc chung

Cùng một thư mục, cùng lúc: không commit, không đổi nhánh, không `npm run build`, không chạy `prettier` / `eslint --fix` cả repo.
Kiểm phần mình: `npx tsc --noEmit | grep <thư mục của mình>`, `npx eslint <file>`, `npx vitest run <file>`.
Chụp ảnh qua bản dev đang chạy ở cổng 3000: `PORT_APP=3000 node --env-file=.env.local "$S/shot.mjs" …`. Bản dev dùng chung database thật, chỉ
tài khoản demo; đừng tạo rác, thử xong thì hoàn tác.
