import { defineConfig } from "vitest/config";

export default defineConfig({ resolve: { tsconfigPaths: true }, test: { include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"], server: { deps: { inline: ["better-auth"] } } } });
