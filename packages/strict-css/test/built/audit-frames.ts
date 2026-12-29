// What a page changes by itself while a check waits for it to rest, at chosen points of the wait. The
// tests of the focus and of a popup share the script that makes the changes and the rule that says
// what a check has to report, which is the one of the reference: a change that is over by the last
// reading leaves what the page started as, and one that stays is what the page is.

/** The steps of a frame in which a page can act, in the order a browser takes them. */
const moments = ["callback", "resize", "intersection"] as const;

type Moment = (typeof moments)[number];

interface Step<State> {
  readonly frame: number;
  readonly moment: Moment;
  readonly state: State;
}

/** One page of a sweep: what it starts as, what it changes and what a check of it has to report. */
export interface Cell<State> {
  readonly name: string;
  readonly from: State;
  readonly steps: ReadonlyArray<Step<State>>;
  /** Whether an animation keeps the page from its rest for the first second. */
  readonly isAnimated: boolean;
  /** What is true at the last reading, or both that can be where the change begins after it. */
  readonly truth: readonly [State] | readonly [State, State];
  /** Whether the change begins in a frame that would end the wait. */
  readonly isDeciding: boolean;
  /** Its value of each dimension of the sweep. */
  readonly values: ReadonlyArray<string>;
}

// A frame takes 50 ms on the clock of the page, so the first second has 20 of them.
const late = 21;

// Six frames that equal the one before end the wait: after the first frame, or after the second.
export const decides = { early: 7, late: late + 5 };

// The frames in which a change begins: the first, one in the middle, the last but one and the last of
// a wait that nothing disturbs, and then the first and the last after the first second.
const early = [1, 4, decides.early - 1, decides.early];

const afterSecond = [late, decides.late];

// The same of a wait that reads something to report from its start, and so lasts for the second.
const overdue = [1, 10, late, decides.late - 1, decides.late];

/**
 * How long a change lasts. One that is over `within` the first second or `after` it is undone at the
 * start of a later frame, before six frames could show it. A `blink` is undone in the frame it began
 * in, and a `flicker` is a blink in each of seven frames, as many as end a wait.
 */
type Course = "within" | "after" | "stays" | "blink" | "flicker";

/**
 * What tells a check of a change: `facts` that it asks of the page before and after the browser has
 * answered, the `place` of a box, which the browser measures in between, or a `clip`, of which
 * nothing but that measure tells.
 */
type Sign = "facts" | "place" | "clip";

interface Change<State> {
  readonly from: State;
  readonly to: State;
  /**
   * What the page is from the frame after the change on, until the change is undone. Where the change
   * itself leaves nothing to report, it tells whether the check has read it. Not of a blink.
   */
  readonly next?: State;
  readonly sign?: Sign;
}

interface Sweep<State> extends Change<State> {
  readonly frames: ReadonlyArray<number>;
  readonly courses: ReadonlyArray<Course>;
  /** Whether a check waits for something else than what the page starts as. */
  readonly isOverdue?: boolean;
}

export const sweep = <State extends string>({
  from,
  to,
  next,
  sign = "facts",
  frames,
  courses,
  isOverdue = false,
}: Sweep<State>): ReadonlyArray<Cell<State>> => {
  const last = isOverdue ? [decides.late] : [decides.early, decides.late];

  return frames.flatMap((frame) =>
    moments.flatMap((moment, index) => {
      const begins = { frame, moment, state: to };
      const starts = (at: number, state: State) => ({ frame: at, moment: moments[0], state });
      const begun = next === undefined ? [begins] : [begins, starts(frame + 1, next)];
      const isMissed = sign === "clip" && last.includes(frame) && moment === "intersection";

      const cell = (
        lasts: string,
        steps: ReadonlyArray<Step<State>>,
        truth: Cell<State>["truth"] = [from],
      ): Cell<State> => ({
        name: `${from} to ${to} in the ${moment} of frame ${frame}, ${lasts}`,
        from,
        steps,
        isAnimated: !isOverdue && frame >= late,
        truth,
        isDeciding: last.includes(frame),
        values: [`${from} to ${to}`, moment, `frame ${frame}`, lasts],
      });

      const blinks = moments.slice(index + 1).map((ends) => ({
        ends,
        blink: (at: number) => [
          { ...begins, frame: at },
          { frame: at, moment: ends, state: from },
        ],
      }));

      const kinds: Record<Course, () => ReadonlyArray<Cell<State>>> = {
        within: () => [cell("over within the second", [...begun, starts(frame + 5, from)])],
        after: () => [
          cell("over after the second", [...begun, starts(Math.max(frame, late) + 3, from)]),
        ],
        stays: () => [cell("for good", begun, isMissed ? [from, to] : [next ?? to])],
        blink: () => blinks.map(({ ends, blink }) => cell(`until the ${ends}`, blink(frame))),
        // Of a place or a clip only up to the measure of the browser: it finds each later one there,
        // and its end always comes after the reading.
        flicker: () =>
          blinks.flatMap(({ ends, blink }) =>
            sign !== "facts" && ends === "intersection"
              ? []
              : cell(
                  `until the ${ends}, in each of seven frames`,
                  [0, 1, 2, 3, 4, 5, 6].flatMap((count) => blink(frame + count)),
                ),
          ),
      };

      return courses.flatMap((course) => kinds[course]());
    }),
  );
};

