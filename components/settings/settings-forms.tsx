"use client";

import { useActionState, useState, useTransition } from "react";
import { ChevronRightIcon, PlusIcon } from "lucide-react";
import {
  changePasswordAction,
  createProjectAction,
  deleteAccountAction,
  deleteProjectAction,
  renameProjectAction,
  updateCountdownAction,
  updateProfileAction,
  type AccountState,
} from "@/app/actions/account";
import { createFieldAction, deleteFieldAction, renameFieldAction } from "@/app/actions/knowledge";
import { DeadlineField } from "@/components/deadline-field";
import { Status } from "@/components/form-bits";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";

// Trùng MIN_PASSWORD_LENGTH ở lib/password.ts (file đó dùng node:crypto nên không import vào bundle trình duyệt)
const MIN_PASSWORD_LENGTH = 8;
// Một trường: nhãn → ô nhập → gợi ý, xếp dọc
const label = "flex flex-col gap-1.5";
const labelText = "font-medium";
const hint = "text-[0.8125rem] text-muted-foreground";

/** Một mục thu gọn sẵn trong khối Cài đặt: bấm tên mới bày nội dung. */
export function Fold({ title, hint: note, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group -mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-muted">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          {note && <span className="block text-[0.8125rem] text-muted-foreground">{note}</span>}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2 pb-4">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** Tên hiển thị. Email chỉ để xem. */
export function ProfileForm({ email, name }: { email: string | null; name: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(updateProfileAction, {});
  return (
    <form action={action} className="space-y-2 text-[0.9375rem]">
      <label className={label}>
        <span className={labelText}>Tên của bạn</span>
        <span className="flex gap-2">
          <Input name="name" defaultValue={name} maxLength={60} required autoComplete="name" className="flex-1" />
          <Button type="submit" disabled={pending}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
        </span>
      </label>
      <Status state={state} />
      {email && (
        <p className={hint}>
          Đăng nhập bằng <span className="break-all">{email}</span>
        </p>
      )}
    </form>
  );
}

/** Đếm ngược tới một ngày, hiện ở đầu trang Hôm nay. */
export function CountdownForm({ date: saved, label: savedLabel }: { date: string; label: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(updateCountdownAction, {});
  const [date, setDate] = useState(saved);
  return (
    <form action={action} className="max-w-sm space-y-4 text-[0.9375rem]">
      <label className={label}>
        <span className={labelText}>Tên của ngày đó</span>
        <Input name="targetLabel" defaultValue={savedLabel} maxLength={40} placeholder="Ví dụ: sinh nhật mẹ" autoComplete="off" />
      </label>
      <div className={label}>
        <span className={labelText}>Ngày</span>
        <DeadlineField
          name="targetDate"
          label="Chọn ngày"
          valueLabel=""
          value={date}
          onChange={setDate}
          triggerClass="flex h-10 items-center justify-between rounded-lg border border-input bg-surface px-3 text-left max-md:h-11"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

const EMPTY_PASSWORDS = { current: "", next: "", confirm: "" };

/**
 * Đổi mật khẩu. Ô nhập có kiểm soát: sai thì giữ nguyên những gì đã gõ (rà soát A2 lỗi 3), chỉ xoá khi đổi xong.
 * Kiểm tra ngay ở trình duyệt: độ dài tối thiểu và hai ô mật khẩu mới phải khớp; server vẫn kiểm tra lại.
 */
export function PasswordForm() {
  const [v, setV] = useState(EMPTY_PASSWORDS);
  const [state, action, pending] = useActionState<AccountState, FormData>(async (prev, form) => {
    const res = await changePasswordAction(prev, form);
    if (res.ok) setV(EMPTY_PASSWORDS);
    return res;
  }, {});
  const set = (key: keyof typeof EMPTY_PASSWORDS) => (e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, [key]: e.target.value }));
  const short = v.next.length > 0 && v.next.length < MIN_PASSWORD_LENGTH;
  const mismatch = v.confirm.length > 0 && v.confirm !== v.next;
  return (
    <form action={action} className="max-w-sm space-y-4 text-[0.9375rem]">
      <label className={label}>
        <span className={labelText}>Mật khẩu hiện tại</span>
        <Input name="current" type="password" required autoComplete="current-password" value={v.current} onChange={set("current")} />
      </label>
      <label className={label}>
        <span className={labelText}>Mật khẩu mới</span>
        <Input
          name="next"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={v.next}
          onChange={set("next")}
          aria-invalid={short || undefined}
          aria-describedby="pw-next-hint"
         
        />
        <span id="pw-next-hint" className={short ? "text-[0.8125rem] text-danger" : hint}>
          Từ {MIN_PASSWORD_LENGTH} ký tự trở lên{short ? `, bạn mới gõ ${v.next.length}` : ""}.
        </span>
      </label>
      <label className={label}>
        <span className={labelText}>Nhập lại mật khẩu mới</span>
        <Input
          name="confirm"
          type="password"
          required
          autoComplete="new-password"
          value={v.confirm}
          onChange={set("confirm")}
          aria-invalid={mismatch || undefined}
          aria-describedby="pw-confirm-hint"
         
        />
        <span id="pw-confirm-hint" role={mismatch ? "alert" : undefined} className="text-[0.8125rem] text-danger empty:hidden">
          {mismatch ? "Chưa khớp với mật khẩu mới." : ""}
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || short || mismatch}>
          {pending ? "Đang đổi…" : "Đổi mật khẩu"}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

type ListState = { ok?: boolean; message?: string };
type ListItem = { id: string; name: string; count: number };

/**
 * Danh sách tên của riêng mình: thêm, đổi tên tại chỗ, xoá khi không còn mục nào gắn (còn thì server trả câu giải thích).
 * Dùng cho Dự án (SPEC.md mục 5.5) và Lĩnh vực (mục 5.6).
 */
function NameListManager({
  items,
  noun,
  countNoun,
  example,
  createAction,
  renameAction,
  deleteAction,
}: {
  items: ListItem[];
  /** "dự án" / "lĩnh vực" */
  noun: string;
  /** "việc" / "ghi chú" */
  countNoun: string;
  /** Chữ mờ trong ô thêm */
  example: string;
  createAction: (prev: ListState, form: FormData) => Promise<ListState>;
  renameAction: (id: string, name: string) => Promise<ListState>;
  deleteAction: (id: string) => Promise<ListState>;
}) {
  const [state, action, pending] = useActionState<ListState, FormData>(createAction, {});
  const [note, setNote] = useState<ListState>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, startTransition] = useTransition();

  const run = (fn: () => Promise<ListState>) =>
    startTransition(async () => {
      setNote(await fn());
    });

  return (
    <div className="space-y-3 text-[0.9375rem]">
      <form action={action} onSubmit={() => setNote({})} className="flex gap-2" key={state.ok ? `ok-${state.message}` : "form"}>
        <Input name="name" aria-label={`Tên ${noun} mới`} placeholder={example} maxLength={40} required autoComplete="off" className="min-w-0 flex-1" />
        <Button type="submit" variant="secondary" disabled={pending}>
          <PlusIcon aria-hidden="true" />
          {pending ? "Đang thêm…" : "Thêm"}
        </Button>
      </form>
      <Status state={note.message ? note : state} />
      {items.length > 0 && (
        <ul className="-mx-2">
          {items.map((p) => (
            <li key={p.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-1 hover:bg-surface-muted">
              {editing === p.id ? (
                <form
                  className="flex min-w-0 flex-1 flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      const res = await renameAction(p.id, draft);
                      if (res.ok) setEditing(null);
                      return res;
                    });
                  }}
                >
                  <Input
                    autoFocus
                    aria-label={`Đổi tên ${noun} ${p.name}`}
                    value={draft}
                    maxLength={40}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                    className="min-w-40 flex-1"
                   
                  />
                  <Button type="submit" disabled={busy}>
                    Lưu
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                    Huỷ
                  </Button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{p.name}</span>
                    <span className="block text-[0.8125rem] text-muted-foreground tabular-nums">
                      {p.count > 0 ? `${p.count} ${countNoun}` : `Chưa có ${countNoun}`}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setEditing(p.id);
                      setDraft(p.name);
                      setNote({});
                    }}
                    aria-label={`Đổi tên ${noun} ${p.name}`}
                    className="px-3 text-primary"
                  >
                    Đổi tên
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Xoá ${noun} ${p.name}`}
                    onClick={() => run(() => deleteAction(p.id))}
                    className="px-3 text-danger hover:bg-danger-soft hover:text-danger"
                  >
                    Xoá
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Dự án của riêng mình: xoá chỉ khi không còn việc. */
export function ProjectManager({ projects }: { projects: { id: string; name: string; tasks: number }[] }) {
  return (
    <NameListManager
      items={projects.map((p) => ({ id: p.id, name: p.name, count: p.tasks }))}
      noun="dự án"
      countNoun="việc"
      example="Ví dụ: Sửa nhà"
      createAction={createProjectAction}
      renameAction={renameProjectAction}
      deleteAction={deleteProjectAction}
    />
  );
}

/** Lĩnh vực của ghi chú (SPEC.md mục 5.6): xoá chỉ khi không còn ghi chú. */
export function FieldManager({ fields }: { fields: { id: string; name: string; notes: number }[] }) {
  return (
    <NameListManager
      items={fields.map((f) => ({ id: f.id, name: f.name, count: f.notes }))}
      noun="lĩnh vực"
      countNoun="ghi chú"
      example="Ví dụ: Nấu ăn"
      createAction={createFieldAction}
      renameAction={renameFieldAction}
      deleteAction={deleteFieldAction}
    />
  );
}

/** Xoá tài khoản + toàn bộ dữ liệu: gõ lại email và nhập mật khẩu; không hoàn tác được (SPEC.md mục 4C). */
export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<AccountState, FormData>(deleteAccountAction, {});
  return (
    <form action={action} className="max-w-sm space-y-4 text-[0.9375rem]">
      <p className="text-muted-foreground">
        <strong className="font-semibold text-foreground">Toàn bộ</strong> việc, thói quen, mục tiêu, nhật ký và ghi chú của bạn sẽ mất hẳn, không lấy lại được.
      </p>
      <label className={label}>
        <span className={labelText}>Gõ lại email của bạn</span>
        <Input name="email" type="email" required autoComplete="off" />
      </label>
      <label className={label}>
        <span className={labelText}>Mật khẩu</span>
        <Input name="password" type="password" required autoComplete="current-password" />
      </label>
      <Status state={state} />
      {/* Nút "nguy hiểm" của thư viện: chữ đỏ trên nền đỏ nhạt, đủ tương phản ở cả hai theme (rà soát A3) */}
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "Đang xoá…" : "Xoá hẳn tài khoản"}
      </Button>
    </form>
  );
}
