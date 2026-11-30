# 0001. Design system and UI foundation: rationale

The decision record behind [index.md](index.md). `/develop` builds from
`index.md`; this file explains why.

## Context

CareConnect's admin portal will have about 30 screens across two portals: the
care organisation's Tenant portal (People & Care, Visits & Operations, Clinical,
Finance) and the Platform admin console (Tenant Management, Subscriptions &
Billing, Platform Monitoring). One developer has about nine weeks to build them.
Admins work long queues (KYC, incidents, payroll), make decisions that touch
money, identity and health records, and need every screen to behave the same way
so they do not misread a status or click the wrong button.

The scaffold already has ten shadcn primitives on Base UI, but the theme is
still shadcn's neutral default (black buttons, Geist font, a dark theme no one
designed). The Figma file is built on an Untitled UI style variable set: brand
orange `#EB5E20`, a teal brand section, cool greys, DM Sans, a 2 to 96px spacing
scale, and Untitled UI style shadows. Its Components page only covers
navigation, so the admin patterns (table, dialogs, form fields, badges, states)
have to be read off the screens themselves.

The scope makes WCAG 2.2 AA part of every feature's done line. Several Figma
colours fail it: white text on brand orange is about 3.4:1, white on the red
destructive button about 4.4:1, green badge text about 3.8:1, and placeholder
grey about 3:1. AA needs 4.5:1 for normal text.

Without a decision, every feature would restyle primitives on its own, colours
and spacing would drift screen by screen, the contrast failures would be copied
into 30 screens, and patterns like "where do table filters live" or "how does a
form show errors" would be answered differently each time. Fixing that after the
fact means touching every screen.

## Options considered

### Option 1: Restyle the existing shadcn and Base UI kit with two layer tokens

Keep the shadcn components already in `components/ui`. Put the Figma colours
into a raw palette, point shadcn's semantic variables (`--primary`, `--border`
and the rest) at it, add status tokens, and build the admin patterns (DataTable,
dialogs, Formik fields, page parts) as composed components on top.

**Pros**:

- Reuses the ten primitives and the Base UI accessibility work already in place
  (focus traps, keyboard handling, ARIA).
- Future `shadcn add` components pick up the brand with no rework, because the
  variable names stay.
- One place to change a colour; contrast fixes happen once in the token layer.

**Cons**:

- Not pixel exact: shadcn's component structure differs slightly from the
  Figma's Untitled UI components, so some details (button inner shadows, badge
  padding) need hand tuning.
- Two naming systems to map in your head (Figma's `fg-tertiary` versus shadcn's
  `muted-foreground`); `docs/design.md` has to hold the mapping.

### Option 2: Adopt the Untitled UI React kit

The Figma file is built on Untitled UI's variables, and Untitled UI ships a
React component kit on React Aria and Tailwind. Install it and build screens
from its components.

**Pros**:

- Closest visual match to the Figma, since the designer used the same system.
- A large set of ready components, including tables, date pickers and badges.

**Cons**:

- Replaces the shadcn and Base UI primitives already scaffolded, adding React
  Aria as a second accessibility layer.
- Its richer components sit behind a paid licence, and its Tailwind setup and
  token names would have to be reconciled with Tailwind 4 and the existing
  `globals.css`.
- It inherits the same contrast failures, because they live in the Figma
  colours, not the components.

### Option 3: Hand built components on Figma named tokens

Drop shadcn, name Tailwind tokens exactly as Figma does (`text-fg-tertiary`,
`bg-cta-primary`), and build each component from scratch on Base UI.

**Pros**:

- One naming system: a value in Figma's Dev Mode maps to a class with no
  translation.
- Full control over every component's structure.

**Cons**:

- Rewrites the ten existing primitives and every future one; that is weeks the
  timeline does not have.
- Fights shadcn on every future component add, since generated code expects
  shadcn's variable names.
- Figma's variable names are inconsistent (`Color/` and `Colors/` sets with
  different values for the same role), so mirroring them copies that mess into
  code.

## Rationale

