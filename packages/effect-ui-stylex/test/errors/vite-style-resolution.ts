// expect: Object literal may only specify known properties, and 'styleResolution' does not exist in type
import { effectUiStylex } from "../../src/vite.ts";

export const plugins = effectUiStylex({ styleResolution: "application-order" });
