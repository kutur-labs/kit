import type { Size, Tone, Variant } from "@kutur-kit/effect-ui/looks";

// The overview, at `/`: every variant, tone and size of Button, a form with Selects, a
// Dialog and a region with themes of its own, laid out as an app's settings page would be.
import { UiSchema, type View } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Button, buttonStyles } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/effect-ui/select";
import { color, font, radius, space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { ArrowRight, Plus, Trash, pageHeader, stack, type ItemGroup } from "../kit.ts";
import { AppRoute } from "../routes.ts";
import { region } from "../theme.ts";

const variants = ["solid", "outline", "soft", "ghost"] as const satisfies ReadonlyArray<Variant>;

const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<Tone>;

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const titled = (name: string) => `${name.slice(0, 1).toUpperCase()}${name.slice(1)}`;

const regionGroups: ReadonlyArray<ItemGroup> = [
  {
    name: "Europe",
    items: [
      { value: "fra1", label: "Frankfurt, Germany" },
      { value: "cdg1", label: "Paris, France" },
      { value: "arn1", label: "Stockholm, Sweden" },
    ],
  },
  {
    name: "Americas",
    items: [
      { value: "iad1", label: "Washington, D.C., USA" },
      { value: "sfo1", label: "San Francisco, USA" },
      { value: "gru1", label: "São Paulo, Brazil" },
    ],
  },
  {
    name: "Asia Pacific",
    items: [
      { value: "hnd1", label: "Tokyo, Japan", disabled: true },
      { value: "syd1", label: "Sydney, Australia" },
    ],
  },
];

// Every option in the order it is drawn, which the Select navigates and reads labels from.
const regions = regionGroups.flatMap((group) => group.items);

const runtimes = [
  { value: "node-26", label: "Node.js 26" },
  { value: "node-24", label: "Node.js 24" },
  { value: "bun-1", label: "Bun 1.3" },
  { value: "edge", label: "Edge" },
] as const;

const roles = [
  { value: "owner", label: "Owner" },
  { value: "member", label: "Member" },
  { value: "viewer", label: "Viewer" },
] as const;

const s = stylex.create({
  actions: { display: "flex", flexWrap: "wrap", gap: space.x3, paddingBlockStart: space.x2 },
  hero: { display: "grid", gap: space.x5 },
  blocks: { display: "grid", gap: space.x6 },
  // A card: a hairline, the surface radius and the page's own color.
  card: {
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.surface,
    backgroundColor: color.bg,
  },
  cardHeader: {
    display: "grid",
    gap: space.x1,
    paddingBlock: `${space.x5} 0`,
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  cardTitle: {
    margin: 0,
    fontSize: font.lg,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineLg,
  },
  cardText: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
  cardBody: {
    display: "grid",
    gap: space.x5,
    paddingBlock: space.x5,
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  // The band under a card: what the card does on its start side, its action on its end side.
  cardFooter: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.x3,
    paddingBlock: space.x3,
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
    borderBlockStartWidth: 1,
    borderBlockStartStyle: "solid",
    borderBlockStartColor: color.border,
    borderEndStartRadius: radius.surface,
    borderEndEndRadius: radius.surface,
    backgroundColor: color.bgSubtle,
  },
  // One tone's buttons: a row per variant, a column per size.
  matrix: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 52rem)": "minmax(0, 1fr)",
    },
    gap: space.x8,
  },
  tone: { display: "grid", alignContent: "start", gap: space.x3 },
  toneName: {
    color: color.fgMuted,
    fontSize: font.xs,
    fontWeight: font.medium,
    lineHeight: font.lineXs,
  },
  variantRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 },
  fields: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 40rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
  },
  field: { display: "grid", alignContent: "start", gap: space.x2 },
  hint: { margin: 0, color: color.fgMuted, fontSize: font.sm, lineHeight: font.lineSm },
  wide: { inlineSize: "100%" },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 },
  // A row of a list: who, what they may do, and the action on them.
  member: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.x3,
  },
  who: { display: "grid", gap: 2, minInlineSize: 0 },
  name: { fontSize: font.md, fontWeight: font.medium, lineHeight: font.lineMd },
  hairline: {
    blockSize: 1,
    backgroundColor: { default: color.border, "@media (forced-colors: active)": "GrayText" },
  },
});

