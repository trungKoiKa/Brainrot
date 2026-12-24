import { Suspense } from "react";
import { connection } from "next/server";
import { AppInstall } from "@/components/app-install";
import { DayWatch } from "@/components/day-watch";
import { OfflineSaver } from "@/components/offline";
import { AppShell } from "@/components/app-shell";
import { CommandPalette } from "@/components/links/command-palette";
import { DataStamp } from "@/components/links/data-stamp";
import { ItemDrawer } from "@/components/links/item-drawer";
import { AccountMenu } from "@/components/account-menu";
import { getProfile } from "@/lib/db/data";
import { getUserId } from "@/lib/session";

// Layout cho các trang sau đăng nhập (route group "(app)" không đổi URL). Menu ở góc đọc tên của từng người
// → nằm trong Suspense riêng để phần còn lại của khung vẫn prerender được.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      account={
        <Suspense fallback={null}>
          <Account />
        </Suspense>
      }
    >
      {children}
      {/* useSearchParams cần Suspense để khung trang vẫn prerender được */}
      <Suspense fallback={null}>
        <ItemDrawer />
      </Suspense>
      <CommandPalette />
      <AppInstall />
      <Suspense fallback={null}>
        <OfflineSaver />
      </Suspense>
      <Suspense fallback={null}>
        <Stamp />
      </Suspense>
    </AppShell>
  );
}

async function Account() {
  await connection();
  const profile = await getProfile();
  return <AccountMenu name={profile.name} />;
}

const now = () => Date.now();

/** Đổi mỗi lần server vẽ lại layout (sau refreshData) → ngăn chi tiết và Ctrl+K biết phải đọc lại. */
async function Stamp() {
  await connection();
  const user = await getUserId();
  if (!user) return null;
  const value = now();
  return (
    <>
      <DataStamp value={value} user={user} />
      <DayWatch value={value} user={user} />
    </>
  );
}
