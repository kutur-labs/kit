import { BrowserHost } from "@effect/ui/html";
import { Effect, Layer } from "effect";

import { Project } from "./themed/project.ts";

const root = document.getElementById("root");

if (root === null) throw new Error("index.html has no #root.");

Layer.launch(BrowserHost.mount(Project, {}, root)).pipe(Effect.runFork);