const OverviewMessage = UiSchema.TaggedEnum({
  ToggledRegion: { open: Schema.Boolean },
  PickedRegion: { value: Schema.String },
  ToggledRuntime: { open: Schema.Boolean },
  PickedRuntime: { value: Schema.String },
  ToggledRole: { open: Schema.Boolean },
  PickedRole: { value: Schema.String },
  ToggledInvite: { open: Schema.Boolean },
  ToggledDelete: { open: Schema.Boolean },
  PressedSave: {},
  PressedInvite: {},
  ConfirmedDelete: {},
});

type Message = typeof OverviewMessage.Type;

// A card of the page: what it shows, then its body and, for some, a footer band.
const card = (
  h: Html.H<Message>,
  { title, text }: Readonly<{ title: string; text: string }>,
  ...content: ReadonlyArray<View.Content<Message, never>>
) =>
  h.section
    .attrs(stylex.attrs(s.card))
    .children(
      h.div
        .attrs(stylex.attrs(s.cardHeader))
        .children(
          h.h2.attrs(stylex.attrs(s.cardTitle)).children(title),
          h.p.attrs(stylex.attrs(s.cardText)).children(text),
        ),
      content,
    );

/** The overview: the gallery's first page. */
export const OverviewPage = Html.component({
  name: "OverviewPage",
  model: Schema.Struct({
    regionOpen: Schema.Boolean,
    region: Schema.String,
    runtimeOpen: Schema.Boolean,
    runtime: Schema.String,
    roleOpen: Schema.Boolean,
    role: Schema.String,
    inviteOpen: Schema.Boolean,
    deleteOpen: Schema.Boolean,
    saved: Schema.Int,
    invited: Schema.Int,
  }),
  message: OverviewMessage,
}).make({
  init: () => ({
    regionOpen: false,
    region: "fra1",
    runtimeOpen: false,
    runtime: "node-26",
    roleOpen: false,
    role: "member",
    inviteOpen: false,
    deleteOpen: false,
    saved: 0,
    invited: 0,
  }),

  update: {
    ToggledRegion: ($, { open }) => $.evolve({ regionOpen: open }),
    PickedRegion: ($, { value }) => $.evolve({ region: value }),
    ToggledRuntime: ($, { open }) => $.evolve({ runtimeOpen: open }),
    PickedRuntime: ($, { value }) => $.evolve({ runtime: value }),
    ToggledRole: ($, { open }) => $.evolve({ roleOpen: open }),
    PickedRole: ($, { value }) => $.evolve({ role: value }),
    ToggledInvite: ($, { open }) => $.evolve({ inviteOpen: open }),
    ToggledDelete: ($, { open }) => $.evolve({ deleteOpen: open }),
    PressedSave: ($) => $.evolve({ saved: (saved) => saved + 1 }),
    PressedInvite: ($) => $.evolve({ invited: (invited) => invited + 1, inviteOpen: false }),
    ConfirmedDelete: ($) => $.evolve({ deleteOpen: false }),
  },

  view: (h, model) =>
    stack(h).children(
      h.div.attrs(stylex.attrs(s.hero)).children(
        pageHeader(h, {
          eyebrow: "@kutur-kit/effect-ui",
          title: "Effect UI's components, drawn with StyleX",
          lead: "Typed view functions over @effect/ui-kit: one variant, tone and size for every control, state as values, and tokens an app themes with createTheme.",
        }),
        h.div.attrs(stylex.attrs(s.actions)).children(
          h.a
            .attrs({
              href: AppRoute.print(AppRoute.Component({ params: { page: "button" } })),
              ...stylex.attrs(buttonStyles({ variant: "solid", size: "lg" })),
            })
            .children("Browse the components", ArrowRight(h)),
          h.a
            .attrs({
              href: AppRoute.print(AppRoute.Component({ params: { page: "dialog" } })),
              ...stylex.attrs(buttonStyles({ variant: "outline", size: "lg" })),
            })
            .children("Open a dialog"),
        ),
      ),

      h.div.attrs(stylex.attrs(s.blocks)).children(
        card(
          h,
          {
            title: "Button",
            text: "Four variants in three tones and three sizes. A tone is two custom properties the button sets on itself, so each variant is written once.",
          },
          h.div
            .id("buttons")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div.attrs(stylex.attrs(s.matrix)).children(
                tones.map((tone) =>
                  h.div
                    .key(tone)
                    .attrs({
                      role: "group",
                      "aria-label": `${titled(tone)} buttons`,
                      ...stylex.attrs(s.tone),
                    })
                    .children(
                      h.div.attrs(stylex.attrs(s.toneName)).children(titled(tone)),
                      variants.map((variant) =>
                        h.div
                          .key(variant)
                          .attrs(stylex.attrs(s.variantRow))
                          .children(
                            sizes.map((size) =>
                              Button(h, {
                                element: h.button.key(size),
                                variant,
                                tone,
                                size,
                              }).children(titled(variant)),
                            ),
                          ),
                      ),
                    ),
                ),
              ),
              h.div.attrs(stylex.attrs(s.hairline)),
              h.div
                .attrs(stylex.attrs(s.row))
                .children(
                  Button(h, { variant: "solid" }).children(Plus(h), "New project"),
                  Button(h, { variant: "outline", icon: true })
                    .attr("aria-label", "Add")
                    .children(Plus(h)),
                  Button(h, { variant: "ghost", tone: "danger", icon: true })
                    .attr("aria-label", "Delete")
                    .children(Trash(h)),
                  Button(h, { variant: "solid", props: { disabled: true } }).children("Disabled"),
                  Button(h, { variant: "outline", props: { disabled: true } }).children("Disabled"),
                  Button(h, { variant: "outline", active: true }).children("Held"),
                ),
            ),
        ),

        card(
          h,
          {
            title: "Project settings",
            text: "A Select is a trigger with a field's weight and a raised list. Its label names the trigger.",
          },
          h.div
            .id("settings")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div.attrs(stylex.attrs(s.fields)).children(
                Select(h, {
                  key: "region",
                  props: {
                    open: model.regionOpen,
                    value: model.region,
                    items: regions,
                    name: "region",
                    alignItemWithTrigger: false,
                    sideOffset: 4,
                  },
                  onEmit: {
                    RequestedOpen: () => OverviewMessage.ToggledRegion({ open: true }),
                    RequestedClose: () => OverviewMessage.ToggledRegion({ open: false }),
                    Picked: ({ value }) => OverviewMessage.PickedRegion({ value: String(value) }),
                    Settled: () => undefined,
                  },
                  view: (select) =>
                    h.div.attrs(stylex.attrs(s.field)).children(
                      SelectLabel(h, select).children("Region"),
                      SelectTrigger(h, select, { style: s.wide }),
                      SelectContent(h, select).children(
                        regionGroups.map(({ name, items }) =>
                          SelectGroup(h, select, name)
                            .key(name)
                            .children(
                              SelectGroupLabel(h, select, name).children(name),
                              items.map((item) => SelectItem(h, select, item)),
                            ),
                        ),
                      ),
                      h.p
                        .attrs(stylex.attrs(s.hint))
                        .children("Where the project's functions run."),
                    ),
                }),
                Select(h, {
                  key: "runtime",
                  props: {
                    open: model.runtimeOpen,
                    value: model.runtime,
                    items: runtimes,
                    name: "runtime",
                    alignItemWithTrigger: false,
                    sideOffset: 4,
                  },
                  onEmit: {
                    RequestedOpen: () => OverviewMessage.ToggledRuntime({ open: true }),
                    RequestedClose: () => OverviewMessage.ToggledRuntime({ open: false }),
                    Picked: ({ value }) => OverviewMessage.PickedRuntime({ value: String(value) }),
                    Settled: () => undefined,
                  },
                  view: (select) =>
                    h.div
                      .attrs(stylex.attrs(s.field))
                      .children(
                        SelectLabel(h, select).children("Runtime"),
                        SelectTrigger(h, select, { style: s.wide }),
                        SelectContent(h, select).children(
                          runtimes.map((item) => SelectItem(h, select, item)),
                        ),
                        h.p.attrs(stylex.attrs(s.hint)).children("New deployments use it."),
                      ),
                }),
              ),
            ),
          h.div.attrs(stylex.attrs(s.cardFooter)).children(
            h.p
              .attrs(stylex.attrs(s.hint))
              .children(
                model.saved === 0 ? "Changes apply to the next deployment." : "Saved just now.",
              ),
            Button(h, {
              variant: "solid",
              size: "sm",
              onPress: OverviewMessage.PressedSave(),
            }).children("Save"),
          ),
        ),

        card(
          h,
          {
            title: "Members",
            text: "A Dialog takes any drawn Button as its trigger. Its popup is in the top layer and follows the page's theme.",
          },
          h.div
            .id("members")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div.attrs(stylex.attrs(s.member)).children(
                h.div
                  .attrs(stylex.attrs(s.who))
                  .children(
                    h.span.attrs(stylex.attrs(s.name)).children("Ada Lovelace"),
                    h.span
                      .attrs(stylex.attrs(s.hint))
                      .children(
                        model.invited === 0
                          ? "Owner · 1 member"
                          : `Owner · ${model.invited + 1} members`,
                      ),
                  ),
                Dialog(h, {
                  key: "invite",
                  props: { open: model.inviteOpen },
                  onEmit: {
                    RequestedOpen: () => OverviewMessage.ToggledInvite({ open: true }),
                    RequestedClose: () => OverviewMessage.ToggledInvite({ open: false }),
                    Settled: () => undefined,
                  },
                  view: (dialog) =>
                    h.div.children(
                      dialog
                        .trigger(Button(h, { size: "sm", active: dialog.open }))
                        .children(Plus(h), "Invite"),
                      DialogContent(h, dialog, { width: "sm" })?.children(
                        DialogHeader(h).children(
                          DialogTitle(h, dialog).children("Invite a member"),
                          DialogDescription(h, dialog).children(
                            "They join the project with the role you pick.",
                          ),
                        ),
                        Select(h, {
                          key: "role",
                          props: {
                            open: model.roleOpen,
                            value: model.role,
                            items: roles,
                            alignItemWithTrigger: false,
                            sideOffset: 4,
                          },
                          onEmit: {
                            RequestedOpen: () => OverviewMessage.ToggledRole({ open: true }),
                            RequestedClose: () => OverviewMessage.ToggledRole({ open: false }),
                            Picked: ({ value }) =>
                              OverviewMessage.PickedRole({ value: String(value) }),
                            Settled: () => undefined,
                          },
                          view: (select) =>
                            h.div
                              .attrs(stylex.attrs(s.field))
                              .children(
                                SelectLabel(h, select).children("Role"),
                                SelectTrigger(h, select, { style: s.wide }),
                                SelectContent(h, select).children(
                                  roles.map((item) => SelectItem(h, select, item)),
                                ),
                              ),
                        }),
                        DialogFooter(h).children(
                          dialog.close(Button(h)).children("Cancel"),
                          Button(h, {
                            variant: "solid",
                            onPress: OverviewMessage.PressedInvite(),
                          }).children("Send invite"),
                        ),
                      ),
                    ),
                }),
              ),
            ),
          h.div.attrs(stylex.attrs(s.cardFooter)).children(
            h.p.attrs(stylex.attrs(s.hint)).children("Deleting a project cannot be undone."),
            Dialog(h, {
              key: "delete",
              props: { open: model.deleteOpen },
              onEmit: {
                RequestedOpen: () => OverviewMessage.ToggledDelete({ open: true }),
                RequestedClose: () => OverviewMessage.ToggledDelete({ open: false }),
                Settled: () => undefined,
              },
              view: (dialog) =>
                h.div.children(
                  dialog
                    .trigger(
                      Button(h, {
                        variant: "outline",
                        tone: "danger",
                        size: "sm",
                        active: dialog.open,
                      }),
                    )
                    .children("Delete project…"),
                  DialogContent(h, dialog, { width: "sm" })?.children(
                    DialogHeader(h).children(
                      DialogTitle(h, dialog).children("Delete the project?"),
                      DialogDescription(h, dialog).children(
                        "Its deployments, domains and environment variables go with it.",
                      ),
                    ),
                    DialogFooter(h).children(
                      dialog.close(Button(h)).children("Cancel"),
                      Button(h, {
                        variant: "solid",
                        tone: "danger",
                        onPress: OverviewMessage.ConfirmedDelete(),
                      }).children("Delete project"),
                    ),
                  ),
                ),
            }),
          ),
        ),

        card(
          h,
          {
            title: "A theme on a region",
            text: "Three createTheme classes on one element: rounder corners, a tighter density and another brand. Everything below follows, and the page around it stays.",
          },
          h.div
            .id("region")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div
                .attrs(stylex.attrs(region.round, region.compact, region.violet, s.row))
                .children(
                  Button(h, { variant: "solid", tone: "accent" }).children("Upgrade"),
                  Button(h, { variant: "soft", tone: "accent" }).children("See plans"),
                  Button(h, { variant: "outline" }).children("Later"),
                  h.a
                    .attrs({
                      href: AppRoute.print(AppRoute.Component({ params: { page: "select" } })),
                      ...stylex.attrs(buttonStyles({ variant: "ghost", tone: "accent" })),
                    })
                    .children("A Select in a region", ArrowRight(h)),
                ),
            ),
        ),
      ),
    ),
});
