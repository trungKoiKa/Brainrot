import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { logoutAction } from "@/app/actions/account";
import { PageHeader } from "@/components/page-header";
import { ExportRow, InstallRow, ReminderRow } from "@/components/settings/device-rows";
import { CountdownForm, DeleteAccountForm, FieldManager, PasswordForm, ProfileForm, ProjectManager, RecoveryForm, SettingRow, ThemeChoice } from "@/components/settings/settings-forms";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/date";
import { pushPublicKey } from "@/lib/push";
import { getFieldsWithCounts, getProfile, getProjectsWithCounts } from "@/lib/db/data";

export const metadata: Metadata = { title: "Cài đặt" };

// SPEC.md mục 5.5: một danh sách, mỗi dòng cho thấy giá trị đang đặt, bấm để sửa tại chỗ.
export default function SettingsPage() {
  return (
    <div className="slim">
      <PageHeader title="Cài đặt" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}

async function SettingsContent() {
  await connection();
  const [profile, projects, fields] = await Promise.all([getProfile(), getProjectsWithCounts(), getFieldsWithCounts()]);
  return (
    <>
      <div className="border-t border-line">
        <SettingRow title="Tên" value={profile.name.trim() || "Chưa đặt"}>
          <ProfileForm name={profile.name} />
        </SettingRow>
        <SettingRow title="Đếm ngược" value={profile.target.date ? `${profile.target.label}, ${formatDay(profile.target.date)}` : "Chưa đặt"}>
          <CountdownForm date={profile.target.date ?? ""} label={profile.target.date ? profile.target.label : ""} />
        </SettingRow>
        <SettingRow title="Dự án của việc" value={projects.length || "Chưa có"}>
          <ProjectManager projects={projects} />
        </SettingRow>
        <SettingRow title="Lĩnh vực của ghi chú" value={fields.length || "Chưa có"}>
          <FieldManager fields={fields} />
        </SettingRow>
        <div className="flex min-h-14 items-center border-b border-line">
          Nền
          <ThemeChoice />
        </div>
        <ReminderRow publicKey={pushPublicKey()} />
        <InstallRow />
      </div>

      <div className="mt-10 border-t border-line">
        {profile.email && (
          <div className="flex min-h-14 items-center gap-4 border-b border-line">
            Email
            <span className="ml-auto min-w-0 truncate text-muted-foreground">{profile.email}</span>
          </div>
        )}
        <ExportRow />
        <SettingRow title="Đổi mật khẩu">
          <PasswordForm />
        </SettingRow>
        <SettingRow title="Mã lấy lại mật khẩu">
          <RecoveryForm />
        </SettingRow>
        <SettingRow title="Xoá tài khoản">
          <DeleteAccountForm />
        </SettingRow>
        <form action={logoutAction} className="border-b border-line">
          <button type="submit" className="flex min-h-14 w-full items-center text-left hover:text-primary">
            Đăng xuất
          </button>
        </form>
      </div>
    </>
  );
}