Option 1 wins on the force that dominates this project: one developer, nine
weeks, 30 screens. The primitives and Base UI's accessibility behaviour already
exist, and the expensive part of the work (consistent admin patterns and AA
compliance) is the same in every option. Restyling through a token layer gets
the brand in place in a day, and every later `shadcn add` arrives on brand.
Option 2's visual fidelity is real, but it trades a working scaffold for a
second component system and a licence, and it does not fix contrast, which is a
colour problem, not a component one. Option 3 has the cleanest mapping to Figma,
but its cost is rewriting what already works, and the Figma variable names are
too inconsistent to be worth copying.

**Decisions made in the conversation, and why**:

- **Both portals, one kit.** The Figma's sidebar has Tenant and Admin types
  sharing every pattern. Two apps would duplicate the kit for no visual
  difference. Only `AuthLayout` (split hero versus centred card) and feature 6's
  nav config differ.
- **Darker step for text, Figma colour for accents.** You chose `#CC400C` for
  brand text and buttons. The same failure exists for danger (white on
  `#D64545`, 4.4:1) and success (badge text, 3.8:1), so the spec applies the
  same rule to them: `#B42318` and `#067647` for text and filled buttons, and
  the Figma colours for borders, icons and tints. This keeps the look close
  while meeting the scope's AA promise. If you would rather keep the Figma reds
  and greens exactly, that is a conscious AA exception and should be recorded.
- **DM Sans only.** It covers almost every Figma text style. Neue Haas Grotesk
  is a paid font used for one headline, and Inter differs from DM Sans by too
  little to justify a second font load.
- **Light only.** No dark design exists, and an untested dark theme is a
  contrast liability.
- **Two layer tokens and five status tones.** Two layers keep shadcn working
  while giving one place to change a colour. Five tones (adding info and neutral
  to red, amber and green) cover "in review" and "inactive" without overloading
  amber or grey, and a fixed meaning per tone is what makes "red means the same
  everywhere" enforceable.
- **URL state through nuqs.** Queues are worked by opening a row and coming
  back; the URL is the only place that survives refresh, Back and a shared link.
  `nuqs` handles typed parsing and defaults, which a hand rolled hook would have
  to reinvent. Runner up: a small hook over `useSearchParams`.
- **Server side pagination, as drawn.** Audit logs, wallets and incidents are
  too large to load whole. Previous and Next with "Page X of Y" matches the
  Figma and the likely API.
- **Filters popover with Apply.** It fits the Figma's Filters button and the
  existing popover primitive. Applying on Apply (not per change) avoids firing a
  query on every checkbox.
- **Row link plus selection, sort opt in.** Row click to detail and bulk
  selection were chosen; sort was kept because the scope's done line requires
  it, but each column turns it on only if the API supports it.
- **Formik through field and meta props, with a controller hook.** This mirrors
  the pattern you already use in backbone-web (`useSignUpEmailController` and
  `InputText`): logic in the hook, rendering in the component, no
  `FormikProvider`. The spec adds `helpers` for non text fields, and replaces
  backbone-web's absolutely placed error with an in flow error linked by
  `aria-describedby`, because the absolute one overlaps the next field and is
  invisible to screen readers.
- **Submit disabled only while submitting.** You first chose "disabled until
  dirty" to match the Figma's grey buttons. The cross check showed that browser
  autofill often fills sign in fields without marking a Formik form dirty,
  leaving Sign in grey with both fields filled, and a grey button never tells
  anyone why. You switched to: always clickable, and a click with errors shows
  them, focuses the first and announces the count. Edit forms keep the grey look
  through `ariaDisabled` plus `DisabledReason` "No changes yet", which stays
  focusable.
- **Type to confirm for the riskiest actions.** Two dialogs in a row train
  people to click twice; typing a phrase breaks autopilot and works by keyboard.
- **Hard max reason counter.** It prevents an error state entirely, and the
  visible minimum stops the "why is Submit grey" moment.
