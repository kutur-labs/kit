// What a page changes by itself in a frame that would end the wait of a check for its rest. The tests
// of the focus and of a popup share the script that makes the changes and the rule that says what a
// check has to report: a change that is over by the last reading leaves what the page started as, and
// one that stays is what the page is. The cells hold what the reference promises and are no proof of
// more: it states which changes a check can miss. There is a cell where a fault of the wait would
// answer something else, not one for each way to combine a change, a frame and a moment.

/** The steps of a frame in which a page can act, in the order a browser takes them. */
const moments = ["callback", "resize", "intersection"] as const;

type Moment = (typeof moments)[number];

/**
 * The moments after the check has read the frame. A focus or a place that changes at the start of a
 * frame differs from the frame before, so the count starts again whatever else the check compares.
 */
export const observers = ["resize", "intersection"] as const;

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
}

// A frame takes 50 ms on the clock of the page, so the first second has 20 of them.
const late = 21;

/**
 * The frames that would end the wait: the seventh of a page that nothing disturbs, as six have to
 * equal the first, and the sixth after the second of one that an animation or a fault keeps from it.
 */
export const decides = { early: 7, late: late + 5 };

/**
 * How long a change lasts. One that is over `within` the first second or `after` it is undone at the
 * start of a later frame. The first is there for long enough to be reported if the check did not wait
 * for the second, and the other is gone before six frames after the second could show it.
 */
type Course = "within" | "after" | "stays";

interface Change<State> {
  readonly from: State;
  readonly to: State;
  /**
   * What the page is from the frame after the change on, until the change is undone. Where the change
   * itself leaves nothing to report, it tells whether the check has read it.
   */
  readonly next?: State;
  /**
   * Whether the browser alone tells of the change, as it moves no box and changes nothing that the
   * check asks the page for. One that comes after the browser has measured is missed.
   */
  readonly isClip?: boolean;
  /** When in the frame it begins, where that is not at each moment. */
  readonly at?: ReadonlyArray<Moment>;
}

interface Sweep<State> extends Change<State> {
  readonly frames: ReadonlyArray<number>;
  readonly courses: ReadonlyArray<Course>;
  /** Whether a check waits for something else than what the page starts as. */
  readonly isOverdue?: boolean;
}

/** A change that begins in each of the frames, at each of the moments, and lasts for each course. */
export const sweep = <State extends string>({
  from,
  to,
  next,
  isClip = false,
  at = moments,
  frames,
  courses,
  isOverdue = false,
}: Sweep<State>): ReadonlyArray<Cell<State>> =>
  frames.flatMap((frame) =>
    at.flatMap((moment) => {
      const starts = (on: number, state: State) => ({ frame: on, moment: moments[0], state });
      const change = { frame, moment, state: to };
      const begun = next === undefined ? [change] : [change, starts(frame + 1, next)];

      const cell = (
        lasts: string,
        steps: ReadonlyArray<Step<State>>,
        truth: Cell<State>["truth"],
      ): Cell<State> => ({
        name: `${from} to ${to} in the ${moment} of frame ${frame}, ${lasts}`,
        from,
        steps,
        isAnimated: !isOverdue && frame >= late,
        truth,
      });

      const kinds: Record<Course, Cell<State>> = {
        within: cell("over within the second", [...begun, starts(frame + 8, from)], [from]),
        after: cell(
          "over after the second",
          [...begun, starts(Math.max(frame, late) + 3, from)],
          [from],
        ),
        stays: cell(
          "for good",
          begun,
          isClip && moment === "intersection" ? [from, to] : [next ?? to],
        ),
      };

      return courses.map((course) => kinds[course]);
    }),
  );

/** A page that starts as what a check waits for and changes in the frame that would end the wait. */
export const leaving = <State extends string>(change: Change<State>) =>
  sweep({ ...change, frames: [decides.early], courses: ["stays"] });

/** One that starts as something to report, which the wait gives a second to end. */
export const arriving = <State extends string>(change: Change<State>) =>
  sweep({ ...change, isOverdue: true, frames: [decides.late], courses: ["stays"] });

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
