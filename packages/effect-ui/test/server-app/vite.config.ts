import { effectUi } from "@kutur-kit/ui/vite";
import { plugin } from "effect/ui/html/HtmlServerVite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUi(), plugin({ entry: "/entry.server.ts" })] });
