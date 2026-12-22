import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { CommandPalette } from "@/components/links/command-palette";
import { DataStamp } from "@/components/links/data-stamp";
import { ItemDrawer } from "@/components/links/item-drawer";
import { SidebarAccount } from "@/components/sidebar-account";
import { getProfile } from "@/lib/db/data";

// Layout cho các trang sau đăng nhập (route group "(app)" không đổi URL). Chân sidebar đọc hồ sơ của từng người
// (tên, hạn đếm ngược) → nằm trong Suspense riêng để phần còn lại của khung vẫn prerender được.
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
      <Suspense fallback={null}>
        <Stamp />
      </Suspense>
    </AppShell>
  );
}

async function Account() {
  await connection();
  const profile = await getProfile();
  return <SidebarAccount name={profile.name} target={profile.target.date ? { date: profile.target.date, label: profile.target.label } : null} />;
}

const now = () => Date.now();

/** Đổi mỗi lần server vẽ lại layout (sau refreshData) → ngăn chi tiết và Ctrl+K biết phải đọc lại. */
async function Stamp() {
  await connection();
  return <DataStamp value={now()} />;
}
