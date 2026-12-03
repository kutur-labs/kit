// The overview, at `/`: every component by family, each a link to its page, then the components
// laid out as an app's settings page would be: every variant, tone and size of Button, a form
// with Selects, a Dialog and a region with themes of its own.

import type { Size, Tone, Variant } from "@kutur-kit/effect-ui-stylex/looks";

import { Button, buttonStyles } from "@kutur-kit/effect-ui-stylex/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui-stylex/dialog";
import {
  Field,
  FieldDescription,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { Input, InputClear } from "@kutur-kit/effect-ui-stylex/input";
import { corner, field, focus, surface } from "@kutur-kit/effect-ui-stylex/looks";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/effect-ui-stylex/select";
import {
  color,
  font,
  layers,
  radius,
  shadow,
  space,
} from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema, type View } from "effect/ui";
import { Html } from "effect/ui/html";

import { anchorOf, families } from "../catalog.ts";
import {
  ArrowRight,
  Globe,
  Plus,
  Search,
  Trash,
  User,
  pageHeader,
  stack,
  type ItemGroup,
} from "../kit.ts";
import { AppRoute } from "../routes.ts";
import { region } from "../theme.ts";

const variants = ["solid", "outline", "soft", "ghost"] as const satisfies ReadonlyArray<Variant>;

const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<Tone>;

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const sizeNames = { sm: "Small", md: "Medium", lg: "Large" } satisfies Record<Size, string>;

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

const members = [
  { name: "Ada Lovelace", role: "Owner" },
  { name: "Grace Hopper", role: "Member" },
  { name: "Katherine Johnson", role: "Member" },
  { name: "Margaret Hamilton", role: "Viewer" },
] as const;

