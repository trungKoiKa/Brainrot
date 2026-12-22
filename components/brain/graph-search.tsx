"use client";

import { useEffect, useId, useRef, useState } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchNodes } from "@/lib/graph/search";
import type { GraphNode } from "@/lib/graph/types";
import { openItem } from "@/lib/links/open";
import { KIND_LABEL } from "@/lib/links/types";

/**
 * Ô tìm trên graph (SPEC.md mục 5.7): combobox, ↑↓ chọn, Enter bay tới, Esc bỏ chọn, phím / để focus.
 * Đang chọn một mục thì có nút mở ngăn chi tiết của nó.
 */
export function GraphSearch({
  nodes,
  colorOf,
  selected,
  onSelect,
  onClear,
}: {
  nodes: readonly GraphNode[];
  colorOf: (n: GraphNode) => string;
  selected: GraphNode | null;
  onSelect: (n: GraphNode) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = searchNodes(nodes, query);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== "/" || target.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function choose(n: GraphNode) {
    setQuery(n.label);
    setOpen(false);
    onSelect(n);
  }

  function clear() {
    setQuery("");
    setOpen(false);
    onClear();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      clear();
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && open && results[active]) {
      e.preventDefault();
      choose(results[active]);
    }
  }

  const showList = open && query.trim() !== "";

  return (
    <div className="pointer-events-auto relative w-72 max-w-full">
      <Input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Tìm trên Brain"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        value={query}
        placeholder="Tìm một mục (phím /)"
        autoComplete="off"
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="bg-surface pr-9 max-md:h-10 dark:bg-surface [&::-webkit-search-cancel-button]:hidden"
      />
      {(query || selected) && (
        <Button type="button" variant="ghost" size="icon-sm" onClick={clear} aria-label="Bỏ tìm kiếm" className="absolute top-1 right-1 max-md:top-1.5">
          <XIcon aria-hidden="true" />
        </Button>
      )}
      {selected && !showList && (
        <Button type="button" variant="outline" size="sm" onClick={() => openItem(selected.ref)} className="mt-2 bg-surface max-md:h-10">
          Mở chi tiết
        </Button>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg bg-raised py-1 text-sm shadow-lg ring-1 ring-line"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-muted-foreground">Không có gì khớp.</li>
          ) : (
            results.map((n, i) => (
              <li
                key={n.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown thay vì click: chạy trước blur của ô nhập
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(n);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 max-md:min-h-10 ${i === active ? "bg-selected" : ""}`}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colorOf(n) }} />
                <span className="min-w-0 flex-1 truncate">{n.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{KIND_LABEL[n.kind]}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
