// The browser's entry. It imports what an entry that hydrates the page does: the tests read the
// page as the server drew it, before any script ran.
/// <reference types="vite/client" />
import "@kutur-kit/ui/reset.css";

export { Page } from "./page.ts";
