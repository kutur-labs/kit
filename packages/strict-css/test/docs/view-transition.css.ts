// The example of src/ViewTransition.ts's module comment, which test/docs.test.ts holds to it and
// builds: the comment shows this file below its imports.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";

const fade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

// A move that plays where motion is welcome, and the fade in its place under reduced motion.
const slide = Motion.keyframes({ from: { translate: Css.xy(0, "1rem") } }, { reduced: fade });

const hero = ViewTransition.make("hero", {
  navigation: "auto",
  group: { animationDuration: "300ms" },
  old: { animationName: "none" },
  new: { animationName: slide, animationDuration: "200ms" },
});

const slow = ViewTransition.makeClass("slow", { group: { animationDuration: "1s" } });

export const card = Look.make({ viewTransitionName: hero, viewTransitionClass: slow });
