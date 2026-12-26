import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { reasons } from "./reasons.ts";

const Failure = Schema.Struct({
  _tag: Schema.optional(Schema.Unknown),
  name: Schema.optional(Schema.Unknown),
  code: Schema.optional(Schema.Unknown),
  status: Schema.optional(Schema.Unknown),
  response: Schema.optional(Schema.Unknown),
  reason: Schema.optional(Schema.Unknown),
  cause: Schema.optional(Schema.Unknown),
});

const failureOf = Schema.decodeUnknownOption(Failure);

const statusOf = Schema.decodeUnknownOption(
  Schema.Struct({ status: Schema.Int.check(Schema.isBetween({ minimum: 100, maximum: 599 })) }),
);

// Errors wrap errors a few levels deep. The limit also ends cycles.
const maxDepth = 8;

/** What `describe` keeps of an error. */
export interface Description {
  /** The tags, names and codes it knows of the error and its causes, outermost first. */
  readonly names: ReadonlyArray<string>;
  readonly status?: number;
}

const read = (cause: unknown): Description => {
  const found: Array<string> = [];
  let status = Option.none<{ readonly status: number }>();
  let failure = failureOf(cause);

  for (let depth = 0; depth < maxDepth && Option.isSome(failure); depth++) {
    const current = failure.value;
    const { _tag, name, code, response, reason, cause: next } = current;

    // A tagged error has its tag as its name too.
    for (const label of [reasons.has(_tag) ? _tag : name, code])
      if (reasons.has(label) && found.at(-1) !== String(label)) found.push(String(label));

    status = status.pipe(
      Option.orElse(() => statusOf(current)),
      Option.orElse(() => statusOf(response)),
    );

    // `HttpClientError` and `PlatformError` hold what happened as their
    // `reason`, which holds the cause.
    failure = Option.orElse(failureOf(reason), () => failureOf(next));
  }

  return Option.match(status, {
    onNone: () => ({ names: found }),
    onSome: ({ status: answered }) => ({ names: found, status: answered }),
  });
};

// Reading a field runs its getter, which can throw.
const attempt = Option.liftThrowable(read);

/**
 * What an unknown error can tell without its messages and other fields, which
 * can hold keys, URLs and paths: the tags, names and codes of it and its
 * causes that are listed in `reasons`, and the HTTP status one of them
 * carries.
 */
export const describe = (cause: unknown): Description =>
  Option.getOrElse(attempt(cause), () => ({ names: [] }));
