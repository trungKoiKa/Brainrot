"use client";

// Ngăn chi tiết (SPEC.md mục 13.1): `?xem=<loại>:<id>` ở bất kỳ trang nào. Không khoá trang phía sau: bấm mục khác thì
// ngăn đổi nội dung. Việc và mục tiêu tự lưu; ghi chú, nhật ký đang sửa dở mà rời đi thì giữ lại form và hỏi.

import { reach } from "@/lib/reach";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { XIcon } from "lucide-react";
import { quickNoteAction } from "@/app/actions/knowledge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ItemDetail } from "@/lib/links/item";
import { ITEM_PARAM, closeItem, itemHref, openItem } from "@/lib/links/open";
import { KIND_LABEL, itemRef, parseRef, type ItemRef } from "@/lib/links/types";
import { useDataStamp } from "./data-stamp";
import { SavedContext } from "./item-fields";
import { ItemView } from "./item-view";
import { SESSION_EXPIRED_MESSAGE } from "./messages";

/** Chữ "Đã lưu" ở lại chừng này rồi tự tắt */
const SAVED_MS = 4000;

type Loaded = { ref: ItemRef; detail: ItemDetail } | { ref: ItemRef; detail: null; status: number };

/** Ô đang gõ mà Esc không nên đóng ngăn; ô tự lưu thì đóng được vì chữ đã gõ vẫn được lưu. */
const isTyping = (el: Element | null) => el instanceof HTMLElement && !el.matches("[data-autosave], select") && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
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
      if (other === el || !(other instanceof HTMLElement) || other.inert || other.matches("script, style, next-route-announcer, [aria-live], [data-drawer-backdrop]")) continue;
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
  /** Mục vừa có thay đổi được lưu; `at` để lần lưu sau tính giờ lại */
  const [saved, setSaved] = useState<{ ref: ItemRef; at: number } | null>(null);
  const showSaved = useCallback(() => setSaved({ ref: active, at: Date.now() }), [active]);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), SAVED_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  /** Mục đang mở, và lần đọc mới nhất đã hiện: bản đọc về muộn không được đè lên */
  const last = useRef(active);
  useEffect(() => {
    last.current = active;
  }, [active]);
  const asks = useRef(0);
  const shownAsk = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const ask = ++asks.current;
      let next: Loaded;
      try {
        const res = await fetch(`/api/item?${new URLSearchParams({ ref: active })}`, { signal, cache: "no-store" });
        next = res.ok ? { ref: active, detail: (await res.json()) as ItemDetail } : { ref: active, detail: null, status: res.status };
      } catch {
        next = { ref: active, detail: null, status: 0 };
      }
      if (signal?.aborted || last.current !== active || ask < shownAsk.current) return;
      shownAsk.current = ask;
      // Đọc lại mà lỗi mạng thì giữ nội dung đang xem
      setLoaded((old) => (old?.ref === active && old.detail && !next.detail && next.status !== 404 ? old : next));
    },
    [active],
  );

  useEffect(() => {
    const abort = new AbortController();
    // setState nằm sau await của fetch, không chạy ngay trong effect
     
    void load(abort.signal);
    return () => abort.abort();
  }, [load, stamp]);

  // Mở hoặc đổi mục → đưa focus vào ngăn; đóng → trả về chỗ vừa bấm
  const unlock = useRef<(() => void) | null>(null);
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      unlock.current?.(); // chỗ vừa bấm còn bị khoá thì không nhận focus được
      // Danh sách vẽ lại (đổi ngày, tích xong) thì dòng vừa bấm có thể đã thay: tìm lại theo địa chỉ, không còn nữa thì về đầu nội dung
      const again = () => document.querySelector<HTMLElement>(`main a[href="${CSS.escape(itemHref(last.current))}"]`) ?? document.querySelector<HTMLElement>("main");
      // Vừa xoá mục này: con trỏ đã ở nút Hoàn tác thì để yên
      if (document.activeElement?.closest("[data-sonner-toast]")) return;
      const back = opener instanceof HTMLElement && opener.isConnected ? opener : again();
      if (back !== document.body) back?.focus({ preventScroll: true });
    };
  }, []);
  // Điện thoại: ngăn phủ gần kín màn hình nên focus phải ở lại bên trong. Chờ có nội dung mới khoá: mở thẳng bằng địa chỉ
  // mà khoá ngay thì React chưa nhận xong HTML của trang phía sau, gặp `inert` lạ là báo lệch.
  const full = useIsMobile();
  const ready = loaded !== null;
  useEffect(() => {
    if (!full || !ready || !panel.current) return;
    unlock.current = lockOutside(panel.current);
    return () => {
      unlock.current?.();
      unlock.current = null;
    };
  }, [full, ready]);
  useEffect(() => panel.current?.focus({ preventScroll: true }), [active]);

  // Esc đóng ngăn, trừ khi đang sửa hoặc đang có lớp khác mở (lịch, menu, "Nhắc tới…"): lớp đó tự nhận Esc trước
  const busy = editing === active;
  const skip = useRef(false);
  useEffect(() => {
    const before = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      const at = document.activeElement;
      const outside = !panel.current?.contains(at) && at !== document.body;
      skip.current = busy || popupOpen(panel.current) || outside || isTyping(at);
    };
    const after = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing && !skip.current && !e.defaultPrevented) closeItem();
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
    <>
      {/* Điện thoại: phần trang còn thấy phía trên tấm trượt, chạm vào là đóng */}
      <div data-drawer-backdrop aria-hidden="true" onClick={() => closeItem()} className="fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 md:hidden starting:opacity-0" />
      <aside
        ref={panel}
        role="dialog"
        aria-modal={full || undefined}
        aria-label={shown?.detail ? `${KIND_LABEL[shown.detail.kind]}: ${shown.detail.title}` : "Chi tiết"}
        tabIndex={-1}
        className="fixed inset-x-0 top-10 bottom-0 z-40 flex flex-col border-line bg-background transition-[translate,opacity] duration-200 outline-none max-md:rounded-t-sm max-md:starting:translate-y-10 md:top-0 md:left-auto md:w-[31rem] md:border-l starting:opacity-0 md:starting:translate-x-6"
      >
        <div className="flex h-13 shrink-0 items-center justify-end px-1.5 md:h-15 md:px-3">
          <span role="status" className="mr-2 text-[0.9375rem] text-muted-foreground">
            {saved?.ref === active && "Đã lưu"}
          </span>
          <Button variant="ghost" size="icon" aria-label="Đóng" onClick={() => closeItem()}>
            <XIcon className="size-6" />
          </Button>
        </div>
        {leaving && (
          <div role="alert" className="flex flex-wrap items-center gap-2 border-y border-line bg-accent-soft px-5 py-3 md:px-8">
            <p className="w-full">Bạn đang sửa dở mục này.</p>
            <Button onClick={() => openItem(active)}>Sửa tiếp</Button>
            <Button variant="ghost" onClick={stopEditing}>
              Bỏ phần đang sửa
            </Button>
          </div>
        )}
        {/* Gõ tiếp thì chữ mới chưa lưu, nên tắt "Đã lưu" của lần trước */}
        <div onInput={() => setSaved(null)} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-[calc(2.5rem+env(safe-area-inset-bottom))] md:px-8">
          {!shown ? (
            <div role="status" aria-label="Đang tải">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="mt-8 h-4 w-1/2" />
              <Skeleton className="mt-8 h-4 w-2/5" />
              <Skeleton className="mt-8 h-4 w-3/5" />
            </div>
          ) : shown.detail ? (
            <SavedContext value={showSaved}>
              <ItemView
                key={shown.detail.ref}
                detail={shown.detail}
                editing={busy}
                onEdit={() => setEditing(active)}
                onDirty={() => onHold(active)}
                onDone={stopEditing}
                reload={load}
              />
            </SavedContext>
          ) : (
            <Missing refId={active} status={shown.status} retry={() => void load()} />
          )}
        </div>
      </aside>
    </>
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
    const res = await reach(() => quickNoteAction({ title: name }));
    setPending(false);
    if (res.ok) openItem(itemRef("note", res.id));
    else setError(res.error);
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl leading-tight font-semibold tracking-[-0.01em] break-words">{status === 404 || status === 400 ? (name ?? "Không tìm thấy mục này") : "Chưa tải được dữ liệu"}</h2>
      {status === 401 ? (
        <>
          <p className="text-muted-foreground">{SESSION_EXPIRED_MESSAGE}</p>
          <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        </>
      ) : status === 404 || status === 400 ? (
        <>
          <p className="text-muted-foreground">{name ? "Chưa có gì mang tên này." : "Có thể mục này đã bị xoá."}</p>
          {name && (
            <Button onClick={create} disabled={pending}>
              {pending ? "Đang tạo…" : "Tạo ghi chú với tên này"}
            </Button>
          )}
        </>
      ) : (
        <>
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