- **Disabled only for state, hidden for permission.** This follows the FRD, and
  the blocking dialog versus tooltip split follows the Figma, which already uses
  a dialog for "Role cannot be deleted".
- **Skeletons, inline error with Retry, top right toasts.** Skeletons avoid
  layout jump on dense tables; an inline error keeps the rest of the screen
  usable; top right matches the Figma alerts.
- **No showcase; lint plus a token contrast script.** You chose to skip a `/kit`
  page and automated axe checks to save time. The cross check showed what that
  costs: the first draft set input borders to `#D0D5DD` (1.47:1, a clear AA
  failure) and nothing in the plan would have caught it. You then added a small
  Node script that checks every declared colour pair on each `yarn lint`, with
  no browser needed. Focus order and screen reader output are still checked by
  hand and on the first real screens, and the follow-up asks for axe once
  Playwright exists.
- **Cross check fixes.** An independent review (a different model) found 35
  gaps, and you approved the recommended fix for each. The main ones: input
  borders and tone icons moved to steps that pass 3:1; the 500 steps became
  decoration only; muted text got a surface list; Tailwind's default palette is
  reset so the token rule can be enforced; the font variable was renamed to
  avoid a silent fallback loop; rows are keyed by id, not index; URL updates are
  batched and out of range pages clamped; dialogs use `AlertDialog` with a clear
  "caller toasts and rethrows" contract; `DisabledReason` uses `aria-disabled`
  instead of a wrapper; and format, layering, state and layout rules were added
  so the build does not invent them.

**Calls made while writing** (each with the runner up):

- **Field files in `components/form/`, composites in `components/patterns/`.**
  This keeps `components/ui` for shadcn primitives, as `AGENTS.md` says. Runner
  up: everything in `components/ui`, which mixes generated and hand built code.
- **`helpers={formik.getFieldHelpers(name)}` for non text fields.** This is
  Formik's own API for setting values and touched state. Runner up: an
  `onValueChange` prop per field, which duplicates what `helpers` gives.
- **Base UI `OTPField` for the OTP field.** The installed `@base-ui/react` 1.6
  ships one, so no new dependency is needed. Runner up: `input-otp`, which
  backbone-web uses.
- **Base UI Select, Combobox, Tooltip and AlertDialog.** All are in the
  installed version (checked), so nothing new is added. Runner up: a third party
  combobox.
- **No Base UI `Field` or `Form`.** They run their own validation and error
  display, which would compete with Formik and Yup. The kit wires labels, hints
  and errors itself. Runner up: Base UI `Field` with Formik feeding it, which
  means two systems deciding when an error shows.
- **Format defaults: `Africa/Lagos` time, `en-GB` style dates, naira with 2
  decimals.** The product is Nigerian (NIN, BVN in the FRD). Feature 2 may
  override them. Runner up: browser locale, which shows different dates to
  different admins.
- **URL history replace, not push.** Back leaves the list rather than stepping
  through every page change, while refresh and returning from a detail page
  still restore the view. Runner up: push, which makes Back tedious on long
  queues.
- **Selection per visible page only.** It is simple, and it is safe for
  destructive bulk actions (the admin sees every row they act on). Runner up:
  selection kept across pages, which needs a "select all N matching" flow and
  server support.
- **Toasts: success and info close after 5 seconds; warning and error stay until
  closed.** People need time to read an error; this also respects AA's timing
  guidance. Runner up: everything closes after 5 seconds.
- **Type to confirm comparison ignores case and surrounding spaces.** The
  friction comes from typing, not from matching case exactly. Runner up: exact
  match.
- **Focus outline 2px `#CC400C` with a 2px offset**, inset inside clipped
  containers. It passes 3:1 on every surface it meets (4.05 at worst, on
  `grey-200`). Runner up: Untitled UI's soft 4px ring at 24% opacity, which
  fails 3:1 on white.
- **Explicit radius values** (6, 8, 10, 12, 16) instead of shadcn's multiples of
  `--radius`, so each maps exactly to a Figma value.
- **Placeholder grey `#757575`** instead of `#969696`, which is 3:1 and hard to
  read.
