import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { LogOutIcon } from "lucide-react";
import { logoutAction } from "@/app/actions/account";
import { Card } from "@/components/card";
import { PageHeader } from "@/components/page-header";
import { CountdownForm, DeleteAccountForm, FieldManager, Fold, PasswordForm, ProfileForm, ProjectManager } from "@/components/settings/settings-forms";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/date";
import { getFieldsWithCounts, getProfile, getProjectsWithCounts } from "@/lib/db/data";

export const metadata: Metadata = { title: "Cài đặt · Brainrot" };

// SPEC.md mục 5.5: ba khối. Thứ hay dùng bày sẵn, còn lại thu gọn. Đăng xuất và sáng / tối phải có ở đây vì điện thoại
// không có thanh bên.
export default function SettingsPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader title="Cài đặt" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        }
      >
        <SettingsContent />
      </Suspense>
    </div>
  );
}

async function SettingsContent() {
  await connection();
  const [profile, projects, fields] = await Promise.all([getProfile(), getProjectsWithCounts(), getFieldsWithCounts()]);
  return (
    <div className="flex flex-col gap-6">
      <Card title="Của bạn">
        <ProfileForm email={profile.email} name={profile.name} />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <form action={logoutAction}>
            <Button type="submit" variant="secondary">
              <LogOutIcon aria-hidden="true" />
              Đăng xuất
            </Button>
          </form>
          <div className="flex items-center gap-3 text-[0.9375rem]">
            <span aria-hidden="true">Nền sáng hoặc tối</span>
            <ThemeToggle className="size-10 border-input text-foreground max-md:size-11" />
          </div>
        </div>
      </Card>
      <Card title="Sắp xếp">
        <Fold title="Đếm ngược tới một ngày" hint={profile.target.date ? `${profile.target.label}, ${formatDay(profile.target.date)}` : "Hiện ở đầu trang Hôm nay"}>
          <CountdownForm date={profile.target.date ?? ""} label={profile.target.date ? profile.target.label : ""} />
        </Fold>
        <Fold title="Dự án" hint={projects.length ? `${projects.length} dự án, để gom các việc liên quan` : "Để gom các việc liên quan, ví dụ “Sửa nhà”"}>
          <ProjectManager projects={projects} />
        </Fold>
        <Fold title="Lĩnh vực" hint={fields.length ? `${fields.length} lĩnh vực, để gom ghi chú cùng chủ đề` : "Để gom ghi chú cùng chủ đề, ví dụ “Nấu ăn”"}>
          <FieldManager fields={fields} />
        </Fold>
      </Card>
      <Card title="Tài khoản">
        <Fold title="Đổi mật khẩu">
          <PasswordForm />
        </Fold>
        <Fold title="Xoá tài khoản">
          <DeleteAccountForm />
        </Fold>
      </Card>
    </div>
  );
}
