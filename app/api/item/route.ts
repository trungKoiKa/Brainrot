import { apiJson, withUser } from "@/lib/api";
import { loadLinkData } from "@/lib/db/links";
import { buildItem } from "@/lib/links/item";
import { parseRef } from "@/lib/links/types";

const NOT_FOUND = "Không tìm thấy mục này.";

/** Nội dung ngăn chi tiết. Mục sai dạng, không có, đã xoá hay của người khác đều trả cùng một 404. */
export async function GET(request: Request) {
  const ref = new URL(request.url).searchParams.get("ref");
  return withUser("GET /api/item", async (db, userId) => {
    const item = parseRef(ref) ? buildItem(ref, await loadLinkData(db, userId)) : null;
    return item ? apiJson({ ...item, owner: userId }) : apiJson({ error: NOT_FOUND }, 404);
  });
}
