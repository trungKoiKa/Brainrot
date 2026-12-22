"use client";

// Chỉ được nạp phía client (xem brain-view.tsx: dynamic import, ssr: false) vì three.js cần WebGL/window.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ForceGraph3D, { type ForceGraphMethods, type LinkObject, type NodeObject } from "react-force-graph-3d";
import * as THREE from "three";
import { forceX, forceY, forceZ } from "d3-force-3d";
import { Button } from "@/components/ui/button";
import { openItem } from "@/lib/links/open";
import { KIND_LABEL } from "@/lib/links/types";
import { colorVarByOrder } from "@/lib/topic-colors";
import { neighborhood } from "@/lib/graph/search";
import type { GraphData, GraphLink, GraphNode } from "@/lib/graph/types";
import { GraphSearch } from "./graph-search";
import { useElementSize } from "@/hooks/use-element-size";
import { REL_SIZE, makeDust, makeLabel, makeNeuron, soften, type NeuronShape } from "./neurons";

type Palette = Record<string, string>;

type Node = NodeObject<GraphNode>;

type Link = LinkObject<GraphNode, GraphLink>;

const VARS = [
  "--background", "--foreground", "--muted-foreground", "--primary", "--good", "--thread",
  "--field-1", "--field-2", "--field-3", "--field-4", "--field-neutral",
];

function readPalette(scope: Element): Palette {
  const style = getComputedStyle(scope);
  return Object.fromEntries(VARS.map((v) => [v, style.getPropertyValue(v).trim()]));
}

/**
 * Đọc lại màu từ CSS variables mỗi khi đổi theme (data-theme trên <html>). Đọc ở khung graph chứ không ở <html>:
 * khung có thể tự mang `data-theme="dark"` (nền luôn tối) và khi đó token bên trong là token tối.
 */
