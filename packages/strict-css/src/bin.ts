#!/usr/bin/env node
// The `strict-css` command's entry. It needs @effect/platform-node, an optional peer: the
// package's other modules do not.

import { readFileSync } from "node:fs";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Command from "effect/cli/Command";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import { command, reported } from "./internal/cli.ts";
import { layer } from "./internal/evaluator-node.ts";

// The package's own version, from the manifest it is published with.
const { version } = Schema.decodeSync(
  Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
)(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

reported(Command.run(command, { version })).pipe(
  Effect.provide(Layer.merge(layer, NodeServices.layer)),
  NodeRuntime.runMain,
);
