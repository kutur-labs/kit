import { BrowserHost } from "@effect/ui/html";
import { Effect, Layer } from "effect";

import { Project } from "./ui/project.ts";
import { bodyClass, htmlClass } from "./ui/theme.ts";

const root = document.getElementById("root");

if (root === null) throw new Error("index.html has no #root.");

// A server-rendered app sets both through its root component's `head`, as the README has it.
document.documentElement.className = htmlClass("system");

document.body.className = bodyClass;

Layer.launch(BrowserHost.mount(Project, { open: false }, root)).pipe(Effect.runFork);
