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
  /** What is true at the last reading, or none where the change begins after it and is missed. */
  readonly truth: State | undefined;
}

// A frame takes 50 ms on the clock of the page, so the first second has 20 of them.
const late = 21;

// Six frames that equal the one before end the wait: after the first frame, or after the second.
export const decides = { early: 7, late: late + 5 };

// The frames in which a change begins: the first, one in the middle, the last but one and the last of
// a wait that nothing disturbs, and then the first and the last after the first second.
export const early = [1, 4, decides.early - 1, decides.early];

export const afterSecond = [late, decides.late];

// The same of a wait that reads something to report from its start, and so lasts for the second.
export const overdue = [1, 10, late, decides.late - 1, decides.late];

/**
 * How long a change lasts. One that is over `within` the first second or `after` it is undone at the
 * start of a later frame, before six frames could show it. A `blink` is undone in the frame it began
 * in, and a `flicker` is a blink in each of seven frames, as many as end a wait.
 */
type Course = "within" | "after" | "stays" | "blink" | "flicker";

interface Sweep<State> {
  readonly from: State;
  readonly to: State;
  readonly frames: ReadonlyArray<number>;
  readonly courses: ReadonlyArray<Course>;
  /** Whether a check waits for something else than what the page starts as. */
  readonly isOverdue?: boolean;
  /** The last moment of a frame whose change the reading of that frame still sees. */
  readonly sees: Moment;
}

export const sweep = <State extends string>({
  from,
  to,
  frames,
  courses,
  isOverdue = false,
  sees,
}: Sweep<State>): ReadonlyArray<Cell<State>> => {
  const cell = (
    lasts: string,
    [first, ...rest]: readonly [Step<State>, ...ReadonlyArray<Step<State>>],
    truth: State | undefined,
  ): Cell<State> => ({
    name: `${from} to ${to} in the ${first.moment} of frame ${first.frame}, ${lasts}`,
    from,
    steps: [first, ...rest],
    isAnimated: !isOverdue && first.frame >= late,
    truth,
  });

  const seen = (frame: number, moment: Moment) =>
    !(isOverdue ? [decides.late] : [decides.early, decides.late]).includes(frame) ||
    moments.indexOf(moment) <= moments.indexOf(sees);

  return frames.flatMap((frame) =>
    moments.flatMap((moment, index) => {
      const begins = { frame, moment, state: to };
      const undone = (at: number) => ({ frame: at, moment: "callback" as const, state: from });

      const blinks = moments.slice(index + 1).map((ends) => ({
        ends,
        at: (count: number) => ({ frame: frame + count, moment: ends, state: from }),
      }));

      const kinds: Record<Course, () => ReadonlyArray<Cell<State>>> = {
        within: () => [cell("over within the second", [begins, undone(frame + 5)], from)],
        after: () => [
          cell("over after the second", [begins, undone(Math.max(frame, late) + 3)], from),
        ],
        stays: () => [cell("for good", [begins], seen(frame, moment) ? to : undefined)],
        blink: () => blinks.map(({ ends, at }) => cell(`until the ${ends}`, [begins, at(0)], from)),
        flicker: () =>
          blinks.map(({ ends, at }) =>
            cell(
              `until the ${ends}, in each of seven frames`,
              [
                begins,
                at(0),
                ...[1, 2, 3, 4, 5, 6].flatMap((count) => [
                  { ...begins, frame: frame + count },
                  at(count),
                ]),
              ],
              from,
            ),
          ),
      };

      return courses.flatMap((course) => kinds[course]());
    }),
  );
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