/** Every frame, moment and length of a change of a page that starts as what a check waits for. */
export const leaving = <State extends string>(change: Change<State>) => [
  ...sweep({ ...change, frames: early, courses: ["within", "after", "stays"] }),
  ...sweep({ ...change, frames: afterSecond, courses: ["after", "stays"] }),
];

/** Every one of a page that starts as something to report. */
export const arriving = <State extends string>(change: Change<State>) =>
  sweep({ ...change, isOverdue: true, frames: overdue, courses: ["blink", "flicker", "stays"] });

/**
 * The cells of a sweep that decide, and of the others as many as it takes for each value of a
 * dimension to meet every value of each other one that it meets in the whole sweep.
 */
export const paired = <State>(cells: ReadonlyArray<Cell<State>>): ReadonlyArray<Cell<State>> => {
  const met = new Set<string>();

  const pairsOf = ({ values }: Cell<State>) =>
    values.flatMap((one, index) => values.slice(index + 1).map((other) => `${one}, ${other}`));

  const isNew = (pair: string) => !met.has(pair);
  const chosen = cells.filter(({ isDeciding }) => isDeciding);

  for (const pair of chosen.flatMap(pairsOf)) met.add(pair);

  // The cell with the most new pairs is next, until no cell has one.
  for (;;) {
    let best: Cell<State> | undefined;
    let most = 0;

    for (const cell of cells) {
      const count = pairsOf(cell).filter(isNew).length;

      if (count > most) [best, most] = [cell, count];
    }

    if (best === undefined) return cells.filter((cell) => chosen.includes(cell));
    chosen.push(best);

    for (const pair of pairsOf(best)) met.add(pair);
  }
};

/** Declares what a script of a page needs to act in the frames that a check asks for. */
export const frames = `
  // Runs a step at the start of each frame that is asked for from now on, with its number. The check
  // asks for its first one once the action has ended, so a step comes after that however long it takes.
  const onFrames = (step) => {
    const { requestAnimationFrame } = window;
    let asked = 0;
    window.requestAnimationFrame = (answer) => {
      asked += 1;
      const count = asked;
      return requestAnimationFrame((now) => { step(count); answer(now); });
    };
  };
  const onFrame = (count, step) => onFrames((asked) => { if (asked === count) step(); });
  const observe = (Observer, answer) => {
    new Observer((_, observer) => { observer.disconnect(); answer(); }).observe(document.body);
  };
  // Runs a step in the frame that has just begun: at once, before the browser compares what shows with
  // the window, or after that and before a check hears of it. Chromium 161 calls the observers of a
  // frame in no fixed order, so the first of them to be called runs the step.
  const during = {
    callback: (step) => step(),
    resize: (step) => observe(ResizeObserver, step),
    intersection: (step) => {
      const { IntersectionObserver } = window;
      let isDone = false;
      const goAhead = () => {
        if (isDone) return;
        isDone = true;
        window.IntersectionObserver = IntersectionObserver;
        step();
      };
      window.IntersectionObserver = class extends IntersectionObserver {
        constructor(answer, options) {
          super((...told) => { goAhead(); answer(...told); }, options);
        }
      };
      observe(IntersectionObserver, goAhead);
    },
  };
  // Makes the changes of a cell by the function that puts each state. Each frame takes 50 ms on the
  // clock that the check reads, so that its first second ends with the same frame on any machine.
  const play = ({ from, steps, isAnimated }, put) => {
    let now = Math.round(performance.now());
    performance.now = () => now;
    put[from]();
    const fade = document.body.animate([{ opacity: 0.5 }, { opacity: 1 }], 60_000);
    if (!isAnimated) fade.cancel();
    onFrames((count) => {
      now += 50;
      document.body.dataset.frames = count;
      if (count === ${late}) fade.cancel();
      for (const { frame, moment, state } of steps) if (frame === count) during[moment](put[state]);
    });
  };`;
