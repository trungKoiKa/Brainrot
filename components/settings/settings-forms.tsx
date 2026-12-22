"use client";

import { useActionState, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { ChevronDownIcon } from "lucide-react";
import {
  changePasswordAction,
  createProjectAction,
  deleteAccountAction,
  deleteProjectAction,
  renameProjectAction,
  showRecoveryCodeAction,
  updateCountdownAction,
  updateProfileAction,
  type AccountState,
} from "@/app/actions/account";
import { createFieldAction, deleteFieldAction, renameFieldAction } from "@/app/actions/knowledge";
import { AddLine } from "@/components/add-line";
import { DeadlineField } from "@/components/deadline-field";
import { fieldClass, Status } from "@/components/form-bits";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PasswordInput } from "@/components/password-input";
import { RecoveryCode } from "@/components/recovery-code";
import { TextTabs } from "@/components/text-tabs";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { focusSoon } from "@/lib/focus";
import { reach } from "@/lib/reach";
import { applyPage, storeTheme, type Theme } from "@/lib/theme";

// Trùng MIN_PASSWORD_LENGTH ở lib/password.ts (file đó dùng node:crypto nên không import vào bundle trình duyệt)
const MIN_PASSWORD_LENGTH = 8;
// Một trường: nhãn → ô nhập → gợi ý, xếp dọc
const label = "flex flex-col gap-1.5";
const labelText = "font-semibold";
const hint = "text-[0.9375rem] text-muted-foreground";

