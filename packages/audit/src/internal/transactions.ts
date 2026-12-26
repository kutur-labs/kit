import type * as PgClient from "@effect/sql-pg/PgClient";

import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";

type Client = (typeof PgClient.PgClient)["Service"];

/** What is written in a transaction and has to be there also if that is rolled back. */
interface Lasting {
  /** Whether the transaction has it, so that it needs no more than a commit. */
  isWritten: boolean;
  /** Writes it in the transaction it is run in, and says whether that could. */
  readonly write: Effect.Effect<boolean>;
  /** Writes it in what is around the level that lost it: a transaction, or none. */
  readonly writeAgain: Effect.Effect<void>;
}

/** A transaction or a savepoint in it. */
export interface Level {
  readonly parent: Level | undefined;
  lasting: Array<Lasting>;
  isOpen: boolean;
}

type Transaction = Effect.Success<Client["transactionService"]>;

// Keyed by what the client provides at each level, as its own `afterCommit` is. Code that leaves
// the transaction by omitting this service leaves the level too.
const levels = new WeakMap<Transaction, Level>();

const followed = new WeakSet<Client>();

export const isFollowed = (client: Client) => followed.has(client);

/** The level a transaction of a followed client has. None for a transaction that was not started by `withTransaction`. */
export const levelOf = (transaction: Transaction) =>
  Option.fromUndefinedOr(levels.get(transaction));

/** Whether a level is over, as it can be for a fiber that outlived it. */
export const hasEnded = ({ isOpen, parent }: Level): boolean =>
  !isOpen || (parent !== undefined && hasEnded(parent));

/** Runs a write and keeps whether the transaction has it since. */
const keeping = (one: Lasting, write: Effect.Effect<boolean>) =>
  Effect.map(write, (isWritten) => {
    one.isWritten = isWritten;
  });

/**
 * Writes something in a level that has not ended, and that has to last. `write` says whether it is
 * written, and answers with false only where the level could commit no change as it is: then it is
 * written once that is over. If `write` fails or is interrupted, nobody was told that it lasts, so
 * it does not.
 */
export const writeLasting = (
  level: Level,
  write: Effect.Effect<boolean>,
  later: Pick<Lasting, "write" | "writeAgain">,
): Effect.Effect<void> =>
  Effect.suspend(() => {
    const one: Lasting = { isWritten: false, ...later };

    // Before it is written, as the level can end meanwhile if this is not its own fiber.
    level.lasting.push(one);

    return Effect.onError(keeping(one, write), () =>
      Effect.sync(() => {
        level.lasting = level.lasting.filter((other) => other !== one);
      }),
    );
  });

/**
 * Writes what a level could not, as it is about to end well. It can have gone on since, such as from
 * a savepoint that code made itself, and then it commits changes. Where this fails, it does not.
 */
const writeLeft = (level: Level) =>
  Effect.suspend(() =>
    Effect.forEach(
      level.lasting.filter(({ isWritten }) => !isWritten),
      (one) => keeping(one, one.write),
      { discard: true },
    ),
  );

/**
 * How a transaction ends that something could not outlast: with that alone where it had only
 * failed, so nobody who handles the failure misses it. What it failed with is a defect after it.
 */
const endingWith = <A, E>(
  exit: Exit.Exit<A, E>,
  lost: ReadonlyArray<Exit.Exit<void>>,
): Exit.Exit<A, E> => {
  const reasons = lost.filter(Exit.isFailure).flatMap(({ cause }) => cause.reasons);

  if (reasons.length === 0) return exit;

  const ended = Exit.isFailure(exit)
    ? exit.cause.reasons.map((reason) =>
        Cause.isFailReason(reason) ? Cause.makeDieReason(reason.error) : reason,
      )
    : [];

  return Exit.failCause(Cause.fromReasons([...reasons, ...ended]));
};

/**
 * Has the transactions of a client write again what a rollback took. Where a savepoint is rolled
 * back, it is written in the transaction around it, and where the whole transaction is, after that
 * gave its connection back.
 */
export const follow = <C extends Client>(client: C): C => {
  if (followed.has(client)) return client;

  const { transactionService, withTransaction } = client;

  const followLevel = <A, E, R>(self: Effect.Effect<A, E, R>, parent: Level | undefined) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        const level: Level = { parent, lasting: [], isOpen: true };

        const exit = yield* Effect.serviceOption(transactionService).pipe(
          Effect.flatMap((started) => {
            if (Option.isSome(started)) levels.set(started.value, level);

            return self;
          }),
          Effect.tap(() => writeLeft(level)),
          Effect.onExit(() =>
            Effect.sync(() => {
              level.isOpen = false;
            }),
          ),
          withTransaction,
          restore,
          Effect.exit,
        );

        // A savepoint that ended well is a part of the transaction around it, which can still lose
        // what it has.
        const kept = Exit.isSuccess(exit) ? parent : undefined;

        kept?.lasting.push(...level.lasting);

        const lost =
          kept === undefined
            ? level.lasting.filter(({ isWritten }) => Exit.isFailure(exit) || !isWritten)
            : [];

        const written = yield* Effect.forEach(lost, ({ writeAgain }) => Effect.exit(writeAgain));

        return yield* endingWith(exit, written);
      }),
    );

  followed.add(client);

  return Object.assign(client, {
    withTransaction: <R, E, A>(self: Effect.Effect<A, E, R>) =>
      Effect.flatMap(
        Effect.serviceOption(transactionService),
        Option.match({
          onNone: () => followLevel(self, undefined),
          onSome: (outer) =>
            Option.match(levelOf(outer), {
              // Nobody would say how the transaction around it ends.
              onNone: () => withTransaction(self),
              onSome: (parent) => followLevel(self, parent),
            }),
        }),
      ),
  });
};
