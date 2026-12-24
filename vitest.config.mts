import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Giống "paths" trong tsconfig: "@/..." = thư mục gốc repo
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    hookTimeout: 30_000, // mỗi file dựng một Postgres trong bộ nhớ; máy đang bận thì 10 giây không đủ
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**", ".harness-core/**", ".claude/**"],
  },
});