const s = stylex.create({
  hero: { display: "grid", gap: space.x5 },
  // The index: each family under its name and one sentence, its components side by side.
  index: { display: "grid", gap: space.x10 },
  family: { display: "grid", gap: space.x4 },
  familyHeader: { display: "grid", gap: space.x1 },
  entries: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 14rem), 1fr))",
    gap: space.x3,
    margin: 0,
    paddingBlock: 0,
    paddingInline: 0,
    listStyleType: "none",
  },
  // A component's link, after `focus.ring`: a card as tall as its row, with a card's edge, which
  // the pointer tints. Forced colors drop the edge, so there an outline inside the box is it.
  entry: {
    [layers.edge]: shadow.card,
    boxSizing: "border-box",
    display: "grid",
    gap: space.x1,
    alignContent: "start",
    blockSize: "100%",
    paddingBlock: space.x4,
    paddingInline: space.x4,
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "LinkText", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    backgroundColor: {
      default: color.raised,
      ":hover": { default: null, "@media (hover: hover)": color.bgHover },
    },
    color: color.fg,
    textDecorationLine: "none",
    transitionDuration: {
      default: "0s",
      ":hover": { default: null, "@media (hover: hover)": "100ms" },
    },
    transitionProperty: "background-color",
  },
  entryTitle: { fontSize: font.md, fontWeight: font.medium, lineHeight: font.lineMd },
  // Quiet by its weight and its color, at the size of the name over it.
  entrySummary: {
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
  blocks: { display: "grid", gap: space.x6 },
  // A card: the library's raised surface in the page's flow.
  card: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)" },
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
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
  cardBody: {
    display: "grid",
    gap: space.x5,
    paddingBlock: space.x5,
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  // The band under a card, a well inset by 4px whose corner is the card's less that: what the
  // card does on its start side, its action on its end side. It names its fill as the surface
  // its action lies on, so the action's focus ring stands clear of it by that fill.
  cardFooter: {
    [layers.surface]: color.bgHover,
    display: "flex",
    flexWrap: "wrap",
    gap: space.x3,
    alignItems: "center",
    justifyContent: "space-between",
    marginBlock: `0 ${space.x1}`,
    marginInline: space.x1,
    paddingBlock: space.x2,
    paddingInline: {
      default: `${space.x5} ${space.x2}`,
      "@media (max-width: 40rem)": `${space.x3} ${space.x2}`,
    },
    borderRadius: {
      default: `calc(${radius.card} - ${space.x1})`,
      "@supports (corner-shape: squircle)": `calc(${radius.cardSmooth} - ${space.x1})`,
    },
    cornerShape: radius.curve,
    backgroundColor: color.bgHover,
  },
  // A row per tone: its name, then the four variants.
  matrix: { display: "grid", gap: space.x4 },
  tone: {
    display: "grid",
    gridTemplateColumns: {
      default: "5rem minmax(0, 1fr)",
      "@media (max-width: 40rem)": "minmax(0, 1fr)",
    },
    gap: space.x2,
    alignItems: "center",
  },
  toneName: {
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
  },
  variantRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 },
  fields: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 40rem)": "minmax(0, 1fr)",
    },
    gap: space.x5,
  },
  hint: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.sm,
    fontWeight: font.quiet,
    lineHeight: font.lineSm,
  },
  wide: { inlineSize: "100%" },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 },
  // The search field, and the action beside it.
  toolbar: { display: "flex", alignItems: "center", gap: space.x2 },
  list: { display: "grid", margin: 0, paddingBlock: 0, paddingInline: 0, listStyleType: "none" },
  // A row of a list: who, and what they may do.
  member: {
    display: "flex",
    gap: space.x3,
    alignItems: "center",
    justifyContent: "space-between",
    paddingBlock: space.x2,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: "solid",
    borderBlockStartColor: {
      default: color.border,
      "@media (forced-colors: active)": "GrayText",
    },
  },
  first: { borderBlockStartWidth: 0 },
  name: { fontSize: font.md, fontWeight: font.text, lineHeight: font.lineMd },
  empty: { paddingBlock: space.x4, textAlign: "center" },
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
  TypedName: { value: Schema.String },
  TypedDomain: { value: Schema.String },
  TypedSearch: { value: Schema.String },
  ClearedSearch: {},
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
    .attrs(stylex.attrs(surface.card, s.card))
    .children(
      h.div
        .attrs(stylex.attrs(s.cardHeader))
        .children(
          h.h3.attrs(stylex.attrs(s.cardTitle)).children(title),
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
    name: Schema.String,
    domain: Schema.String,
    search: Schema.String,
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
    name: "Analytical Engine",
    domain: "engine.example.com",
    search: "",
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
    TypedName: ($, { value }) => $.evolve({ name: value }),
    TypedDomain: ($, { value }) => $.evolve({ domain: value }),
    TypedSearch: ($, { value }) => $.evolve({ search: value }),
    ClearedSearch: ($) => $.evolve({ search: "" }),
    ToggledInvite: ($, { open }) => $.evolve({ inviteOpen: open }),
    ToggledDelete: ($, { open }) => $.evolve({ deleteOpen: open }),
    PressedSave: ($) => $.evolve({ saved: (saved) => saved + 1 }),
    PressedInvite: ($) => $.evolve({ invited: (invited) => invited + 1, inviteOpen: false }),
    ConfirmedDelete: ($) => $.evolve({ deleteOpen: false }),
  },

  view: (h, model) => {
    const shown = members.filter(({ name }) =>
      name.toLowerCase().includes(model.search.trim().toLowerCase()),
    );

    return stack(h).children(
      h.div.attrs(stylex.attrs(s.hero)).children(
        pageHeader(h, {
          eyebrow: "@kutur-kit/effect-ui-stylex",
          title: "Effect UI's components, drawn with StyleX",
          lead: "Typed view functions over effect/ui/kit: one variant, tone and size for every control, state as values, and tokens an app themes with createTheme.",
        }),
        h.p
          .attrs(stylex.attrs(s.cardText))
          .children(
            "Theme sets the scheme, the accent, the radius and the density of every page: beside the page on a wide screen, and behind the Theme button on a narrow one.",
          ),
      ),

      h.div.attrs(stylex.attrs(s.index)).children(
        families.map((family) =>
          h.section
            .key(family.name)
            .attrs({ "aria-labelledby": anchorOf(family), ...stylex.attrs(s.family) })
            .children(
              h.div
                .attrs(stylex.attrs(s.familyHeader))
                .children(
                  h.h2.id(anchorOf(family)).attrs(stylex.attrs(s.cardTitle)).children(family.name),
                  h.p.attrs(stylex.attrs(s.cardText)).children(family.summary),
                ),
              h.ul.attrs(stylex.attrs(s.entries)).children(
                family.pages.map(({ page, title, summary }) =>
                  h.li.key(page).children(
                    h.a
                      .attrs({
                        href: AppRoute.print(AppRoute.Component({ params: { page } })),
                        ...stylex.attrs(focus.ring, corner.card, s.entry),
                      })
                      .children(
                        h.span.attrs(stylex.attrs(s.entryTitle)).children(title),
                        h.span.attrs(stylex.attrs(s.entrySummary)).children(summary),
                      ),
                  ),
                ),
              ),
            ),
        ),
      ),

      h.div
        .attrs(stylex.attrs(s.familyHeader))
        .children(
          h.h2.attrs(stylex.attrs(s.cardTitle)).children("In an app"),
          h.p
            .attrs(stylex.attrs(s.cardText))
            .children(
              "The components as a settings page would lay them out, on cards of the page's own.",
            ),
        ),

      h.div.attrs(stylex.attrs(s.blocks)).children(
        card(
          h,
          {
            title: "Button",
            text: "Four variants in three tones and three sizes. An icon's box is the label's line, and it sits in the cap: as far from the end as from the top and the bottom.",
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
                      h.div.attrs(stylex.attrs(s.variantRow)).children(
                        variants.map((variant) =>
                          Button(h, {
                            element: h.button.key(variant),
                            variant,
                            tone,
                          }).children(titled(variant)),
                        ),
                      ),
                    ),
                ),
              ),
              h.div.attrs(stylex.attrs(s.hairline)),
              h.div.attrs(stylex.attrs(s.row)).children(
                sizes.map((size) =>
                  Button(h, {
                    element: h.button.key(size),
                    variant: "solid",
                    size,
                    icon: "start",
                  }).children(Plus(h), titled(sizeNames[size])),
                ),
                sizes.map((size) =>
                  Button(h, { element: h.button.key(`${size}-icon`), size, icon: "only" })
                    .attr("aria-label", `Add, ${sizeNames[size].toLowerCase()}`)
                    .children(Plus(h)),
                ),
              ),
              h.div.attrs(stylex.attrs(s.hairline)),
              h.div
                .attrs(stylex.attrs(s.row))
                .children(
                  Button(h, { variant: "outline", icon: "end" }).children(
                    "Continue",
                    ArrowRight(h),
                  ),
                  Button(h, { variant: "ghost", tone: "danger", icon: "only" })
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
            text: "A label and a caption start where the icon in the field's cap does, a gap from the field. A Select's trigger is a field too, and its list lies under it item for item.",
          },
          h.div
            .id("settings")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div.attrs(stylex.attrs(s.fields)).children(
                Field(h, {
                  key: "name",
                  props: { described: true, filled: model.name !== "" },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Name"),
                      FieldInput(h, field, {
                        props: { value: model.name },
                        onUpdate: ({ value }) => OverviewMessage.TypedName({ value }),
                        leading: User(h),
                      }).attrs({ name: "name", autocomplete: "off" }),
                      FieldDescription(h, field).children("Shown on the dashboard."),
                    ),
                }),
                Field(h, {
                  key: "domain",
                  props: { described: true, filled: model.domain !== "" },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Domain"),
                      FieldInput(h, field, {
                        props: { value: model.domain },
                        onUpdate: ({ value }) => OverviewMessage.TypedDomain({ value }),
                        leading: Globe(h),
                      }).attrs({ name: "domain", autocomplete: "off", placeholder: "example.com" }),
                      FieldDescription(h, field).children("Where the project answers."),
                    ),
                }),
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
                    h.div.attrs(stylex.attrs(field.root)).children(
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
                        .attrs(stylex.attrs(field.caption))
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
                      .attrs(stylex.attrs(field.root))
                      .children(
                        SelectLabel(h, select).children("Runtime"),
                        SelectTrigger(h, select, { style: s.wide }),
                        SelectContent(h, select).children(
                          runtimes.map((item) => SelectItem(h, select, item)),
                        ),
                        h.p.attrs(stylex.attrs(field.caption)).children("New deployments use it."),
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
            text: "An Input holds an icon and a clear button in its caps, and keeps its size as the button comes and goes. A Dialog takes any drawn Button as its trigger.",
          },
          h.div
            .id("members")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div.attrs(stylex.attrs(s.toolbar)).children(
                Input(h, {
                  props: { value: model.search },
                  onUpdate: ({ value }) => OverviewMessage.TypedSearch({ value }),
                  leading: Search(h),
                  // Always drawn, and hidden while there is nothing to clear.
                  trailing: InputClear(h, {
                    label: "Clear the search",
                    hidden: model.search === "",
                    onPress: OverviewMessage.ClearedSearch(),
                  }),
                }).attrs({
                  type: "search",
                  "aria-label": "Search members",
                  placeholder: "Search members",
                }),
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
                        .trigger(Button(h, { icon: "start", active: dialog.open }))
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
                              .attrs(stylex.attrs(field.root))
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
              shown.length === 0
                ? h.p
                    .attrs(stylex.attrs(s.hint, s.empty))
                    .children(`No member matches "${model.search}".`)
                : h.ul.attrs(stylex.attrs(s.list)).children(
                    shown.map(({ name, role }, index) =>
                      h.li
                        .key(name)
                        .attrs(stylex.attrs(s.member, index === 0 && s.first))
                        .children(
                          h.span.attrs(stylex.attrs(s.name)).children(name),
                          h.span.attrs(stylex.attrs(s.hint)).children(role),
                        ),
                    ),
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
            text: "Three createTheme classes on one element: rounder corners, a looser density and another brand. Everything below follows, and the page around it stays.",
          },
          h.div
            .id("region")
            .attrs(stylex.attrs(s.cardBody))
            .children(
              h.div.attrs(stylex.attrs(region.round, region.roomy, region.violet, s.row)).children(
                Button(h, { variant: "solid", tone: "accent" }).children("Upgrade"),
                Button(h, { variant: "soft", tone: "accent" }).children("See plans"),
                Button(h, { variant: "outline" }).children("Later"),
                h.a
                  .attrs({
                    href: AppRoute.print(AppRoute.Component({ params: { page: "select" } })),
                    ...stylex.attrs(
                      buttonStyles({ variant: "ghost", tone: "accent", icon: "end" }),
                    ),
                  })
                  .children("A Select in a region", ArrowRight(h)),
              ),
            ),
        ),
      ),
    );
  },
});
