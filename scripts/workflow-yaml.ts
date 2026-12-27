import { readFile } from "node:fs/promises";

import * as Yaml from "effect/encoding/Yaml";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

/** The part of a workflow file that a test reads, as `schema` describes it. */
export const readWorkflow = async <A>(path: string, schema: Schema.Decoder<A>): Promise<A> => {
  // oxlint-disable-next-line effecttsgo/unstable-api-usage -- effect is pinned, so its parser changes only in a pull request that runs the tests that read workflows.
  const parsed = Yaml.parse(await readFile(path, "utf8"));

  return Schema.decodeUnknownSync(schema)(Result.getOrThrow(parsed));
};