/** Một dòng cài đặt: tên bên trái, giá trị hiện tại bên phải; bấm thì mở chỗ sửa ngay bên dưới. */
export function SettingRow({ title, value, children }: { title: string; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Collapsible className="border-b border-line">
      <CollapsibleTrigger className="group flex min-h-14 w-full items-center gap-4 py-2 text-left hover:text-primary">
        <span className="min-w-[min(6rem,40vw)] break-words">{title}</span>
        {value && <span className="ml-auto min-w-0 truncate text-muted-foreground">{value}</span>}
        <ChevronDownIcon aria-hidden="true" className={`size-5 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180 ${value ? "" : "ml-auto"}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2 pb-7">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** Tên hiển thị ở góc phải trên. */
export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>((prev, form) => reach(() => updateProfileAction(prev, form)), {});
  return (
    <form action={action} className="max-w-md space-y-2">
      <div className="flex gap-2">
        <Input name="name" aria-label="Tên của bạn" defaultValue={name} maxLength={60} required autoComplete="name" className="min-w-0 flex-1" />
        <Button type="submit" disabled={pending} className="h-12">
          {pending ? "Đang lưu…" : "Lưu"}
        </Button>
      </div>
      <Status state={state} />
    </form>
  );
}

const watchTheme = (changed: () => void) => {
  const o = new MutationObserver(changed);
  o.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => o.disconnect();
};

/** Nền sáng / tối. */
export function ThemeChoice() {
  const theme = useSyncExternalStore<Theme | "">(
    watchTheme,
    () => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"),
    () => "",
  );
  return (
    <TextTabs
      label="Nền"
      value={theme}
      options={[
        { value: "light", label: "Sáng" },
        { value: "dark", label: "Tối" },
      ]}
      onChange={(t) => {
        if (!t) return;
        storeTheme(t);
        applyPage(t);
      }}
      className="ml-auto -mr-3"
    />
  );
}

/** Đếm ngược tới một ngày, hiện ở đầu trang Hôm nay. */
export function CountdownForm({ date: saved, label: savedLabel }: { date: string; label: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>((prev, form) => reach(() => updateCountdownAction(prev, form)), {});
  const [date, setDate] = useState(saved);
  return (
    <form action={action} className="max-w-sm space-y-4">
      <label className={label}>
        <span className={labelText}>Tên ngày đó, hiện ở Hôm nay</span>
        <Input name="targetLabel" defaultValue={savedLabel} maxLength={40} autoComplete="off" />
      </label>
      <div className={label}>
        <span className={labelText}>Ngày</span>
        <DeadlineField
          name="targetDate"
          label="Chọn ngày"
          valueLabel=""
          value={date}
          onChange={setDate}
          triggerClass={`${fieldClass} justify-between text-left ${date ? "" : "text-muted-foreground"}`}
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
    const res = await reach(() => changePasswordAction(prev, form));
    if (res.ok) setV(EMPTY_PASSWORDS);
    return res;
  }, {});
  const set = (key: keyof typeof EMPTY_PASSWORDS) => (e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, [key]: e.target.value }));
  const short = v.next.length > 0 && v.next.length < MIN_PASSWORD_LENGTH;
  const mismatch = v.confirm.length > 0 && v.confirm !== v.next;
  return (
    <form action={action} className="max-w-sm space-y-4">
      <label className={label}>
        <span className={labelText}>Mật khẩu hiện tại</span>
        <PasswordInput name="current" required autoComplete="current-password" value={v.current} onChange={set("current")} />
      </label>
      <label className={label}>
        <span className={labelText}>Mật khẩu mới</span>
        <PasswordInput
          name="next"
         
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={v.next}
          onChange={set("next")}
          aria-invalid={short || undefined}
          aria-describedby="pw-next-hint"
        />
        <span id="pw-next-hint" className={short ? "text-[0.9375rem] text-danger" : hint}>
          Từ {MIN_PASSWORD_LENGTH} ký tự trở lên{short ? `, bạn mới gõ ${v.next.length}` : ""}.
        </span>
      </label>
      <label className={label}>
        <span className={labelText}>Nhập lại mật khẩu mới</span>
        <PasswordInput
          name="confirm"
         
          required
          autoComplete="new-password"
          value={v.confirm}
          onChange={set("confirm")}
          aria-invalid={mismatch || undefined}
          aria-describedby="pw-confirm-hint"
        />
        <span id="pw-confirm-hint" role={mismatch ? "alert" : undefined} className="text-[0.9375rem] text-danger empty:hidden">
          {mismatch ? "Chưa khớp với mật khẩu mới." : ""}
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || short || mismatch}>
          {pending ? "Đang đổi…" : "Đổi mật khẩu"}
        </Button>
        <Status state={state} />
      </div>
      {state.code && <RecoveryCode code={state.code} />}
    </form>
  );
}

/** Xem lại mã lấy lại mật khẩu, sau khi nhập mật khẩu. */
export function RecoveryForm() {
  const [state, action, pending] = useActionState<AccountState, FormData>((prev, form) => reach(() => showRecoveryCodeAction(prev, form)), {});
  if (state.code) return <RecoveryCode code={state.code} />;
  return (
    <form action={action} className="max-w-sm space-y-4">
      <p>Quên mật khẩu thì mã này mở lại được tài khoản. Nhập mật khẩu để xem.</p>
      <label className={label}>
        <span className={labelText}>Mật khẩu</span>
        <PasswordInput name="password" required autoComplete="current-password" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang kiểm tra…" : "Xem mã"}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

type ListState = { ok?: boolean; message?: string };
type ListItem = { id: string; name: string; count: number };

/**
 * Danh sách tên của riêng mình: dòng thêm ở đầu, bấm tên để đổi hoặc xoá. Còn mục gắn vào thì server không cho xoá và trả câu giải thích.
 * Dùng cho Dự án (SPEC.md mục 5.5) và Lĩnh vực (mục 5.6).
 */
function NameListManager({
  items,
  noun,
  countNoun,
  createAction,
  renameAction,
  deleteAction,
}: {
  items: ListItem[];
  /** "dự án" / "lĩnh vực" */
  noun: string;
  /** "việc" / "ghi chú" */
  countNoun: string;
  createAction: (prev: ListState, form: FormData) => Promise<ListState>;
  renameAction: (id: string, name: string) => Promise<ListState>;
  deleteAction: (id: string) => Promise<ListState>;
}) {
  const { line, add } = useAddLine();
  const [note, setNote] = useState<ListState>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  const run = (fn: () => Promise<ListState>) =>
    startTransition(async () => {
      setNote(await reach(fn));
    });

  const create = (name: string) => {
    const form = new FormData();
    form.set("name", name);
    return createAction({}, form);
  };

  /** Đóng ô sửa thì đưa con trỏ về đúng tên vừa sửa */
  const close = (id: string) => {
    setEditing(null);
    focusSoon(`[data-name-id="${id}"]`);
  };

  return (
    <div ref={box}>
      <AddLine
        label={`Thêm ${noun}`}
        {...line}
        maxLength={40}
        onSubmit={() =>
          add(async (name) => {
            const res = await reach(() => create(name));
            setNote(res.ok ? res : {});
            return res.ok ? null : (res.message ?? "Chưa thêm được.");
          })
        }
      />
      <ul>
        {items.map((p) => (
          <li key={p.id} className="border-b border-line">
            {editing === p.id ? (
              <form
                className="flex flex-wrap items-center gap-2 py-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    const res = await renameAction(p.id, draft);
                    if (res.ok) close(p.id);
                    return res;
                  });
                }}
              >
                <Input autoFocus aria-label={`Tên ${noun}`} value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && close(p.id)} className="max-md:basis-full md:min-w-40 md:flex-1" />
                <Button type="submit" disabled={busy}>
                  Lưu
                </Button>
                <Button type="button" variant="ghost" onClick={() => close(p.id)}>
                  Huỷ
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  aria-label={`Xoá ${noun} ${p.name}`}
                  onClick={() =>
                    run(async () => {
                      const res = await deleteAction(p.id);
                      if (res.ok) {
                        setEditing(null);
                        box.current?.querySelector("input")?.focus();
                        undoToast(`Đã xoá ${noun} “${p.name}”`, () => run(() => create(p.name)));
                        return {};
                      }
                      return res;
                    })
                  }
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                >
                  Xoá
                </Button>
              </form>
            ) : (
              <button
                type="button"
                data-name-id={p.id}
                aria-label={`Sửa ${noun} ${p.name}`}
                onClick={() => {
                  setEditing(p.id);
                  setDraft(p.name);
                  setNote({});
                }}
                className="flex min-h-12.5 w-full items-center gap-4 py-2 text-left hover:text-primary"
              >
                <span className="min-w-0 flex-1 break-words">{p.name}</span>
                {p.count > 0 && <span className="text-[0.9375rem] whitespace-nowrap text-muted-foreground tabular-nums">{`${p.count} ${countNoun}`}</span>}
              </button>
            )}
          </li>
        ))}
      </ul>
      <Status state={note} />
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
      createAction={createFieldAction}
      renameAction={renameFieldAction}
      deleteAction={deleteFieldAction}
    />
  );
}

/** Xoá tài khoản + toàn bộ dữ liệu: gõ lại email và nhập mật khẩu; không hoàn tác được (SPEC.md mục 4C). */
export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<AccountState, FormData>((prev, form) => reach(() => deleteAccountAction(prev, form)), {});
  return (
    <form action={action} className="max-w-sm space-y-4">
      <p className="text-muted-foreground">
        <strong className="font-semibold text-foreground">Toàn bộ</strong> việc, thói quen, mục tiêu, nhật ký và ghi chú của bạn sẽ mất hẳn, không lấy lại được.
      </p>
      <label className={label}>
        <span className={labelText}>Gõ lại email của bạn</span>
        <Input name="email" type="email" required autoComplete="off" />
      </label>
      <label className={label}>
        <span className={labelText}>Mật khẩu</span>
        <PasswordInput name="password" required autoComplete="current-password" />
      </label>
      <Status state={state} />
      {/* Nút "nguy hiểm" của thư viện: chữ đỏ trên nền đỏ nhạt, đủ tương phản ở cả hai theme (rà soát A3) */}
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "Đang xoá…" : "Xoá hẳn tài khoản"}
      </Button>
    </form>
  );
}
