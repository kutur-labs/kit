// A style module: how a popup says that it opened from a trigger that is nowhere in the window.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";

const mark = Cond.mark("popupStray");

/** Beside a popup whose trigger is out of the window: the first child of its positioner. */
export const strayed = Look.make({ mark });

/** In the look of a popup: its trigger is out of the window, and nothing brought it there. */
export const stray = Cond.beside(mark);
