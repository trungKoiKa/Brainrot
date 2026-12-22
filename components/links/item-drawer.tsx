"use client";

// Ngăn chi tiết (SPEC.md mục 13.1): `?xem=<loại>:<id>` ở bất kỳ trang nào. Không khoá trang phía sau: bấm mục khác thì
// ngăn đổi nội dung. Đang sửa dở mà rời đi thì giữ lại form và hỏi, không mất chữ đã gõ.

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { XIcon } from "lucide-react";
import { quickNoteAction } from "@/app/actions/knowledge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ItemDetail } from "@/lib/links/item";
import { ITEM_PARAM, closeItem, openItem } from "@/lib/links/open";
import { itemRef, parseRef, type ItemRef } from "@/lib/links/types";
import { useDataStamp } from "./data-stamp";
import { ItemView } from "./item-view";
import { SESSION_EXPIRED_MESSAGE } from "./messages";

type Loaded = { ref: ItemRef; detail: ItemDetail } | { ref: ItemRef; detail: null; status: number };

const isTyping = (el: Element | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
/** Có lớp khác đang mở (lịch, menu, bảng tìm nhanh…), không tính chính ngăn này. */
const popupOpen = (panel: HTMLElement | null) =>
  [...document.querySelectorAll('[data-slot="popover-content"], [data-slot="dropdown-menu-content"], [role="dialog"][aria-modal="true"], [data-slot="alert-dialog-content"]')].some((el) => el !== panel);

/**
 * Khoá mọi thứ ngoài `panel` (không bấm, không Tab, trình đọc màn hình không vào được), trừ vùng báo `aria-live` để nút
 * Hoàn tác trong toast vẫn dùng được. Lớp mở sau (lịch, "Nhắc tới…") nằm ở phần tử mới nên không bị khoá. Trả hàm mở khoá.
 */
function lockOutside(panel: HTMLElement): () => void {
  const locked: HTMLElement[] = [];
  for (let el: HTMLElement = panel; el.parentElement && el !== document.body; el = el.parentElement) {
    for (const other of el.parentElement.children) {
      if (other === el || !(other instanceof HTMLElement) || other.inert || other.matches("script, style, next-route-announcer, [aria-live]")) continue;
      other.inert = true;
      locked.push(other);
    }
  }
  return () => locked.splice(0).forEach((el) => (el.inert = false));
}

export function ItemDrawer() {
  const raw = useSearchParams().get(ITEM_PARAM);
  const asked = parseRef(raw) ? (raw as ItemRef) : null;
  /** Mục đang sửa dở: ở lại màn hình tới khi người dùng lưu, huỷ hoặc chọn bỏ. */
  const [held, setHeld] = useState<ItemRef | null>(null);
  const active = held ?? asked;
  if (!active) return null;
  return <Drawer active={active} leaving={held !== null && held !== asked} onHold={setHeld} />;
}

function Drawer({ active, leaving, onHold }: { active: ItemRef; leaving: boolean; onHold: (ref: ItemRef | null) => void }) {
  const stamp = useDataStamp();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState<ItemRef | null>(null);
  const panel = useRef<HTMLElement>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      let next: Loaded;
      try {
        const res = await fetch(`/api/item?${new URLSearchParams({ ref: active })}`, { signal, cache: "no-store" });
        next = res.ok ? { ref: active, detail: (await res.json()) as ItemDetail } : { ref: active, detail: null, status: res.status };
      } catch {
        next = { ref: active, detail: null, status: 0 };
      }
      if (signal?.aborted) return;
      // Đọc lại mà lỗi mạng thì giữ nội dung đang xem
      setLoaded((old) => (old?.ref === active && old.detail && !next.detail && next.status !== 404 ? old : next));
    },
    [active],
  );

  useEffect(() => {
    const abort = new AbortController();
    // setState nằm sau await của fetch, không chạy ngay trong effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(abort.signal);
    return () => abort.abort();
  }, [load, stamp]);

  // Mở hoặc đổi mục → đưa focus vào ngăn; đóng → trả về chỗ vừa bấm
  const unlock = useRef<(() => void) | null>(null);
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      unlock.current?.(); // chỗ vừa bấm còn bị khoá thì không nhận focus được
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  // Điện thoại: ngăn phủ kín màn hình nên focus phải ở lại bên trong
  const full = useIsMobile();
  useEffect(() => {
    if (!full || !panel.current) return;
    const undo = lockOutside(panel.current);
    unlock.current = undo;
    return undo;
  }, [full]);
  useEffect(() => panel.current?.focus({ preventScroll: true }), [active]);

  // Esc đóng ngăn, trừ khi đang sửa hoặc đang có lớp khác mở (lịch, menu, "Nhắc tới…"): lớp đó tự nhận Esc trước
  const busy = editing === active;
  const skip = useRef(false);
  useEffect(() => {
    const before = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const at = document.activeElement;
      const outside = !panel.current?.contains(at) && at !== document.body;
      skip.current = busy || popupOpen(panel.current) || outside || isTyping(at);
    };
    const after = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !skip.current && !e.defaultPrevented) closeItem();
    };
    document.addEventListener("keydown", before, true);
    document.addEventListener("keydown", after);
    return () => {
      document.removeEventListener("keydown", before, true);
      document.removeEventListener("keydown", after);
    };
  }, [busy]);

  const shown = loaded?.ref === active ? loaded : null;
  const stopEditing = () => {
    setEditing(null);
    onHold(null);
  };

  return (
    <aside
      ref={panel}
      role="dialog"
      aria-modal={full || undefined}
      aria-label={shown?.detail ? shown.detail.title : "Chi tiết"}
      tabIndex={-1}
      className="fixed inset-y-0 right-0 z-40 flex w-full flex-col overflow-y-auto overscroll-contain border-line md:border-l bg-raised shadow-xl transition-[translate,opacity] duration-200 outline-none starting:translate-x-6 starting:opacity-0 md:w-[27.5rem]"
    >
      <Button variant="ghost" size="icon" aria-label="Đóng" onClick={closeItem} className="absolute top-3 right-3 z-10 size-10 max-md:size-11">
        <XIcon />
      </Button>
      {leaving && (
        <div role="alert" className="flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft py-3 pr-14 pl-5 text-[0.9375rem]">
          <p className="w-full">Bạn đang sửa dở mục này.</p>
          <Button onClick={() => openItem(active)}>
            Sửa tiếp
          </Button>
          <Button variant="ghost" onClick={stopEditing}>
            Bỏ phần đang sửa
          </Button>
        </div>
      )}
      <div className="flex flex-1 flex-col px-5 pt-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        {!shown ? (
          <div role="status" aria-label="Đang tải" className="space-y-4 pr-10">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-8 h-32 w-full" />
          </div>
        ) : shown.detail ? (
          <ItemView
            key={shown.detail.ref}
            detail={shown.detail}
            editing={busy}
            onEdit={() => setEditing(active)}
            onDirty={() => onHold(active)}
            onDone={stopEditing}
            reload={load}
          />
        ) : (
          <Missing refId={active} status={shown.status} retry={() => void load()} />
        )}
      </div>
    </aside>
  );
}

