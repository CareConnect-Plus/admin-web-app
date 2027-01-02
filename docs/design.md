---
name: CareConnect Admin
source: figma
figma_file: HlaydYbHqVVzmZTPkusjmm
spec: docs/specs/0001-design-system-ui-foundation/index.md
tokens: app/globals.css
contrast_pairs: design/contrast-pairs.json
status: complete (all four slices of spec 0001)
---

# CareConnect Admin design system

This is the visual language for the CareConnect back office: the Tenant portal
(the care organisation's admins) and the Platform admin console. Read it before
you build any screen. The token values live in
[`app/globals.css`](../app/globals.css); this file explains what they mean and
how to use them. When this file and a Figma frame disagree, this file wins.

## Character

Calm, clinical, and trustworthy. Admins here approve carers, move money, and
respond to incidents, so the interface stays quiet and lets status speak. White
surfaces, one warm brand orange used sparingly for the main action and the
current place, a teal for information, and a strict set of status colours that
mean the same thing on every screen. DM Sans throughout, medium weight for
labels and actions. Depth comes from soft shadows and thin grey borders, never
heavy fills.

## Build mandate

1. Use semantic token classes only (`bg-primary`, `text-danger`,
   `border-input`). Raw scale classes (`bg-brand-500`) and colour literals (hex,
   rgb, `bg-[#fff]`) never appear outside `app/globals.css`. Tailwind's default
   palette is switched off, so `bg-red-500` does not exist.
2. Every new text or meaningful border pair goes into
   `design/contrast-pairs.json` in the same change. `yarn lint` fails if any
   pair drops below WCAG 2.2 AA.
3. The 500 steps of brand, teal, warning and danger are decoration only. Text,
   icons that carry meaning, and borders that carry meaning use the steps in the
   allowed pairs table.
4. Status always carries text. Colour is never the only signal.
5. Light mode only. No `dark:` classes.
6. One font (DM Sans) and one icon set (`lucide-react`).
7. Every interactive element shows the focus outline on keyboard focus (below).
   Do not remove it.

## Colour

### Raw palette (layer 1)

Defined in `@theme` in `globals.css`. Referenced only from `globals.css`.

| Scale   | Step         | Value                           | Note                                                       |
| ------- | ------------ | ------------------------------- | ---------------------------------------------------------- |
| brand   | 50           | `#FEF5F2`                       |                                                            |
|         | 500          | `#EB5E20`                       | decoration only                                            |
|         | 600          | `#CC400C`                       |                                                            |
|         | 700          | `#B2370A`                       | added for contrast                                         |
| teal    | 50           | `#EFFBFC`                       | added for contrast                                         |
|         | 200          | `#97DDE3`                       |                                                            |
|         | 500          | `#20BEC9`                       | decoration only                                            |
|         | 700          | `#10767F`                       |                                                            |
|         | 800          | `#185E64`                       |                                                            |
| grey    | 50           | `#FAFAFA`                       |                                                            |
|         | 100          | `#F0F2F5`                       |                                                            |
|         | 200          | `#E9EAEB`                       | added for contrast                                         |
|         | 300          | `#D0D5DD`                       |                                                            |
|         | 400          | `#98A2B3`                       |                                                            |
|         | 500          | `#667185`                       |                                                            |
|         | 600          | `#757575`                       |                                                            |
|         | 700          | `#344054`                       |                                                            |
|         | 800          | `#2C2C2C`                       |                                                            |
|         | 900          | `#101928`                       |                                                            |
| success | 50, 200, 500 | `#ECFDF3`, `#ABEFC6`, `#079455` |                                                            |
|         | 700          | `#067647`                       | added for contrast                                         |
| warning | 50, 200, 300 | `#FFFAEB`, `#FEDF89`, `#FEC84B` |                                                            |
|         | 700          | `#B54708`                       | added for contrast                                         |
| danger  | 50, 200, 500 | `#FBEBEA`, `#F4C7C3`, `#D64545` | 500 is decoration only                                     |
|         | 700, 800     | `#B42318`, `#912018`            | added for contrast                                         |
| ink     | 900          | `#0D0D0D`                       |                                                            |
| overlay | 900          | `#0A0D12`                       | dialogs at 70% with a 16px blur; auth hero at 60%, no blur |

"Added for contrast" steps are not Figma variables. They are the nearest steps
of the same ramp, added so text and meaningful borders pass AA. The designer
should know about them (see the spec's follow up list) so the next Figma round
does not drift back.

### Semantic tokens (layer 2)

Defined in `:root`, registered as colour utilities in `@theme inline`. These are
the classes you use.

| Token                                             | Points at                                        | Use                                                                   |
| ------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------- |
| `background`, `card`, `popover`                   | white                                            | page and surfaces                                                     |
| `foreground`                                      | ink 900                                          | primary text                                                          |
| `muted-foreground`                                | grey 500                                         | supporting text, on white and grey 50 only                            |
| `subtle-foreground`                               | grey 700                                         | supporting text on grey 100 and on tints (toast body)                 |
| `placeholder`                                     | grey 600                                         | input placeholders, on white only                                     |
| `muted`, `accent`                                 | grey 50                                          | row hover, subtle fills, button hover                                 |
| `border`                                          | grey 200                                         | card and table borders, dividers (decorative)                         |
| `input`                                           | grey 500                                         | input, checkbox and radio borders (meaningful, 3:1)                   |
| `input-hover`                                     | grey 700                                         | input border on hover                                                 |
| `primary`                                         | brand 600                                        | filled primary buttons, links, checked controls, selected card border |
| `primary-hover`                                   | brand 700                                        | primary button hover and press                                        |
| `primary-foreground`                              | white                                            | text on primary and destructive                                       |
| `brand-accent`                                    | brand 500                                        | active nav bar, decoration only                                       |
| `brand-tint`                                      | brand 50                                         | selected row, selected card fill, active nav fill, date range         |
| `destructive`                                     | danger 700                                       | destructive buttons only                                              |
| `destructive-hover`                               | danger 800                                       | destructive button hover                                              |
| `ring`                                            | brand 600                                        | focus outline                                                         |
| `skeleton`                                        | grey 100                                         | skeleton blocks                                                       |
| `pressed`                                         | grey 100                                         | secondary and ghost button press                                      |
| `disabled`                                        | grey 300                                         | filled button disabled background                                     |
| `disabled-foreground`                             | grey 400                                         | disabled text (exempt from contrast rules)                            |
| `overlay`                                         | overlay 900                                      | dialog backdrop (`bg-overlay/70`), auth hero (`bg-overlay/60`)        |
| `on-overlay`                                      | white                                            | text on the auth hero overlay                                         |
| `tooltip`, `tooltip-foreground`                   | grey 900, white                                  | tooltip fill and text                                                 |
| `success`, `warning`, `danger`, `info`, `neutral` | 700 step (info is teal 700, neutral is grey 700) | status text and tone icons; `danger` is also inline error text        |
| `<tone>-tint`                                     | 50 step (neutral is grey 100)                    | badge, toast and alert fills                                          |
| `<tone>-border`                                   | 200 step (neutral is grey 300)                   | badge, toast and alert borders (decorative)                           |

`input-hover`, `pressed`, `disabled`, `disabled-foreground`, `on-overlay` and
the two `tooltip` tokens were added during the build so the component state
table below can be written with semantic classes only.

Rule: `destructive` is for destructive buttons. `danger` is for everything else
red. Both are danger 700.

The `map-*` tokens belong to the live visit map only (spec 0017). MapLibre
paints on a canvas, so `mapStyle.ts` reads them at runtime. `map-pin-in` (green)
and `map-pin-out` (blue) are the two pin fills; the label beside a pin always
says what it means.

The `tag-orange` and `tag-blue` tokens (each with `-tint` and `-border`) colour
a subscription plan's feature tags only (spec 0022). They name a category and
never mean a status.

The `meter-*` tokens (`meter-success`, `meter-warning`, `meter-danger`) fill the
Tenant Growth & Mix bars (spec 0023) and the Platform Health meters, chart line
and bars past a limit (spec 0024). They are decoration: a label, figure or
hidden table beside each carries its value.

Charts (`chart-1` to `chart-5`) and the sidebar tokens are mapped to the palette
but not designed yet. Features 31 (analytics) and 6 (app shell) settle them.

### Allowed pairs

These are the pairs `design/contrast-pairs.json` holds.
`scripts/check-contrast.mjs` resolves each token from `globals.css`, computes
the WCAG ratio, and fails below the minimum. 4.5 is for normal text; 3 is for
large text (24px, or 18.66px bold), meaningful borders, icons and the focus
ring.

| Foreground                                   | Background                                                     | Minimum |
| -------------------------------------------- | -------------------------------------------------------------- | ------- |
| `foreground`                                 | white, `muted`, `brand-tint`, `pressed`, each tone tint        | 4.5     |
| `muted-foreground`                           | white, `muted`, `brand-tint` (second line in a selected row)   | 4.5     |
| `subtle-foreground`                          | `neutral-tint`, success, warning, danger and info tints        | 4.5     |
| `placeholder`                                | white                                                          | 4.5     |
| `primary` (link text)                        | white                                                          | 4.5     |
| white                                        | `primary`, `primary-hover`, `destructive`, `destructive-hover` | 4.5     |
| each tone text                               | its tint                                                       | 4.5     |
| `danger` (error text)                        | white                                                          | 4.5     |
| `input`, `input-hover` (border)              | white, `muted`                                                 | 3       |
| `primary` (selected border, checked control) | `brand-tint`                                                   | 3       |
| `ring`                                       | white, `muted`, `brand-tint`, `border`                         | 3       |
| each tone icon                               | white (and its tint, covered above)                            | 3       |
| white, `on-overlay`                          | `overlay` at 60% over white (the hero's worst case)            | 4.5     |
| `tooltip-foreground`                         | `tooltip`                                                      | 4.5     |

If you need a pair that is not here, add it to the JSON file and run
`yarn lint`. If it fails, pick a darker step; do not lower the minimum.

## Type

DM Sans, loaded once through `next/font/google` (400, 500, 600, 700) as
`--font-dm-sans`. `font-mono` falls back to the system monospace stack. Line
heights are never 100% (that clips descenders).

| Role                            | Class                        | Size / line height | Weight                         |
| ------------------------------- | ---------------------------- | ------------------ | ------------------------------ |
| Caption, table header, badge    | `text-xs`                    | 12 / 18            | 500 or 600                     |
| Body, input, table cell, button | `text-sm` (the body default) | 14 / 20            | 400 body, 500 label and button |
| Body large, card title          | `text-base`                  | 16 / 24            | 500 or 600                     |
| Section title, dialog title     | `text-lg`                    | 18 / 28            | 600                            |
| Page title                      | `text-2xl`                   | 24 / 32            | 600                            |
| Metric number                   | `text-metric`                | 32 / 40            | 700                            |
| Auth hero headline              | `text-display`               | 40 / 48            | 600                            |

## Spacing, radius, shadow, layering

**Spacing**: Tailwind's 4px scale covers every Figma spacing token. Page padding
is 32px (`p-8`).

**Radius**: `rounded-sm` 6px, `rounded-md` 8px (buttons, inputs), `rounded-lg`
10px, `rounded-xl` 12px (cards, table wrapper, popovers, toasts), `rounded-2xl`
16px (dialogs), `rounded-full`.

**Shadow** (colour overlay 900): `shadow-xs` for buttons and inputs, `shadow-sm`
for cards, `shadow-xl` for dialogs, popovers and toasts,
`shadow-(--shadow-menu)` for the tenant sidebar's organisation menu only. The
Figma's inner "skeuomorphic" button shadow is not used.

**Layering**, lowest first:

| Layer                     | z      |
| ------------------------- | ------ |
| Page                      | auto   |
| Sticky table header       | `z-10` |
| Dialog overlay and dialog | `z-50` |
| Popover, select, tooltip  | `z-50` |
| Toast viewport            | `z-60` |

**Widths**: confirm and blocking dialogs 400px (the `DialogContent` default);
type to confirm and reason dialogs 480px (`sm:max-w-[480px]`). Popovers at most
360px. Dialogs never exceed the viewport and scroll inside.

Popovers, selects and tooltips share the dialog's layer. They mount later, so
they open above the dialog they sit in.

**Minimum width**: the portal is desktop first, supported from 1024px.

## Focus

Every interactive element shows a 2px `ring` outline, offset 2px, on
`:focus-visible`. The base layer sets it for everything; kit components use the
`focus-ring` utility, which also sets the ring colour at rest so
`transition-colors` never fades the outline in from the text colour. Inside
containers that clip (a table wrapper, a scroll region) use `focus-ring-inset`,
which draws the outline inside the element. Never use `outline-none` on its own.

## Motion

Short and functional: 150ms for dialogs and popovers, 400ms for toast stacking,
a 1.2s loop for the table's refetch bar (`animate-progress`). Under
`prefers-reduced-motion` all animation and transition stops (skeleton pulse,
spinners, toast motion), set once in `globals.css`.

## Component states

| Part                            | Default                                                                 | Hover                  | Active                               | Disabled (also `ariaDisabled`)                        |
| ------------------------------- | ----------------------------------------------------------------------- | ---------------------- | ------------------------------------ | ----------------------------------------------------- |
| Button `primary`                | bg `primary`, text white                                                | bg `primary-hover`     | bg `primary-hover`, 1px down         | bg `disabled`, text white                             |
| Button `secondary`              | bg white, border `input`, text `foreground`                             | bg `muted`             | bg `pressed`                         | bg white, border `border`, text `disabled-foreground` |
| Button `ghost`                  | transparent, text `foreground`                                          | bg `muted`             | bg `pressed`                         | text `disabled-foreground`                            |
| Button `destructive`            | bg `destructive`, text white                                            | bg `destructive-hover` | bg `destructive-hover`               | as primary disabled                                   |
| Button `destructive-outline`    | bg white, border `danger`, text `danger`                                | bg `danger-tint`       | bg `danger-tint`                     | border `border`, text `disabled-foreground`           |
| Button `link`                   | text `primary`, underline on hover; inside running text add `underline` | underline              | underline                            | text `disabled-foreground`, no underline              |
| Input                           | bg white, border `input`                                                | border `input-hover`   | focus: border `primary` plus outline | bg `muted`, border `border`, text `muted-foreground`  |
| Input in error (`aria-invalid`) | border `danger`                                                         | same                   | same                                 | n/a                                                   |
| Table header                    | bg `muted`, text `muted-foreground`, 12/18 medium                       |                        |                                      |                                                       |
| Table row                       | bg white                                                                | bg `muted`             |                                      |                                                       |
| Table row selected              | bg `brand-tint`                                                         | bg `brand-tint`        |                                      |                                                       |

Disabled text is exempt from contrast rules.

### Button

```tsx
<Button>Save changes</Button>                         // primary, md
<Button variant="secondary" size="sm">Cancel</Button>
<Button variant="destructive-outline">Suspend</Button>
<Button size="icon-md" variant="ghost" aria-label="More actions">
    <EllipsisIcon aria-hidden="true" />
</Button>
<Button loading={isLoading}>
    <SendIcon data-icon="inline-start" aria-hidden="true" />
    Send code
</Button>
```

- Variants: `primary` (default), `secondary`, `ghost`, `destructive`,
  `destructive-outline`, `link`.
- Sizes: `sm` 36px, `md` 40px (default), `lg` 44px; icon only `icon-sm`,
  `icon-md`, `icon-lg`, square at the same heights. Icon only buttons must have
  an `aria-label` (TypeScript enforces it).
- `loading`: the spinner replaces the icon marked `data-icon="inline-start"` (or
  the only icon on an icon button), the label stays, `aria-busy` is set, and
  clicks (including form submits) are ignored. A button with no leading icon
  grows by the spinner's width.
- `ariaDisabled`: disabled look, no action, but stays focusable with
  `aria-disabled="true"`. Use it for state based blocks so `DisabledReason` can
  explain why. Plain `disabled` removes the button from the tab order.
- Never disable a control because of permissions. Hide it (feature 4).

### Toasts

Call `notify` from client code. Do not import the toast manager directly.

```ts
import { notify } from "@/lib/notify";

notify.success("Carer approved", "Ada Obi can now take visits.");
notify.error("Could not save changes", normalisedMessage);
```

- Top right, in a viewport labelled "Notifications" (F6 jumps to it).
- Tinted alert style: tone icon at the 700 step, title, optional body, close
  button.
- At most 3 visible; older ones stack behind and fan out on hover or focus.
- Success and info close after 5 seconds; warning and error stay until closed.
  Timers pause on hover and focus.
- Errors are announced assertively, the rest politely.
- The same tone, title and body while one is visible updates it in place instead
  of adding a copy.
- Error copy comes from feature 3's normalised error message, never a raw server
  body.

## Forms

Every form is Formik plus Yup, built from the kit in `components/form/`. No
`FormikProvider`, and no Base UI `Field` or `Form`: each field takes Formik's
own getters.

### The parts

| Part              | Use                                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Form`            | Renders `<form noValidate>`. Ignores a second submit (click or Enter) while one runs. After a failed submit, and after server field errors land, it moves focus to the first `[aria-invalid="true"]` control in page order (for a radio group, its checked or first option) and politely announces "N fields need attention".                        |
| `SubmitButton`    | `formik`, `loading` (the controller's `isLoading`). Never greyed out for invalid values, so autofill and screen reader users can always press it and hear what is wrong. While the submit runs it shows the spinner, sets `aria-busy` and ignores clicks and Enter, and keeps focus.                                                                 |
| `TextField`       | `prefix` and `suffix` addons (text or an icon) sit inside the input box. `type="password"` adds a Show password / Hide password toggle.                                                                                                                                                                                                              |
| `TextareaField`   | Multi line text. `maxLength` counts characters (an emoji is one) and cuts longer input, paste included. `showCounter` adds "12 / 500" at the right of the hint row.                                                                                                                                                                                  |
| `CheckboxField`   | Label beside the box. Takes `getFieldProps({ name, type: "checkbox" })`; no helpers. `bordered` draws it as a card that toggles as a whole.                                                                                                                                                                                                          |
| `SelectField`     | `options: { value, label, disabled? }[]`. Value is the option's `value` (null or `""` for none). `multiple` holds a `string[]` instead, for filters. Takes `helpers`; touched when the popup closes.                                                                                                                                                 |
| `ComboboxField`   | Searchable. Static: `options`, filtered by label as you type. Async: `loadOptions(query, signal)`, run 300ms after typing stops, once the query has 2 or more characters; older requests are aborted. The selected label stays while options change. In an edit form with an async value, pass `selectedOption` so its label shows. Takes `helpers`. |
| `RadioGroupField` | `options` as in `SelectField`; value is the chosen `value` or null. One tab stop, arrow keys move and select. `orientation="horizontal"` for two or three short options. Takes `helpers`; touched when focus leaves the group.                                                                                                                       |
| `RadioCardField`  | The bordered cards from Session Details: a radio group where each option is a card with `label`, optional `description` and `badge` (pass a `<Badge>`). The whole card selects; the checked card gets the `primary` border and `brand-tint` fill and draws the focus outline. `columns` 1 (default), 2 or 3. Takes `helpers`.                        |
| `SwitchField`     | A setting that applies on save: label and hint on the left, switch on the right, in a bordered row (`bordered={false}` drops the border). The whole row toggles it. Value is a boolean. Takes `helpers`.                                                                                                                                             |
| `OtpField`        | 6 digits by default (`length`). Digits only, one paste fills every slot, `autocomplete="one-time-code"` on the first slot, number pad on phones. The row is a group named by the label; slots 2 onward read "Digit 2 of 6". `onComplete(code)` runs when the last digit lands. Takes `helpers`.                                                      |
| `DateRangeField`  | Value `{ from, to }` as ISO dates (`2026-11-30`), or null. First click sets the start, second sets the end (swapped if earlier), then it commits and closes. `minDate`, `maxDate` as ISO dates. A clear button sits beside it. Takes `helpers`.                                                                                                      |

Pick the control by the choice: two to five options you want visible at once →
`RadioGroupField` (or `RadioCardField` when each option needs a line of
explanation); more, or a list that grows → `SelectField`; a long or server side
list → `ComboboxField`; on or off → `SwitchField` (a setting) or `CheckboxField`
(an agreement or a filter).

### Field rules

- Pass `field={formik.getFieldProps(name)}` and
  `meta={formik.getFieldMeta(name)}`. Fields whose value is not a text event
  (OTP, select, combobox, radio, date range, switch) also take
  `helpers={formik.getFieldHelpers(name)}`.
- Every field shows a visible label, an optional `hint`, and its error below the
  control in normal flow. `required` shows a `*` (hidden from screen readers)
  and sets `aria-required`.
- Ids come from `useId`. The control carries `aria-invalid` and
  `aria-describedby` (hint, then error).
- An error shows once the field is touched. A submit marks every field in
  `initialValues` touched, so **list every field in `initialValues`**.
- Edit forms with no changes keep the grey look but stay focusable and explain
  why:

```tsx
const save = (
    <SubmitButton formik={formik} loading={isLoading}>
        Save changes
    </SubmitButton>
);

{
    formik.dirty ? (
        save
    ) : (
        <DisabledReason reason="No changes yet">{save}</DisabledReason>
    );
}
```

### The controller pattern

The component renders fields. A controller hook owns everything else.

- `features/<area>/hooks/use<Name>Controller.ts` owns `useFormik`, the Yup
  schema and `onSubmit`.
- `onSubmit` calls a React Query mutation from `features/<area>/api/`, shows the
  toast, and maps HTTP 422 field errors with `formik.setErrors` (the `Form` then
  focuses and announces them).
- It returns `{ formik, isLoading }`.

Worked example, the sign in form (feature 5 builds the real one; the API module
comes from feature 3):

```ts
// features/auth/hooks/useSignInController.ts
"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { useSignIn } from "@/features/auth/api/useSignIn";
import { notify } from "@/lib/notify";

const schema = Yup.object({
    email: Yup.string()
        .trim()
        .email("Enter a valid email address")
        .required("Enter your email address"),
    password: Yup.string().required("Enter your password"),
    remember: Yup.boolean(),
});

export type SignInValues = Yup.InferType<typeof schema>;

export function useSignInController(onSuccess: () => void) {
    const signIn = useSignIn();

    const formik = useFormik<SignInValues>({
        initialValues: { email: "", password: "", remember: false },
        validationSchema: schema,
        onSubmit: async values => {
            try {
                await signIn.mutateAsync(values);
                onSuccess();
            } catch (error) {
                // Feature 3 normalises errors: a message, plus a field map on 422.
                const { message, fieldErrors } = toApiError(error);
                if (fieldErrors) formik.setErrors(fieldErrors);
                else notify.error("Could not sign you in", message);
            }
        },
    });

    return { formik, isLoading: signIn.isPending };
}
```

```tsx
// features/auth/components/SignInForm.tsx
"use client";

export function SignInForm() {
    const router = useRouter();
    const { formik, isLoading } = useSignInController(() =>
        router.push("/sign-in/verify"),
    );

    return (
        <Form formik={formik} aria-label="Sign in">
            <TextField
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                required
                field={formik.getFieldProps("email")}
                meta={formik.getFieldMeta("email")}
            />
            <TextField
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                field={formik.getFieldProps("password")}
                meta={formik.getFieldMeta("password")}
            />
            <div className="flex items-center justify-between">
                <CheckboxField
                    label="Remember for 30 days"
                    field={formik.getFieldProps({
                        name: "remember",
                        type: "checkbox",
                    })}
                    meta={formik.getFieldMeta("remember")}
                />
                <Link
                    href="/forgot-password"
                    className="text-primary text-sm font-semibold hover:underline"
                >
                    Forgot password
                </Link>
            </div>
            <SubmitButton
                formik={formik}
                loading={isLoading}
                size="lg"
                className="w-full"
            >
                Sign in
            </SubmitButton>
        </Form>
    );
}
```

(`toApiError` stands for feature 3's error normaliser; its real name lands with
that feature.)

## List screens

Every queue or list screen is built from the same parts in
`components/patterns/data-table/` and `components/patterns/page/`. Import them
from `@/components/patterns/data-table` and `@/components/patterns/page`.

### Composition, top to bottom

1. `PageHeader`: breadcrumb (optional), the page's only `h1`, a supporting line,
   actions on the right.
2. `MetricGroup` of `MetricCard`s when the Figma shows headline figures (three
   across).
3. `SegmentTabs` (All / Active / Inactive) with `FiltersPopover` in its
   `actions` slot.
4. `DataTable` inside the tabs' shared panel, with `Pagination` under the card.

The page background is `muted` (grey 50); cards and the table are white with
`border`, `rounded-xl` and `shadow-sm`.

### URL state: `useTableParams`

Page, sort, tab and filters live in the URL search params (through `nuqs`), so
refresh, a shared link, or Back from a detail page restores the same view.

- Every change replaces the history entry. Back leaves the list instead of
  stepping through pages.
- Changing the tab, the sort or a filter resets the page to 1 in the same URL
  update: one URL change, one fetch.
- A missing or invalid param falls back to its default. Call
  `clampPage(totalPages)` when the response arrives; a page past the last one is
  replaced in the URL.
- Two tables on one page take different `prefix` values (`kyc_page`,
  `wallets_page`).
- `pageSize` is sent to the API with the query, never stored in the URL.
  Default 10.
- Render the screen part that calls `useTableParams` inside `<Suspense>` with
  the skeleton as fallback (Next prerenders the rest of the route).

**Filters use `tableFilter.*` only**, never a raw parser: `oneOf(values)`,
`manyOf(values)`, `id()`, `isoDate()`, `isoDateRange()`. A date range is one
param (`created=2026-11-01_2026-11-30`) and counts once.

**URL privacy rule.** URL params hold only ids, enum values, page, sort, and
dates about records (created, updated, due). Never names, emails, phone numbers,
NIN, BVN, dates of birth or other personal data: URLs end up in browser history,
logs and shared links. A free text search, if a screen ever needs one, stays in
component state.

### Table rules

| Rule             | How                                                                                                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Columns          | One typed list per screen at module scope: `DataTableColumn<Row>[]`. `secondary` adds a muted second line.                                                                                                                                                                            |
| Opening a record | Exactly one column has `rowLink: true`. Its text is a real link whose clickable area covers the row, so Tab, Enter, cmd click and middle click work. Checkboxes and `interactive: true` cells sit above it and never open the row.                                                    |
| Sorting          | Opt in per column with `enableSorting: true`, the only source of truth. Pass `sortableFieldsOf(columns)` to the hook. A header click cycles ascending, descending, then the default. Only the sorted header carries `aria-sort`. Sort goes to the API as `field.asc` or `field.desc`. |
| Selection        | `selectable` adds checkboxes and the bulk bar ("N selected" plus your `bulkActions`). Per page only. It clears when page, sort, tab or filters change, and when the returned rows change.                                                                                             |
| First load       | Skeleton rows, as many as the page size, with `aria-busy` and a hidden "Loading" status.                                                                                                                                                                                              |
| Later fetches    | Use `placeholderData: keepPreviousData`. Previous rows stay with a thin brand bar on top and `aria-busy`.                                                                                                                                                                             |
| After each load  | A polite status says "Showing N results".                                                                                                                                                                                                                                             |
| Empty            | The Figma empty state: icon, title, text, optional action (`empty` prop).                                                                                                                                                                                                             |
| No results       | When filters are on or the tab is not the default: "No results match these filters" with Clear filters (filters and tab back to default).                                                                                                                                             |
| Error            | An inline panel replaces the rows, under the headers, with Retry (the query's `refetch`).                                                                                                                                                                                             |
| Narrow windows   | Below about 1024px the table scrolls sideways inside a focusable region named after the table. Long names wrap.                                                                                                                                                                       |
| Status           | Map the query with `toTableStatus(query)`.                                                                                                                                                                                                                                            |

### Worked example

```tsx
// features/sessions/components/SessionsTable.tsx
"use client";

const columns: DataTableColumn<Session>[] = [
    {
        id: "name",
        header: "User",
        cell: s => s.name,
        secondary: s => s.email,
        rowLink: true,
        enableSorting: true,
        className: "min-w-56",
    },
    { id: "role", header: "Role", cell: s => s.roleLabel },
    {
        id: "lastActivity",
        header: "Last activity",
        cell: s => formatActivityTime(s.lastActivity),
        enableSorting: true,
    },
    {
        id: "status",
        header: "Status",
        cell: s => (
            <Badge tone={s.active ? "success" : "neutral"} dot>
                {s.active ? "Active" : "Inactive"}
            </Badge>
        ),
    },
];

const filters = {
    role: tableFilter.oneOf(ROLE_IDS),
    created: tableFilter.isoDateRange(),
};

export function SessionsTable() {
    const params = useTableParams({
        tabs: ["all", "active", "inactive"] as const,
        sortableFields: sortableFieldsOf(columns),
        defaultSort: { field: "lastActivity", direction: "desc" },
        filters,
    });
    const query = useSessions({
        page: params.page,
        pageSize: 10,
        sort: params.sort,
        tab: params.tab,
        ...params.filters,
    });

    const { clampPage } = params;
    const totalPages = query.data?.totalPages;
    useEffect(() => {
        if (totalPages !== undefined) clampPage(totalPages);
    }, [totalPages, clampPage]);

    return (
        <SegmentTabs
            label="Session status"
            tabs={[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
            ]}
            value={params.tab}
            onValueChange={params.setTab}
            actions={
                <FiltersPopover
                    values={params.filters}
                    defaults={params.defaultFilters}
                    activeCount={params.activeFilterCount}
                    onApply={params.setFilters}
                >
                    {formik => (
                        <>
                            <SelectField
                                label="Role"
                                options={ROLE_OPTIONS}
                                field={formik.getFieldProps("role")}
                                meta={formik.getFieldMeta("role")}
                                helpers={formik.getFieldHelpers("role")}
                            />
                            <DateRangeField
                                label="Created"
                                field={formik.getFieldProps("created")}
                                meta={formik.getFieldMeta("created")}
                                helpers={formik.getFieldHelpers("created")}
                            />
                        </>
                    )}
                </FiltersPopover>
            }
        >
            <DataTable
                {...params.tableProps}
                label="Sessions"
                columns={columns}
                data={query.data?.rows ?? []}
                totalPages={query.data?.totalPages ?? 0}
                getRowId={s => s.id}
                getRowHref={s => `/settings/sessions/${s.id}`}
                getRowLabel={s => s.name}
                status={toTableStatus(query)}
                onRetry={() => void query.refetch()}
                empty={{
                    icon: MonitorSmartphoneIcon,
                    title: "No active sessions",
                    text: "Sessions appear here when admins sign in.",
                }}
            />
        </SegmentTabs>
    );
}
```

The page itself stays a server component and wraps this in `<Suspense>`.
(`useSessions` stands for the feature's React Query hook; feature 3 sets the
list query shape: `page`, `pageSize`, `sort` and filters in, rows plus
`totalPages` out.)

## Badge

```tsx
<Badge tone="success" dot>Active</Badge>
<Badge tone="warning" size="md">Pending review</Badge>
```

- Five tones only: `success`, `warning`, `danger`, `info`, `neutral`, with the
  meanings in Tone meanings below. Each screen keeps its own status to tone map.
- Always a text label (TypeScript requires a string). The dot is decorative.
- Sizes: `sm` 22px (default, tables), `md` 26px (detail headers, radio cards).

## Page parts

| Part                        | Use                                                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`                | `title` (the page's only `h1`), `description`, `breadcrumb`, `actions`.                                                                            |
| `Breadcrumb`                | A `nav` named "Breadcrumb"; the last item is the current page (`aria-current="page"`, not a link). `PageHeader` renders it for you.                |
| `MetricGroup`, `MetricCard` | `label`, `value: number`, `format: "number" \| "money" \| "price"`, `loading`. Cards go inside a `MetricGroup` (a description list). Never K or M. |
| `SectionCard`               | A titled card (`h2`) for one part of a detail or settings page, with optional `description`, `badge` (a status beside the title) and `actions`.    |
| `DetailGrid`                | Label and value pairs in 1, 2 or 3 columns (default 3). An empty value shows "Not provided" in muted text.                                         |

## Hidden versus disabled

Ask why the admin cannot use the control.

| Why                                                                                                                    | What to do                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Their role does not allow it                                                                                           | **Hide it.** Nav items, routes and buttons outside the role are not rendered (feature 4). Read Only Viewer sees no write controls at all. Never grey a control out for permissions. |
| The record's state blocks it right now (already disbursed, role in use, no changes yet) and one short line explains it | `DisabledReason`: the control stays visible and focusable, looks disabled, and says why.                                                                                            |
| The state blocks it and the admin needs a paragraph or a way forward                                                   | Leave the control enabled; pressing it opens a `BlockingDialog` that explains and offers the next step.                                                                             |
| A form is submitting, or a dialog action is running                                                                    | The kit handles it: the button shows `loading`. Do not add `disabled` yourself.                                                                                                     |

Plain `disabled` (out of the tab order, no explanation) is only for controls
inside a running action, and for options in a list that cannot be chosen
(`options[].disabled`). Follow the Figma where it already decides: "Role cannot
be deleted" is a `BlockingDialog`.

## Blocked actions

### DisabledReason

```tsx
<DisabledReason reason="Role is in use">
    <Button variant="destructive-outline">Delete role</Button>
</DisabledReason>
```

- Puts the child into `ariaDisabled` mode: disabled look, no action, still
  focusable. No wrapper element, no extra tab stop.
- The reason is always in the accessibility tree (a visually hidden element
  linked by `aria-describedby`) and shows in a tooltip on hover and keyboard
  focus. The tooltip stays open while hovered; Escape closes it.
- Only for state based blocks ("no changes yet", "already disbursed", "role in
  use"). **Never for permissions**: a control the admin may not use is hidden
  (feature 4).
- One short line → `DisabledReason`. A paragraph or a next step →
  `BlockingDialog` (below).

### Tooltip

`Tooltip`, `TooltipTrigger`, `TooltipContent` in `components/ui/tooltip.tsx`;
`TooltipProvider` is mounted once in `app/layout.tsx` (300ms open delay). Dark
fill (`tooltip`), 12/18 medium text, at most 280px wide, layer `z-50`. Tooltips
add to a visible label; never put the only name of a control in one.

## Dialogs

Import from `@/components/patterns/dialogs`. Each is a controlled dialog: you
own `open` and `onOpenChange`, and you open it from your own button.

| Dialog                | When                                                                        | Built on      | Focus starts on  | Width |
| --------------------- | --------------------------------------------------------------------------- | ------------- | ---------------- | ----- |
| `ConfirmDialog`       | A risky or hard to undo action (delete a role, suspend a user).             | `AlertDialog` | Cancel           | 400px |
| `TypeToConfirmDialog` | The riskiest, irreversible actions (deactivate a tenant, disburse payroll). | `AlertDialog` | The phrase input | 480px |
| `ReasonDialog`        | The action needs a written reason (reject KYC, suspend, override).          | `Dialog`      | The textarea     | 480px |
| `BlockingDialog`      | The action cannot happen, and the reason needs a paragraph or a next step.  | `AlertDialog` | Close            | 400px |
| `QuestionDialog`      | A check in the middle of a save found something to ask about.               | `AlertDialog` | Cancel           | 400px |

They share the Figma modal: the tone icon in a tinted square, title, body, then
two equal width buttons (Cancel left, the action right). `tone` is `danger`
(destructive action button), or `warning`, `info` or `success` (primary action
button; `success` is for approving). The alert dialogs ignore outside clicks;
`ReasonDialog` closes on an outside click only while idle.

### The action contract

```tsx
const [open, setOpen] = React.useState(false);
const deleteRole = useDeleteRole(); // a React Query mutation in features/<area>/api/

<Button variant="destructive-outline" onClick={() => setOpen(true)}>
    Delete role
</Button>
<ConfirmDialog
    open={open}
    onOpenChange={setOpen}
    tone="danger"
    title="Delete role?"
    description="Admins with this role lose its permissions. This cannot be undone."
    confirmLabel="Delete role"
    returnFocusTo={headingRef}
    onConfirm={async () => {
        try {
            await deleteRole.mutateAsync(roleId);
            notify.success("Role deleted");
        } catch (error) {
            // messageOf: feature 3's normalised error message
            notify.error("Could not delete role", messageOf(error));
            throw error; // keeps the dialog open; never swallow
        }
    }}
/>
```

- `onConfirm` returns a promise. **Resolve** and the dialog closes itself.
  **Reject** and it goes back to idle and stays open. Show the error toast, then
  rethrow, so a failure never looks like success.
- While it runs: the action button shows its spinner, Cancel and the close
  button are disabled, and Escape and outside clicks do nothing.
- Focus is trapped inside while open. On close it returns to the button that
  opened the dialog. If that button is gone (the row was deleted), it goes to
  `returnFocusTo`: pass a ref to the table or the page heading (give the heading
  `tabIndex={-1}`).

### Per dialog rules

- `TypeToConfirmDialog`: `phrase` is shown in a code style in the label ("Type
  `Bright Care Ltd` to confirm"). The match trims the ends, collapses inner
  spaces and ignores case. Paste is allowed. Enter submits once it matches. Use
  a phrase the admin can see on the screen (the record's name or id), not a
  secret.
- `ReasonDialog`: `min` and `max` are required (`min` may be 0). Pass the FRD
  limits from feature 2's shared limits module, or until it exists, a named
  constant in the feature. Length counts characters of the trimmed text. Input
  past `max` is cut, paste included. Under `min` the action stays disabled and
  the hint reads "At least N characters"; screen readers hear it once when it
  appears and once when it clears ("Minimum length reached"). `onConfirm`
  receives the trimmed reason.
- `BlockingDialog`: one "Close" button and no destructive button.
  `nextStep: { label, href }` adds a primary link to an internal route that
  fixes the block; it closes the dialog and navigates.

## Auth screens

```tsx
<AuthLayout variant="split">
    {" "}
    {/* Tenant portal */}
    <header className="flex flex-col items-center gap-6 text-center">
        <BrandLogo />
        <h1>Welcome back</h1>
        ...
    </header>
    <SignInForm />
</AuthLayout>
```

- `split` (Tenant portal): photo on the left under `bg-overlay/60` with the
  headline "Take control of your care organisation." and its supporting line in
  `on-overlay`; the form column on the right, 464px wide. The photo hides below
  1024px.
- `card` (Platform portal): the form in a centred 528px card (`rounded-xl`,
  `border`, `shadow-sm`, 32px padding). Use `<BrandLogo size="lg" />` here.
- `plain` (a follow up step on either portal, such as "Check your email"): the
  content centred 96px from the top of a white page, 360px wide, with no photo
  and no card (Figma frames `4052:17044` and `4052:17094`). The step opens with
  a 56px featured icon tile (`rounded-xl`, `border`, `shadow-xs`) and no logo.
- The layout owns `<main>`; the screen inside renders the page's only `<h1>`.
  The photo is decorative (`alt=""`).
- Assets live in `public/brand/`: `careconnect-logo.svg` and `auth-hero.jpg`,
  exported from Figma frame `4052:16943`.
- The Figma tints the hero teal; this kit uses the spec's dark overlay
  (`#0A0D12` at 60%), which is what the contrast check covers.

## Tone meanings

These never change between screens. When a status fits two tones, the more
severe one wins (danger over warning over info).

| Tone      | Means                                         |
| --------- | --------------------------------------------- |
| `success` | active, approved, paid, healthy               |
| `warning` | pending, expiring, at risk, needs attention   |
| `danger`  | rejected, failed, locked, suspended, Red Zone |
| `info`    | in review, scheduled, in progress             |
| `neutral` | inactive, draft, default, archived            |

## Format rules

Use the helpers in [`lib/format.ts`](../lib/format.ts). Never format by hand.

| What                    | Shows as                                                            | Helper               |
| ----------------------- | ------------------------------------------------------------------- | -------------------- |
| Date                    | `30 Nov 2026`                                                       | `formatDate`         |
| Time                    | `14:05` (24 hour)                                                   | `formatTime`         |
| Hour on a chart's axis  | `6AM` (chart axes only)                                             | `formatHour`         |
| Date and time           | `30 Nov 2026, 14:05`                                                | `formatDateTime`     |
| Date and time in UTC    | `30 Nov 2026, 13:05 UTC` (audit log only)                           | `formatDateTimeUtc`  |
| Activity under 24 hours | `Just now`, `2 mins ago`, `3 hrs ago` (then the full date and time) | `formatActivityTime` |
| Number                  | `12,480` (never K or M)                                             | `formatNumber`       |
| Live clock              | `10:32:00` (24 hour)                                                | `formatClock`        |
| Running time            | `32m 00s`, `1h 05m 30s`                                             | `formatElapsed`      |
| Money                   | `₦12,480.00`                                                        | `formatMoney`        |
| Subscription price      | `₦450,000` (kobo only when there are any)                           | `formatPrice`        |
| Dates in URLs and APIs  | `2026-11-30`                                                        | `toIsoDate`          |

All dates are shown in the `Africa/Lagos` time zone with the `en-GB` locale. If
feature 2 (domain types) settles a different locale or currency, it updates
`lib/format.ts` and this table.
