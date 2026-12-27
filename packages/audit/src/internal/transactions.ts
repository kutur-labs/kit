import type { Entry } from "../Audit.ts";
import type * as PgClient from "@effect/sql-pg/PgClient";
import type * as SqlError from "effect/sql/SqlError";

import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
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
  /** Ends a transaction that must not commit, as a savepoint with an entry of it has not finished. */
  readonly refuseUnfinished: Effect.Effect<never>;
  /** Writes an entry in what is around the level that lost it: a transaction, or none. */
  readonly writeAgain: (one: Lasting) => Effect.Effect<void>;
  /** Whether a write ended so for want of the database, as the next one would. */
  readonly isOutOfReach: (exit: Exit.Exit<void>) => boolean;
}

/** What a transaction is to have, and what is to be there also if that is rolled back. */
export interface Lasting {
  readonly keeper: Keeper;
  readonly entry: Entry;
  /** Whether a transaction took it on, which alone writes it again then. */
  isTaken: boolean;
}

/** How each write ended that a transaction had taken on, once that is over. */
type Outcomes = ReadonlyMap<Lasting, Exit.Exit<void>>;

/** A transaction or a savepoint in it. */
export interface Level {
  readonly parent: Level | undefined;
  /** The savepoints in it that have not finished. One in a fiber of its own can outlive it. */
  readonly unfinished: Set<Level>;
  /** Of the outermost level, which its savepoints share. */
  readonly outcomes: Deferred.Deferred<Outcomes>;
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

/**
 * Whether a level is over, as it can be for a fiber that outlived it. A transaction is once it looks
 * at its entries: one that came after that would not be looked at.
 */
export const hasEnded = ({ isOpen, parent }: Level): boolean =>
  !isOpen || (parent !== undefined && hasEnded(parent));

const outermostOf = (level: Level): Level =>
  level.parent === undefined ? level : outermostOf(level.parent);

/**
 * How something ends that a level had taken on and that was not written before the level ended. While
 * the outermost one goes on, it has it and looks at it before it commits. It can be waiting for this
 * fiber, so this does not wait for it. None if it does not have it, as where a savepoint could not
 * write it again and the app handled that.
 */
export const outcomeOf = (
  level: Level,
  one: Lasting,
): Effect.Effect<Option.Option<Exit.Exit<void>>> =>
  Effect.suspend(() =>
    outermostOf(level).isOpen
      ? Effect.succeedSome(Exit.void)
      : Effect.map(Deferred.await(level.outcomes), (outcomes) =>
          Option.fromUndefinedOr(outcomes.get(one)),
        ),
  );

/**
 * Writes something that has to last in a level. If that has ended, it is written by itself, or by
 * the transaction that took it on before. If the write in the level fails or is interrupted, nobody
 * was told that it lasts, so it does not.
 */
export const writeLasting = (
  level: Level,
  one: Lasting,
  write: {
    readonly inLevel: Effect.Effect<void>;
    readonly byItself: Effect.Effect<void>;
    readonly byOther: Effect.Effect<void>;
  },
): Effect.Effect<void> =>
  Effect.suspend(() => {
    if (hasEnded(level) && !one.isTaken) return write.byItself;

    // Before it is written, and at once: a level that ends meanwhile has to find it. So has one that
    // ended and did not hand over yet what it has.
    one.isTaken = true;
    level.lasting.push(one);

    if (hasEnded(level)) return write.byOther;

    return Effect.onError(write.inLevel, () =>
      Effect.sync(() => {
        const index = level.lasting.indexOf(one);

        // Once, as the level can have it from an unfinished one too, whose log had returned.
        if (index !== -1) level.lasting.splice(index, 1);
      }),
    );
  });

/**
 * Takes over what a level and the unfinished ones in it are to have. Those could end after the
 * transaction did, and nobody would write their entries until then. One that a savepoint was writing
 * again is in both.
 */
const takeLasting = (level: Level): ReadonlyArray<Lasting> => {
  const { lasting, unfinished } = level;

  level.lasting = [];

  return [...new Set([...lasting, ...[...unfinished].flatMap(takeLasting)])];
};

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
 *
 * The code of a savepoint that has not finished can undo its entry between the look and the commit.
 * So a transaction with such a one does not commit. No savepoint gets an entry once this began, as
 * the transaction is over for the log then.
 */
const keepLasting = Effect.fnUntraced(function* (level: Level) {
  if (level.parent !== undefined) return;

  const unfinished = [...level.unfinished].flatMap(takeLasting);

  level.lasting.push(...unfinished);

  const [first] = unfinished;

  yield* first === undefined ? Effect.void : first.keeper.refuseUnfinished;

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

  for (const one of lost) {
    const exit = yield* Effect.exit(one.keeper.writeAgain(one));

    written.push(exit);

    if (one.keeper.isOutOfReach(exit)) break;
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
        const level: Level = {
          parent,
          unfinished: new Set(),
          outcomes: parent?.outcomes ?? Deferred.makeUnsafe(),
          lasting: [],
          isOpen: true,
        };

        const close = Effect.sync(() => {
          level.isOpen = false;
        });

        parent?.unfinished.add(level);

        const exit = yield* Effect.serviceOption(transactionService).pipe(
          Effect.flatMap((started) => {
            if (Option.isSome(started)) levels.set(started.value, level);

            return self;
          }),
          Effect.onExit(() => close),
          Effect.tap(() => keepLasting(level)),
          withTransaction,
          restore,
          Effect.exit,
        );

        // A savepoint that ended well is a part of the transaction around it, which can still lose
        // what it has.
        const lasting = takeLasting(level);

        if (Exit.isSuccess(exit)) parent?.lasting.push(...lasting);
        // Until they are written, a transaction around it that ends finds them here.
        else level.lasting.push(...lasting);

        const written = Exit.isFailure(exit) ? yield* writeLost(lasting) : [];

        parent?.unfinished.delete(level);

        // Those that were not tried end as the one did that ended them all.
        const outcomes = lasting.map(
          (one, index) => [one, written[index] ?? written.at(-1) ?? Exit.void] as const,
        );

        yield* parent === undefined
          ? Deferred.succeed(level.outcomes, new Map(outcomes))
          : Effect.void;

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