function Missing({ refId, status, retry }: { refId: ItemRef; status: number; retry: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const parsed = parseRef(refId);
  const name = parsed?.kind === "name" ? parsed.id : null;

  async function create() {
    if (!name) return;
    setPending(true);
    const res = await quickNoteAction({ title: name });
    setPending(false);
    if (res.ok) openItem(itemRef("note", res.id));
    else setError(res.error);
  }

  return (
    <div className="space-y-3 pr-10 text-[0.9375rem]">
      <h2 className="text-lg font-semibold">{status === 404 || status === 400 ? (name ?? "Không tìm thấy mục này") : "Chưa tải được dữ liệu"}</h2>
      {status === 401 ? (
        <>
          <p className="text-muted-foreground">{SESSION_EXPIRED_MESSAGE}</p>
          <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        </>
      ) : status === 404 || status === 400 ? (
        <>
          <p className="text-muted-foreground">{name ? "Chưa có gì mang tên này. Có thể nó đã bị xoá hoặc đổi tên." : "Có thể nó đã bị xoá."}</p>
          {name && (
            <Button onClick={create} disabled={pending}>
              {pending ? "Đang tạo…" : "Tạo ghi chú với tên này"}
            </Button>
          )}
        </>
      ) : (
        <>
          <p className="text-muted-foreground">Kiểm tra mạng, hoặc thử lại sau ít phút.</p>
          <Button onClick={retry}>Thử lại</Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
