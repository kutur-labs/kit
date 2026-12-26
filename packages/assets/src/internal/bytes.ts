import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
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

/** The `length` bytes of a body from `offset`. Reads nothing after them. */
export const slice =
  (offset: bigint, length: bigint) =>
  <E>(body: Stream.Stream<Uint8Array, E>): Stream.Stream<Uint8Array, E> =>
    body.pipe(
      Stream.mapAccum(
        () => 0n,
        (start, chunk) => {
          const end = start + BigInt(chunk.length);

          const within = (position: bigint) =>
            Math.min(Math.max(Number(position - start), 0), chunk.length);

          const bytes = chunk.subarray(within(offset), within(offset + length));

          return [end, [{ bytes, isLast: end >= offset + length }]];
        },
      ),
      Stream.takeUntil(({ isLast }) => isLast),
      Stream.map(({ bytes }) => bytes),
      Stream.filter((bytes) => bytes.length > 0),
    );

/** The part a body is being copied to, if there is room for it yet, and how much it has. */
interface Filling {
  readonly part?: Uint8Array<ArrayBuffer>;
  readonly filled: number;
}

/**
 * Cuts a body into parts of the size of `first`, the last of which can be
 * shorter. What a body has of a part when it fails is not passed on. Each part
 * is a copy, so what is held of the body is one part, however many chunks its
 * source has ready. `first` is the first of them, and `allocate` makes room
 * for one that follows, once there are bytes for it.
 */
export const inPartsOf =
  <E2>(first: Uint8Array<ArrayBuffer>, allocate: Effect.Effect<Uint8Array<ArrayBuffer>, E2>) =>
  <E>(body: Stream.Stream<Uint8Array, E>): Stream.Stream<Uint8Array, E | E2> => {
    const size = first.length;

    return body.pipe(
      Stream.map((chunk) =>
        Array.from({ length: Math.ceil(chunk.length / size) }, (_, index) =>
          chunk.subarray(index * size, (index + 1) * size),
        ),
      ),
      Stream.flattenIterable,
      Stream.rechunk(1),
      Stream.map(Option.some),
      // Read only where the body ended well. The `onHalt` of `mapAccum` runs
      // for a body that failed too, before its failure is passed on.
      Stream.concat(Stream.succeed(Option.none<Uint8Array>())),
      Stream.mapAccumEffect(
        (): Filling => ({ part: first, filled: 0 }),
        Effect.fnUntraced(function* ({ part, filled }, next) {
          if (Option.isNone(next))
            return [
              { filled: 0 },
              part === undefined || filled === 0 ? [] : [part.subarray(0, filled)],
            ];

          const chunk = next.value;
          const filling = part ?? (yield* allocate);
          const fits = chunk.subarray(0, size - filled);

          filling.set(fits, filled);

          if (filled + fits.length < size)
            return [{ part: filling, filled: filled + fits.length }, []];

          const rest = chunk.subarray(fits.length);

          if (rest.length === 0) return [{ filled: 0 }, [filling]];

          const following = yield* allocate;

          following.set(rest);

          return [{ part: following, filled: rest.length }, [filling]];
        }),
      ),
    );
  };
