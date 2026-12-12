// The overview, at `/`: every component by family, each a link to its page, then the components
// laid out as an app's settings page would be: every variant, tone and size of Button, a form
// with Selects, a Dialog and a region with themes of its own.

import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui/dialog";
import {
  Field,
  FieldDescription,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui/field";
import { Input, InputClear } from "@kutur-kit/effect-ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/effect-ui/select";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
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
import { looks as look } from "./overview.css.ts";
import { selects } from "./pages.css.ts";

import { button } from "@kutur-kit/effect-ui/button.css";

const variants = ["solid", "outline", "soft", "ghost"] as const;

const tones = ["neutral", "accent", "danger"] as const;

const sizes = ["sm", "md", "lg"] as const;

const sizeNames = { sm: "Small", md: "Medium", lg: "Large" } as const;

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
  Style.on(h, "section", look.card).children(
    Style.on(h, "div", look.cardHeader).children(
      Style.on(h, "h3", look.cardTitle).children(title),
      Style.on(h, "p", look.cardText).children(text),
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
      Style.on(h, "div", look.hero).children(
        pageHeader(h, {
          eyebrow: "@kutur-kit/effect-ui",
          title: "Effect UI's components, drawn with strict-css",
          lead: "Typed view functions over effect/ui/kit: one variant, tone and size for every control, state as values, and tokens an app themes with Token.theme.",
        }),
        Style.on(h, "p", look.cardText).children(
          "Theme sets the scheme, the accent, the radius and the density of every page: beside the page on a wide screen, and behind the Theme button on a narrow one.",
        ),
      ),

      Style.on(h, "div", look.index).children(
        families.map((family) =>
          Style.on(h, "section", look.family)
            .key(family.name)
            .attr("aria-labelledby", anchorOf(family))
            .children(
              Style.on(h, "div", look.familyHeader).children(
                Style.on(h, "h2", look.cardTitle).id(anchorOf(family)).children(family.name),
                Style.on(h, "p", look.cardText).children(family.summary),
              ),
              Style.on(h, "ul", look.entries).children(
                family.pages.map(({ page, title, summary }) =>
                  h.li.key(page).children(
                    Style.on(h, "a", look.entry)
                      .attr("href", AppRoute.print(AppRoute.Component({ params: { page } })))
                      .children(
                        Style.on(h, "span", look.entryTitle).children(title),
                        Style.on(h, "span", look.entrySummary).children(summary),
                      ),
                  ),
                ),
              ),
            ),
        ),
      ),

      Style.on(h, "div", look.familyHeader).children(
        Style.on(h, "h2", look.cardTitle).children("In an app"),
        Style.on(h, "p", look.cardText).children(
          "The components as a settings page would lay them out, on cards of the page's own.",
        ),
      ),

      Style.on(h, "div", look.blocks).children(
        card(
          h,
          {
            title: "Button",
            text: "Four variants in three tones and three sizes. An icon's box is the label's line, and it sits in the cap: as far from the end as from the top and the bottom.",
          },
          Style.on(h, "div", look.cardBody)
            .id("buttons")
            .children(
              Style.on(h, "div", look.matrix).children(
                tones.map((tone) =>
                  Style.on(h, "div", look.tone)
                    .key(tone)
                    .attrs({ role: "group", "aria-label": `${titled(tone)} buttons` })
                    .children(
                      Style.on(h, "div", look.toneName).children(titled(tone)),
                      Style.on(h, "div", look.variantRow).children(
                        variants.map((variant) =>
                          Button(h, { variant, tone }).key(variant).children(titled(variant)),
                        ),
                      ),
                    ),
                ),
              ),
              Style.on(h, "div", look.hairline),
              Style.on(h, "div", look.row).children(
                sizes.map((size) =>
                  Button(h, { variant: "solid", size, icon: "start" })
                    .key(size)
                    .children(Plus(h), titled(sizeNames[size])),
                ),
                sizes.map((size) =>
                  Button(h, { size, icon: "only" })
                    .key(`${size}-icon`)
                    .attr("aria-label", `Add, ${sizeNames[size].toLowerCase()}`)
                    .children(Plus(h)),
                ),
              ),
              Style.on(h, "div", look.hairline),
              Style.on(h, "div", look.row).children(
                Button(h, { variant: "outline", icon: "end" }).children("Continue", ArrowRight(h)),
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
          Style.on(h, "div", look.cardBody)
            .id("settings")
            .children(
              Style.on(h, "div", look.fields).children(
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
                    Style.on(h, "div", look.field).children(
                      SelectLabel(h, select).children("Region"),
                      SelectTrigger(h, select, { style: selects.wide }),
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
                      Style.on(h, "p", look.caption).children("Where the project's functions run."),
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
                    Style.on(h, "div", look.field).children(
                      SelectLabel(h, select).children("Runtime"),
                      SelectTrigger(h, select, { style: selects.wide }),
                      SelectContent(h, select).children(
                        runtimes.map((item) => SelectItem(h, select, item)),
                      ),
                      Style.on(h, "p", look.caption).children("New deployments use it."),
                    ),
                }),
              ),
            ),
          Style.on(h, "div", look.cardFooter).children(
            Style.on(h, "p", look.hint).children(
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
          Style.on(h, "div", look.cardBody)
            .id("members")
            .children(
              Style.on(h, "div", look.toolbar).children(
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
                            Style.on(h, "div", look.field).children(
                              SelectLabel(h, select).children("Role"),
                              SelectTrigger(h, select, { style: selects.wide }),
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
                ? Style.on(h, "p", look.empty).children(`No member matches "${model.search}".`)
                : Style.on(h, "ul", look.list).children(
                    shown.map(({ name, role }) =>
                      Style.on(h, "li", look.member)
                        .key(name)
                        .children(
                          Style.on(h, "span", look.name).children(name),
                          Style.on(h, "span", look.hint).children(role),
                        ),
                    ),
                  ),
            ),
          Style.on(h, "div", look.cardFooter).children(
            Style.on(h, "p", look.hint).children("Deleting a project cannot be undone."),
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
            text: "Three Token.theme looks on one element: rounder corners, a looser density and another brand. Everything below follows, and the page around it stays.",
          },
          Style.on(h, "div", look.cardBody)
            .id("region")
            .children(
              Style.on(h, "div", look.themed).children(
                Button(h, { variant: "solid", tone: "accent" }).children("Upgrade"),
                Button(h, { variant: "soft", tone: "accent" }).children("See plans"),
                Button(h, { variant: "outline" }).children("Later"),
                Style.on(h, "a", button, {
                  props: {
                    variant: "ghost",
                    tone: "accent",
                    size: undefined,
                    icon: "end",
                    active: undefined,
                    disabled: undefined,
                  },
                })
                  .attr("href", AppRoute.print(AppRoute.Component({ params: { page: "select" } })))
                  .children("A Select in a region", ArrowRight(h)),
              ),
            ),
        ),
      ),
    );
  },
});
