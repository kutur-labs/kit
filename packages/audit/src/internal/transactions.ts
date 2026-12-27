import type { Entry } from "../Audit.ts";
import type * as PgClient from "@effect/sql-pg/PgClient";
import type * as SqlError from "effect/sql/SqlError";

import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";

type Client = (typeof PgClient.PgClient)["Service"];

/** Has the entries of one log last. */
export interface Keeper {
  /**
   * Writes the entries that the transaction it is run in has no more, and answers whether there were
   * any. It dies of one that it cannot write, and fails where the app is to run the transaction again.
   */
  readonly repair: (entries: ReadonlyArray<Entry>) => Effect.Effect<boolean, SqlError.SqlError>;
  /** Changes nothing, and ends as `repair` does unless the transaction has every entry. */
  readonly verify: (entries: ReadonlyArray<Entry>) => Effect.Effect<void, SqlError.SqlError>;
  /** Writes an entry in what is around the level that lost it: a transaction, or none. */
  readonly writeAgain: (entry: Entry) => Effect.Effect<void>;
  /** Whether a write ended so for want of the database, as the next one would. */
  readonly isOutOfReach: (exit: Exit.Exit<void>) => boolean;
}

/** What a transaction is to have, and what is to be there also if that is rolled back. */
export interface Lasting {
  readonly keeper: Keeper;
  readonly entry: Entry;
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

/**
 * Writes something in a level that has not ended, and that has to last. If `write` fails or is
 * interrupted, nobody was told that it lasts, so it does not.
 */
export const writeLasting = (
  level: Level,
  write: Effect.Effect<void>,
  one: Lasting,
): Effect.Effect<void> =>
  Effect.suspend(() => {
    // Before it is written, as the level can end meanwhile if this is not its own fiber.
    level.lasting.push(one);

    return Effect.onError(write, () =>
      Effect.sync(() => {
        level.lasting = level.lasting.filter((other) => other !== one);
      }),
    );
  });

const byKeeper = (lasting: ReadonlyArray<Lasting>) => {
  const kept = new Map<Keeper, Array<Entry>>();

  for (const { keeper, entry } of lasting) {
    const entries = kept.get(keeper) ?? [];

    entries.push(entry);
    kept.set(keeper, entries);
  }

  return [...kept];
};

/**
 * Asks for what a transaction is to have, as it is about to commit. Its own statements can have
 * undone that, such as with a savepoint that code made itself. A savepoint commits nothing.
 *
 * To write one entry can undo another, as a trigger of the table can do anything. So nothing is
 * written after the last look, which is at all of them.
 */
const keepLasting = Effect.fnUntraced(function* (level: Level) {
  if (level.parent !== undefined) return;

  const kept = byKeeper(level.lasting);
  const repaired = yield* Effect.forEach(kept, ([{ repair }, entries]) => repair(entries));

  yield* repaired.includes(true)
    ? Effect.forEach(kept, ([{ verify }, entries]) => verify(entries), { discard: true })
    : Effect.void;
});

/**
 * Writes again what a level lost, one after another. The first that ends for want of the database
 * ends them all: each of the others could wait as long, and nobody can interrupt them.
 */
const writeLost = Effect.fnUntraced(function* (lost: ReadonlyArray<Lasting>) {
  const written: Array<Exit.Exit<void>> = [];

  for (const { keeper, entry } of lost) {
    const exit = yield* Effect.exit(keeper.writeAgain(entry));

    written.push(exit);

    if (keeper.isOutOfReach(exit)) break;
  }

  return written;
});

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
          Effect.tap(() => keepLasting(level)),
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
        if (Exit.isSuccess(exit)) parent?.lasting.push(...level.lasting);

        return yield* endingWith(exit, Exit.isFailure(exit) ? yield* writeLost(level.lasting) : []);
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
