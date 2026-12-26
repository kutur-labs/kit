import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

/** Joins chunks into one array. */
export const concat = (chunks: ReadonlyArray<Uint8Array>): Uint8Array => {
  const bytes = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }

  return bytes;
};

/**
 * Closes a body nobody will read. It can hold a connection to the storage,
 * which would stay open until the body is collected as garbage.
 */
export const cancel = <E>(body: Stream.Stream<Uint8Array, E>): Effect.Effect<void> =>
  // Opening a stream takes what it holds, and closing the scope releases it.
  // Nothing is pulled.
  Effect.ignoreCause(Effect.scoped(Stream.toPull(body)));

/**
 * Passes a body on while it fits its limit: fails with `over` as soon as it
 * has more bytes than `max`, before passing on the chunk that has them.
 */
export const limit =
  <E2>(max: bigint, over: () => E2) =>
  <E>(body: Stream.Stream<Uint8Array, E>): Stream.Stream<Uint8Array, E | E2> =>
    Stream.suspend(() => {
      let size = 0n;

      return Stream.mapEffect(body, (chunk): Effect.Effect<Uint8Array, E2> => {
        size += BigInt(chunk.length);

        return size > max ? Effect.fail(over()) : Effect.succeed(chunk);
      });
    });

/**
 * Passes on a body of exactly `length` bytes, and fails a longer or shorter
 * one with `other`. Opening it opens the body, so `cancel` closes both.
 */
export const exactly =
  <E2>(length: bigint, other: () => E2) =>
  <E>(body: Stream.Stream<Uint8Array, E>): Stream.Stream<Uint8Array, E | E2> =>
    Stream.suspend(() => {
      let size = 0n;

      const complete = Effect.suspend(() => (size === length ? Effect.void : Effect.fail(other())));

      return body.pipe(
        Stream.tap((chunk) =>
          Effect.sync(() => {
            size += BigInt(chunk.length);
          }),
        ),
        limit(length, other),
        Stream.onEnd(complete),
      );
    });
