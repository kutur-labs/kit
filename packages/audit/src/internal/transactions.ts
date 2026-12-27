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
  /**
   * The one level that has it, or how its write ended once none has it any more. None before a level
   * took it on, and after a log that failed took it back.
   */
  state: Level | Exit.Exit<void> | undefined;
  /** Done as the state changes, and another one then. */
  changed: Deferred.Deferred<void>;
}

export const lastingOf = (keeper: Keeper, entry: Entry): Lasting => ({
  keeper,
  entry,
  state: undefined,
  changed: Deferred.makeUnsafe(),
});

/** A transaction or a savepoint in it. */
export interface Level {
  readonly parent: Level | undefined;
  /** The savepoints in it that have not finished. One in a fiber of its own can outlive it. */
  readonly unfinished: Set<Level>;
  /** What it has. Its `state` says the same, so only `change` changes this. */
  readonly lasting: Set<Lasting>;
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

const change = (one: Lasting, state: Lasting["state"]) => {
  const { changed, state: before } = one;

  if (before !== undefined && !Exit.isExit(before)) before.lasting.delete(one);

  if (state !== undefined && !Exit.isExit(state)) state.lasting.add(one);

  one.state = state;
  one.changed = Deferred.makeUnsafe();
  Deferred.doneUnsafe(changed, Exit.void);
};

/**
 * Ends as the write of something does that a level took on. A level that goes on commits nothing
 * without what it has, and can be waiting for this fiber, so this does not wait for it. One that is
 * over waits for no log, but may not be able to hand on what it has.
 */
export const outcomeOf = (one: Lasting): Effect.Effect<void> =>
  Effect.suspend(() => {
    const { changed, state } = one;

    if (Exit.isExit(state)) return state;

    if (state !== undefined && !hasEnded(state)) return Effect.void;

    return Effect.andThen(Deferred.await(changed), outcomeOf(one));
  });

/**
 * Writes something that has to last in a level. If that has ended, it is written by itself, or by
 * what is around the level that took it on before. If the write in the level fails or is interrupted
 * while that goes on, nobody was told that it lasts, so it does not.
 */
export const writeLasting = (
  level: Level,
  one: Lasting,
  write: {
    /** Ends well too where the level ended meanwhile. */
    readonly inLevel: Effect.Effect<void>;
    readonly byItself: Effect.Effect<void>;
    readonly byOther: Effect.Effect<void>;
  },
): Effect.Effect<void> =>
  Effect.suspend(() => {
    const isAgain = one.state !== undefined;

    if (hasEnded(level)) return isAgain ? write.byOther : write.byItself;

    // What was written in a level is undone if that is rolled back.
    const writing = Effect.andThen(
      write.inLevel,
      Effect.suspend(() => (hasEnded(level) ? write.byOther : Effect.void)),
    );

    // The savepoint that lost it goes on to have it until it is written here.
    if (isAgain) return writing;

    // Before it is written, and at once: a level that ends meanwhile has to find it.
    change(one, level);

    return Effect.onError(writing, () =>
      Effect.sync(() => {
        if (!hasEnded(level)) change(one, undefined);
      }),
    );
  });

/**
 * What a level and the unfinished ones in it have. Those could end after the transaction did, and
 * nobody would write their entries until then.
 */
const heldBy = ({ lasting, unfinished }: Level): ReadonlyArray<Lasting> => [
  ...lasting,
  ...[...unfinished].flatMap(heldBy),
];

const byKeeper = (lasting: Iterable<Lasting>) => {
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

  const unfinished = [...level.unfinished].flatMap(heldBy);

  unfinished.forEach((one) => change(one, level));

  const [first] = unfinished;

  yield* first === undefined ? Effect.void : first.keeper.refuseUnfinished;

  const kept = byKeeper(level.lasting);
  const repaired = yield* Effect.forEach(kept, ([{ repair }, entries]) => repair(entries));

  yield* repaired.includes(true)
    ? Effect.forEach(kept, ([{ verify }, entries]) => verify(entries), { discard: true })
    : Effect.void;
});

/**
 * Gives away what a level has whose write ended. What is around it has it then, also where it could
 * not be written there because that is over too. One that lost it for good says so in its own end.
 */
const handOver = (level: Level, one: Lasting, exit: Exit.Exit<void>) => {
  const { parent } = level;

  // One around it that ended meanwhile took it over.
  if (one.state !== level) return;

  change(one, parent !== undefined && (Exit.isSuccess(exit) || hasEnded(parent)) ? parent : exit);
};

/**
 * Writes again what a level lost, one after another. The first that ends for want of the database
 * ends them all: each of the others could wait as long, and nobody can interrupt them.
 */
const writeLost = Effect.fnUntraced(function* (level: Level) {
  // All of them, as one around it that ends meanwhile takes them over and this waits for that.
  const lost = [...level.lasting];
  const written: Array<Exit.Exit<void>> = [];

  for (const one of lost) {
    const exit = yield* Effect.exit(one.keeper.writeAgain(one));

    written.push(exit);
    handOver(level, one, exit);

    if (!one.keeper.isOutOfReach(exit)) continue;

    // Those that were not tried end as this one did.
    [...level.lasting].forEach((other) => handOver(level, other, exit));

    break;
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

  const { afterCommit, transactionService, withTransaction } = client;

  const followLevel = <A, E, R>(self: Effect.Effect<A, E, R>, parent: Level | undefined) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        const level: Level = {
          parent,
          unfinished: new Set(),
          lasting: new Set(),
          isOpen: true,
        };

        const close = Effect.sync(() => {
          level.isOpen = false;
        });

        const settle = (state: Level | Exit.Exit<void>) =>
          heldBy(level).forEach((one) => change(one, state));

        // Once committed, the client runs these callbacks in order and waits for them before its
        // `withTransaction` returns. Those of the app can wait for a log, so this one comes first.
        // The ones of a savepoint run with those of the transaction.
        const settleCommitted =
          parent === undefined ? afterCommit(Effect.sync(() => settle(Exit.void))) : Effect.void;

        parent?.unfinished.add(level);

        const exit = yield* Effect.serviceOption(transactionService).pipe(
          Effect.tap((started) => {
            if (Option.isSome(started)) levels.set(started.value, level);

            return settleCommitted;
          }),
          Effect.andThen(self),
          Effect.onExit(() => close),
          Effect.tap(() => keepLasting(level)),
          withTransaction,
          restore,
          Effect.exit,
        );

        // A savepoint that ended well is a part of the transaction around it, which can still lose
        // what it has. Until it is written again, one around it that ends finds it here.
        settle(Exit.isFailure(exit) ? level : (parent ?? Exit.void));

        const written = Exit.isFailure(exit) ? yield* writeLost(level) : [];

        parent?.unfinished.delete(level);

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
