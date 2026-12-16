import { server } from "vitest/browser";

// Playwright ships WebKitGTK on Linux. engines.json was recorded on macOS.
export const webkitGtk = server.browser === "webkit" && server.platform === "linux";
