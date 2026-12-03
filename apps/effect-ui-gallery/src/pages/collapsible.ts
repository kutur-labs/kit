// The Collapsible page: questions that open on their own, another anatomy with an icon button for
// a trigger, a panel find-in-page can reach, and a disabled one.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
  type CollapsibleParts,
} from "@kutur-kit/effect-ui-stylex/collapsible";
import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { corner, surface } from "@kutur-kit/effect-ui-stylex/looks";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const Name = Schema.Literals(["deploy", "rollback", "branches", "found", "disabled"]);

type Name = typeof Name.Type;

const questions = {
  deploy: {
    title: "How long does a deployment take?",
    text: "Most builds finish in under a minute, with tracking in the dashboard.",
  },
  rollback: {
    title: "Can I roll back a deployment?",
    text: "Promote any earlier deployment to production, with no rebuild.",
  },
  found: {
    title: "Do you keep build logs?",
    text: "Yes, for thirty days after the build, searchable from the dashboard.",
  },
  disabled: {
    title: "Can I deploy from a fork?",
    text: "Deployments from forks come with the Team plan.",
  },
} as const;

const branches = ["main", "preview/onboarding", "fix/edge-cache", "feat/regions"];

const s = stylex.create({
  column: { display: "grid", gap: space.x1, inlineSize: "100%", maxInlineSize: "30rem" },
  text: { margin: 0, textWrap: "pretty" },
  // Another anatomy: a heading with an icon button at its end over a list that opens under it.
  card: {
    display: "grid",
    gap: space.x2,
    inlineSize: "100%",
    maxInlineSize: "22rem",
    paddingBlock: space.x3,
    paddingInline: space.x3,
  },
  head: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.x2,
    paddingInline: `${space.x2} 0`,
  },
  heading: { margin: 0, fontSize: font.md, fontWeight: font.semibold, lineHeight: font.lineMd },
  branch: {
    margin: 0,
    paddingBlock: space.x2,
    paddingInline: space.x3,
    backgroundColor: color.bgSubtle,
    fontFamily: font.mono,
    fontSize: font.sm,
    lineHeight: font.lineSm,
  },
  branches: { display: "grid", gap: space.x2 },
  // The panel's own text indent is a row's: this one lines its branches up with the first.
  flush: { paddingInline: 0 },
});

const CollapsiblePageMessage = UiSchema.TaggedEnum({
  Toggled: { name: Name, open: Schema.Boolean },
});

type Message = typeof CollapsiblePageMessage.Type;

// Chevrons up and down: the list folds open or shut.
const Fold = <Msg>(h: Html.H<Msg>) => Icon(h, "m5 6 3-3 3 3", "m5 10 3 3 3-3");

const answer = (
  h: Html.H<Message>,
  name: Exclude<Name, "branches">,
  open: boolean,
  props: Readonly<{ hiddenUntilFound?: boolean; disabled?: boolean }> = {},
) =>
  Collapsible(h, {
    key: name,
    props: { open, ...props },
    onEmit: {
      Toggled: ({ open }) => CollapsiblePageMessage.Toggled({ name, open }),
      Settled: () => undefined,
    },
    view: (collapsible) =>
      CollapsibleRoot(h, collapsible).children(
        CollapsibleTrigger(h, collapsible).children(questions[name].title),
        CollapsiblePanel(h, collapsible)?.children(
          h.p.attrs(stylex.attrs(s.text)).children(questions[name].text),
        ),
      ),
  });

const branchList = (h: Html.H<Message>, collapsible: CollapsibleParts) =>
  h.div.attrs(stylex.attrs(surface.card, s.card)).children(
    h.div.attrs(stylex.attrs(s.head)).children(
      h.h3.attrs(stylex.attrs(s.heading)).children("4 branches deployed"),
      collapsible
        .trigger(
          Button(h, { variant: "ghost", size: "sm", icon: "only", active: collapsible.open }),
        )
        .attr("aria-label", "Show every branch")
        .children(Fold(h)),
    ),
    h.p.attrs(stylex.attrs(corner.item, s.branch)).children(branches[0]),
    CollapsiblePanel(h, collapsible, { style: s.flush })?.children(
      h.div
        .attrs(stylex.attrs(s.branches))
        .children(
          branches
            .slice(1)
            .map((branch) =>
              h.p.key(branch).attrs(stylex.attrs(corner.item, s.branch)).children(branch),
            ),
        ),
    ),
  );

/** Collapsible's page. */
export const CollapsiblePage = Html.component({
  name: "CollapsiblePage",
  model: Schema.Struct({ open: Schema.Array(Name) }),
  message: CollapsiblePageMessage,
}).make({
  init: () => ({ open: ["deploy"] }),

  update: {
    Toggled: ($, { name, open }) =>
      $.evolve({
        open: (names) => (open ? [...names, name] : names.filter((other) => other !== name)),
      }),
  },

  view: (h, model) => {
    const isOpen = (name: Name) => model.open.includes(name);

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/collapsible",
        title: "Collapsible",
        lead: "The elements of effect/ui/kit's Collapsible, drawn: a quiet row with a chevron in its end cap, over a panel that opens over its height and fades. Its trigger is behaviour only, so any drawn Button may be one.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Questions",
          caption:
            "Each question opens and closes on its own, with a press or with Enter and Space.",
          code: "CollapsibleTrigger(h, collapsible).children(title)",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            answer(h, "deploy", isOpen("deploy")),
            answer(h, "rollback", isOpen("rollback")),
          ),
      ),

      section(
        h,
        {
          id: "anatomy",
          heading: "Another anatomy",
          caption:
            "The trigger is an icon button beside a heading, which keeps its hover look while the list is open. The first branch shows either way.",
          code: 'collapsible.trigger(Button(h, { variant: "ghost", icon: "only", active: collapsible.open }))',
        },
        Collapsible(h, {
          key: "branches",
          props: { open: isOpen("branches") },
          onEmit: {
            Toggled: ({ open }) => CollapsiblePageMessage.Toggled({ name: "branches", open }),
            Settled: () => undefined,
          },
          view: (collapsible) => branchList(h, collapsible),
        }),
      ),

      section(
        h,
        {
          id: "found",
          heading: "Found in the page",
          caption:
            "With hiddenUntilFound the closed panel stays in the page, and opens when find-in-page reaches its text.",
          code: "Collapsible(h, { props: { open, hiddenUntilFound: true }, onEmit, view })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(answer(h, "found", isOpen("found"), { hiddenUntilFound: true })),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption: "The trigger is dimmed and takes no press.",
          code: "Collapsible(h, { props: { open, disabled: true }, onEmit, view })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(answer(h, "disabled", isOpen("disabled"), { disabled: true })),
      ),
    );
  },
});
