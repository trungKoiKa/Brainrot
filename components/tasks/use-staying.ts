import { useEffect, useRef, useState } from "react";
import { focusSoon } from "@/lib/focus";

/** Việc vừa tích đứng yên chừng này kể từ lần tích cuối rồi mới rời danh sách: dòng dưới trượt lên ngay thì chạm đúp tích nhầm nó */
const STAY_MS = 2500;

const box = (state: "true" | "false") => `[role=checkbox][aria-checked="${state}"]`;

/** Các việc vừa tích còn đứng lại trong danh sách `[data-open-tasks]`. Mỗi lần tích thì tính giờ lại, rồi tất cả rời đi cùng lúc. */
export function useStaying() {
  const [staying, setStaying] = useState<readonly string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const clear = () => {
    // Con trỏ bàn phím đang ở dòng sắp đi thì chuyển sang ô tích kế tiếp, hết việc thì về dòng thêm
    const rows = [...document.querySelectorAll<HTMLElement>("[data-open-tasks] [data-task-id]")];
    const at = rows.findIndex((r) => r.contains(document.activeElement));
    const going = at >= 0 && rows[at].querySelector(box("true")) !== null;
    const open = (r: HTMLElement) => r.querySelector(box("false")) !== null;
    const next = going ? (rows.slice(at + 1).find(open) ?? rows.slice(0, at).findLast(open)) : undefined;
    setStaying([]);
    if (going) focusSoon(next ? `[data-open-tasks] [data-task-id="${next.dataset.taskId}"] [role=checkbox]` : "main form textarea");
  };

  return {
    staying,
    stay: (id: string) => {
      setStaying((list) => [...list, id]);
      clearTimeout(timer.current);
      timer.current = setTimeout(clear, STAY_MS);
    },
    leave: (id: string) => setStaying((list) => list.filter((x) => x !== id)),
  };
}