function usePalette(scope: React.RefObject<Element | null>): Palette | null {
  const [palette, setPalette] = useState<Palette | null>(null);
  useEffect(() => {
    const update = () => setPalette(readPalette(scope.current ?? document.documentElement));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, [scope]);
  return palette;
}

/** Tooltip của thư viện chèn HTML → phải escape tên do người dùng gõ. */
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const MIN_DISTANCE = 150; // khoảng cách camera tối thiểu (đơn vị của graph)

const DIM = 0.85; // mức trộn về màu nền của node/link bị làm mờ khi đang chọn một node

const SHAPE: Record<GraphNode["kind"], NeuronShape> = { field: "ball", project: "shell", goal: "ring", habit: "bead", note: "ball", task: "ball" };

const isHub = (n: GraphNode) => n.kind === "field" || n.kind === "project";

const idOf = (end: string | number | Node | undefined) => (typeof end === "object" ? String(end.id) : String(end));

export default function BrainGraph({ data }: { data: GraphData }) {
  const [containerRef, { width, height }] = useElementSize<HTMLDivElement>();
  const palette = usePalette(containerRef);
  const graphRef = useRef<ForceGraphMethods<Node, Link> | undefined>(undefined);
  const fitted = useRef(false);
  // Thư viện gắn x/y/z vào object node → tạo bản sao một lần, không đụng props
  const [graphData] = useState(() => ({
    nodes: data.nodes.map((n) => ({ ...n })),
    links: data.links.map((l) => ({ ...l })),
  }));

  // Nền tối hay sáng quyết định cách vẽ quầng sáng; người dùng bật "giảm chuyển động" thì không xoay, không hạt chạy
  const dark = useMemo(() => (palette ? new THREE.Color(palette["--background"]).getHSL({ h: 0, s: 0, l: 0 }).l < 0.5 : false), [palette]);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const [selected, setSelected] = useState<GraphNode | null>(null);

  const degree = useMemo(() => {
    const d = new Map<string, number>();
    for (const l of data.links) {
      d.set(l.source, (d.get(l.source) ?? 0) + 1);
      d.set(l.target, (d.get(l.target) ?? 0) + 1);
    }
    return d;
  }, [data.links]);
  // Mục không nối với gì: vẽ vòng rỗng, có nút liệt kê riêng để đi nối
  const loose = useMemo(() => data.nodes.filter((n) => !degree.has(n.id)), [data.nodes, degree]);
  const [showLoose, setShowLoose] = useState(false);
  const highlight = useMemo(
    () => (selected ? neighborhood(selected.id, data.links) : showLoose ? new Set(loose.map((n) => n.id)) : null),
    [selected, data.links, showLoose, loose],
  );
  // Sợi chỉ (màu nhấn): liên kết người dùng tự nối — nhắc tên, liên quan, việc → mục tiêu, mục tiêu → mục tiêu / thói quen.
  // Xếp vào dự án, lĩnh vực thì chỉ là nét nhạt.
  const hubs = useMemo(() => new Set(data.nodes.filter(isHub).map((n) => n.id)), [data.nodes]);
  const isThread = (l: Link) => !hubs.has(idOf(l.source)) && !hubs.has(idOf(l.target));

  const colorOf = useCallback(
    (n: GraphNode): string => {
      if (!palette) return "#888";
      if (n.kind === "goal") return palette["--primary"];
      if (n.kind === "habit") return palette["--good"];
      // Màu theo thứ tự lĩnh vực / dự án của từng người (4 mục đầu có màu, còn lại xám), như pill ở các trang khác
      if (n.kind === "field" || n.kind === "note") return palette[colorVarByOrder(n.field ?? null, data.fields)];
      const projectColor = palette[colorVarByOrder(n.project ?? null, data.projects)];
      return n.kind === "project" ? projectColor : soften(projectColor, palette["--background"]);
    },
    [palette, data.fields, data.projects],
  );

  // Lực mô phỏng: hút mọi node về tâm (3 trục) để các cụm không trôi xa nhau, đẩy nhẹ, link ngắn
  const ready = Boolean(palette && width > 0);
  useEffect(() => {
    const fg = graphRef.current;
    if (!ready || !fg) return;
    fg.d3Force("charge")?.strength(-95);
    fg.d3Force("link")?.distance((l: Link) => (hubs.has(idOf(l.target)) ? 36 : 54));
    fg.d3Force("x", forceX(0).strength(0.035));
    fg.d3Force("y", forceY(0).strength(0.035));
    fg.d3Force("z", forceZ(0).strength(0.035));
    fg.d3ReheatSimulation();
  }, [ready, hubs]);

  // Camera tự xoay rất chậm cho tới khi người dùng chạm vào graph (OrbitControls của three.js)
  useEffect(() => {
    const fg = graphRef.current;
    if (!ready || !fg || calm) return;
    const controls = fg.controls() as { autoRotate: boolean; autoRotateSpeed: number; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void };
    const stop = () => {
      controls.autoRotate = false;
    };
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [ready, calm]);

  // Lớp bụi nền: dựng lại khi đổi theme (màu khác), gỡ khi rời trang
  useEffect(() => {
    const fg = graphRef.current;
    if (!ready || !fg || !palette) return;
    const dust = makeDust(palette["--muted-foreground"], dark);
    fg.scene().add(dust);
    return () => {
      fg.scene().remove(dust);
      dust.geometry.dispose();
      (dust.material as THREE.Material).dispose();
    };
  }, [ready, palette, dark]);
  const dimmed = useCallback((id: string) => Boolean(highlight && !highlight.has(id)), [highlight]);
  const shownColor = useCallback(
    (color: string, dim: boolean) => (dim && palette ? soften(color, palette["--background"], DIM) : color),
    [palette],
  );

  // Bán kính: cụm to nhất, rồi mục tiêu, ghi chú và thói quen, việc nhỏ nhất; càng nhiều liên kết càng to
  const radiusOf = useCallback(
    (n: GraphNode) => {
      const links = degree.get(n.id) ?? 0;
      const mass = isHub(n) ? 2.4 + links * 0.35 : n.kind === "goal" ? 1.4 + links * 0.5 : n.kind === "note" || n.kind === "habit" ? 1.2 + links * 0.6 : 0.7 + links * 0.3;
      return REL_SIZE * Math.cbrt(mass);
    },
    [degree],
  );

  // Mọi node tự vẽ (neuron); cụm thêm nhãn tên. Vẽ lại khi đổi theme hoặc đổi node đang chọn → accessor đổi danh tính.
  const nodeObject = useCallback(
    (n: Node) => {
      if (!palette) return new THREE.Group();
      const dim = dimmed(String(n.id));
      const hub = isHub(n);
      const group = makeNeuron(shownColor(colorOf(n), dim), radiusOf(n), {
        dark,
        // việc phát sáng yếu hơn ghi chú; node bị làm mờ thì tắt quầng
        glow: dim ? 0 : hub ? 1.15 : n.kind === "task" ? 0.55 : 1,
        shape: SHAPE[n.kind],
        loose: !degree.has(String(n.id)),
      });
      if (hub) group.add(makeLabel(n.label, colorOf(n), palette["--foreground"], dim ? 0.25 : 1, n.kind === "project"));
      return group;
    },
    [palette, dark, colorOf, dimmed, shownColor, radiusOf, degree],
  );

  /**
   * Đưa camera vừa khung nhưng không gần hơn MIN_DISTANCE: khi graph ít node, zoomToFit
   * phóng quá sát làm mỗi quả cầu to khổng lồ.
   */
  function fitCamera() {
    const fg = graphRef.current;
    if (!fg) return;
    const box = fg.getGraphBbox();
    if (!box) return;
    const center = { x: (box.x[0] + box.x[1]) / 2, y: (box.y[0] + box.y[1]) / 2, z: (box.z[0] + box.z[1]) / 2 };
    const radius = Math.hypot(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]) / 2;
    const distance = Math.max(radius * 1.65, MIN_DISTANCE);
    fg.cameraPosition({ x: center.x, y: center.y, z: center.z + distance }, center, 800);
  }

  function focus(node: Node) {
    const { x = 0, y = 0, z = 0 } = node;
    const ratio = 1 + 140 / Math.max(Math.hypot(x, y, z), 1);
    graphRef.current?.cameraPosition({ x: x * ratio, y: y * ratio, z: z * ratio }, { x, y, z }, 1000);
  }

  /** Bấm node: làm nổi những gì nối với nó và mở ngăn chi tiết của đúng mục đó. */
  function handleClick(node: Node) {
    setShowLoose(false);
    setSelected(node);
    openItem(node.ref);
  }

  function focusHub(id: string) {
    const node = graphData.nodes.find((n) => n.id === id);
    if (node) focus(node);
  }

  /** Chọn từ ô tìm: bay tới node + làm nổi node và các node nối trực tiếp. */
  function selectNode(n: GraphNode) {
    setShowLoose(false);
    setSelected(n);
    focusHub(n.id);
  }

  const memberCount = (kind: "note" | "task", key: "field" | "project", value: string) =>
    data.links.filter(
      (l) => l.kind === "belongs" && l.target === `${key}:${value}` && data.nodes.find((n) => n.id === l.source)?.kind === kind,
    ).length;
  const countOf = (kind: GraphNode["kind"]) => data.nodes.filter((n) => n.kind === kind).length;
  const totals = (["goal", "habit", "note", "task"] as const).flatMap((k) => (countOf(k) > 0 ? [`${countOf(k)} ${KIND_LABEL[k].toLowerCase()}`] : []));
  // Chỉ hiện chip của cụm đang có ghi chú / việc; cụm trống gom thành 1 dòng
  const fieldAll = data.fields.map((name) => ({ name, count: memberCount("note", "field", name) }));
  const projectAll = data.projects.map((name) => ({ name, count: memberCount("task", "project", name) }));
  const fieldChips = fieldAll.filter((c) => c.count > 0);
  const projectChips = projectAll.filter((c) => c.count > 0);
  const emptyNames = [...fieldAll, ...projectAll].filter((c) => c.count === 0).map((c) => c.name);
  const emptyCount = emptyNames.length;

  return (
    <div ref={containerRef} className="relative h-full w-full">
      {ready && palette && (
        <ForceGraph3D<GraphNode, GraphLink>
          ref={graphRef}
          width={width}
          height={height}
          enableNodeDrag={false} // kéo là xoay cả đồ thị; bộ kéo nút của thư viện còn ném lỗi khi bấm
          graphData={graphData}
          // Canvas trong suốt: nền là của khung bao ngoài (brain-view.tsx)
          backgroundColor="rgba(0,0,0,0)"
          showNavInfo={false}
          controlType="orbit"
          nodeRelSize={REL_SIZE}
          nodeThreeObject={nodeObject}
          nodeLabel={(n) => escapeHtml(`${KIND_LABEL[n.kind]}: ${n.label}`)}
          linkColor={(l) =>
            shownColor(
              isThread(l) ? palette["--primary"] : palette["--thread"],
              Boolean(highlight) && idOf(l.source) !== selected?.id && idOf(l.target) !== selected?.id,
            )
          }
          linkOpacity={0.6}
          linkWidth={(l) => (isThread(l) ? 1 : 0)}
          // Sợi chỉ uốn cong; nét xếp cụm để thẳng. Hạt chỉ chạy trên sợi chỉ
          linkCurvature={(l) => (isThread(l) ? 0.22 : 0)}
          linkDirectionalParticles={(l) => (calm || !isThread(l) ? 0 : 2)}
          linkDirectionalParticleSpeed={0.005}
          linkDirectionalParticleWidth={1.6}
          linkDirectionalParticleColor={() => palette["--primary"]}
          cooldownTicks={120}
          onEngineStop={() => {
            if (fitted.current) return;
            fitted.current = true;
            fitCamera();
          }}
          onNodeClick={handleClick}
        />
      )}

      {/* Lớp phủ: ô tìm + số liệu + gợi ý (chỉ ô tìm nhận chuột, phần còn lại không chặn graph) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-4 text-xs text-muted-foreground">
        <GraphSearch
          nodes={data.nodes}
          colorOf={colorOf}
          selected={selected}
          onSelect={selectNode}
          onClear={() => setSelected(null)}
        />
        <div className="flex flex-col items-end gap-1 pt-1.5">
          <span className="tabular-nums">
            {totals.join(", ")}, {data.links.length} liên kết
          </span>
          <span className="hidden sm:inline">Kéo để xoay, cuộn để phóng to, bấm một mục để mở</span>
          {loose.length > 0 && (
            <div className="pointer-events-auto mt-1 flex w-64 max-w-full flex-col items-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={showLoose}
                onClick={() => {
                  setSelected(null);
                  setShowLoose(!showLoose);
                }}
                className="gap-2 bg-surface max-md:h-10"
              >
                <Knot kind="loose" />
                {loose.length} mục chưa nối
              </Button>
              {showLoose && (
                <ul className="mt-1 max-h-64 w-full overflow-y-auto rounded-lg bg-raised py-1 text-sm text-foreground shadow-lg ring-1 ring-line" aria-label="Mục chưa nối với gì">
                  {loose.map((n) => (
                    <li key={n.id}>
                      <button type="button" onClick={() => openItem(n.ref)} className="flex min-h-8 w-full items-center gap-2 px-3 py-1 text-left hover:bg-selected max-md:min-h-10">
                        <span className="min-w-0 flex-1 truncate">{n.label}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{KIND_LABEL[n.kind]}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Chú thích: chip theo cụm, bấm để bay tới (màu là cách nhận diện thứ nhất, tên + số là thứ hai) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-2 p-4 max-md:flex-nowrap max-md:overflow-x-auto *:pointer-events-auto">
        <span className="flex shrink-0 items-center gap-3 pr-2 text-xs text-muted-foreground">
          {countOf("goal") > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Knot kind="goal" /> Mục tiêu
            </span>
          )}
          {countOf("habit") > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Knot kind="habit" /> Thói quen
            </span>
          )}
        </span>
        {fieldChips.length > 0 && <GroupLabel>Lĩnh vực</GroupLabel>}
        {fieldChips.map(({ name, count }) => (
          <LegendChip
            key={`f-${name}`}
            label={name}
            count={count}
            color={`var(${colorVarByOrder(name, data.fields)})`}
            onClick={() => focusHub(`field:${name}`)}
          />
        ))}
        {projectChips.length > 0 && <GroupLabel>Dự án</GroupLabel>}
        {projectChips.map(({ name, count }) => (
          <LegendChip
            key={`p-${name}`}
            label={name}
            count={count}
            color={`var(${colorVarByOrder(name, data.projects)})`}
            hollow
            onClick={() => focusHub(`project:${name}`)}
          />
        ))}
        {emptyCount > 0 && (
          <span className="shrink-0 text-xs text-muted-foreground" title={emptyNames.join(", ")}>
            {emptyCount} cụm trống
          </span>
        )}
      </div>
    </div>
  );
}

/** Hình thu nhỏ của node trong chú thích: mục tiêu là vòng có nhân, thói quen là hạt dài, chưa nối là vòng rỗng. */
function Knot({ kind }: { kind: "goal" | "habit" | "loose" }) {
  if (kind === "habit") return <span aria-hidden="true" className="h-1.5 w-3.5 rounded-full bg-good" />;
  return (
    <span aria-hidden="true" className={`flex size-3 items-center justify-center rounded-full border-[1.5px] ${kind === "goal" ? "border-primary" : "border-thread"}`}>
      {kind === "goal" && <span className="size-1 rounded-full bg-primary" />}
    </span>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 pl-1 text-xs text-muted-foreground">{children}</span>;
}

function LegendChip({
  label,
  count,
  color,
  hollow = false,
  onClick,
}: {
  label: string;
  count: number;
  color: string;
  hollow?: boolean;
  onClick: () => void;
}) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} title={`Bay tới cụm ${label}`} className="shrink-0 gap-2 bg-surface max-md:h-10">
      <span
        aria-hidden="true"
        className="size-2 rounded-full"
        style={hollow ? { boxShadow: `inset 0 0 0 1.5px ${color}` } : { backgroundColor: color }}
      />
      {label}
      <span className="text-muted-foreground tabular-nums">{count}</span>
    </Button>
  );
}
