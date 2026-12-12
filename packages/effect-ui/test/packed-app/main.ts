// The browser's entry: the reset, and the page mounted in the document.
/// <reference types="vite/client" />
import "@kutur-kit/effect-ui/reset.css";
import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";

import { Page } from "./page.ts";

const target = document.querySelector("#root");

// oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's entry, not a test: an app runs its effect here
if (target !== null) Effect.runFork(Layer.launch(BrowserHost.mount(Page, {}, target)));
