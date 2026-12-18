# Report Branding Specification

**For maintainers of `templates/report.html`.** The audit agent no longer reads
this file: the template implements it, and the agent supplies data only. Change
the template and this spec together, and re-check both themes (light and dark)
and print after any edit.

Choices the template makes that this spec leaves open:

| Decision | Value in the template |
|---|---|
| Health Score badge tier | 75-100 `success` ("Healthy"), 50-74 `warning` ("Needs attention"), 0-49 `danger` ("At risk") |
| Dimension bar tier | 7.5-10 `success`, 5.0-7.4 `warning`, 0-4.9 `danger` |
| Severity badge | Critical `danger`, High `warning`, Medium `accent`, Low `neutral` |
| Finding card accent edge | Same mapping as the severity badge |
| Editable title | Only the project-name span inside `h1.title` is editable, so the " — Frontend Audit Report" suffix cannot be deleted by accident |
| PDF export | `window.print()` with print CSS only. No third-party PDF library, no CDN |
| Auto-save | None. "Download HTML" saves a copy carrying the edited metadata |


Scope: visual presentation only — color, typography, layout, component
styling, and responsive behavior. Does not define report sections, findings,
questions, calculations or editable behavior — those are owned by the agent's
"Report Generation" section and by `scripts/build-report.mjs`.

## Purpose

This section is the single source of visual truth for any report generated.
It defines *how things look* as a set of named, semantic tokens and patterns
— never *what exists*, *what it says*, or *what it does*. Tokens are named by
role (e.g. `color.primary`, `space.md`) rather than by where they happen to
be used today.

## 1. Color Palette

Every color used anywhere in a generated report must come from this table —
nothing is ever hardcoded inline. Each token has a light and a dark value,
since the report supports both `prefers-color-scheme` and an explicit
`data-theme` override.

**Brand & semantic roles**

| Token | Meaning | Light | Dark |
|---|---|---|---|
| `color.primary` | Brand identity / primary emphasis only — never a status tier | `#B3212E` | `#E2685F` |
| `color.brand-fixed` | The header/footer letterhead band fill and the `::selection`-adjacent editable-field overlay basis — deliberately **not** theme-swapped (same value in both columns), because this band is fixed brand chrome, not adaptive page content. Equal to `color.primary`'s light value by definition. | `#B3212E` | `#B3212E` |
| `color.secondary` | Structural chrome (non-brand, non-semantic containers) | `#171B26` | `#2B3245` |
| `color.accent` | Secondary/informational emphasis, distinct from brand and from any status tier | `#3B6FD6` | `#7FA8F0` |
| `color.success` | Positive / passing status tier | `#2E7D46` | `#6FBF8B` |
| `color.warning` | Elevated / attention-needed status tier | `#B8642A` | `#E0975A` |
| `color.danger` | Negative / failing status tier | `#A32F2F` | `#E2685F` |
| `color.neutral` | Inactive / not-applicable status tier | `#7C8894` | `#8A939C` |

**Surfaces & structure**

| Token | Meaning | Light | Dark |
|---|---|---|---|
| `color.background.page` | The canvas behind all containers | `#F3F4F6` | `#14171C` |
| `color.background.surface` | Any card, table, or container placed on the page | `#FFFFFF` | `#1B1F26` |
| `color.background.emphasis` | Background for the single most prominent callout on a page | `#FBE7E7` | `#3A211F` |
| `color.border.default` | Structural hairlines (card edges, row separators) | `#E4E6EA` | `#2A2E36` |
| `color.border.emphasis` | Border for the single most prominent callout, or an accent edge on a status-tiered container | `#C9313D` | `#E2685F` |

**Text**

| Token | Meaning | Light | Dark |
|---|---|---|---|
| `color.text.primary` | Default body/heading text | `#171B26` | `#E9EAEC` |
| `color.text.secondary` | De-emphasized supporting text | `#4B5560` | `#A7AEB6` |
| `color.text.muted` | Least prominent text (captions, meta lines) | `#7C8894` | `#7A828C` |
| `color.text.on-fill` | Text placed on any saturated fill (`primary`, `secondary`, `danger`, etc.) | `#F5F7F9` | `#F5F7F9` |

**Soft tints** (for badges, alert backgrounds, and tinted callouts) — each
semantic role above has a paired low-saturation tint, used as a background
wherever the strong color would be used as text/border instead:

| Token | Light | Dark |
|---|---|---|
| `color.primary-soft` | `#F3E1DF` | `#3A211F` |
| `color.accent-soft` | `#DCE7F8` | `#1E2A3D` |
| `color.success-soft` | `#E0EEE3` | `#1C3325` |
| `color.warning-soft` | `#F3E6D6` | `#3A2C1B` |
| `color.danger-soft` | `#F3E1DF` | `#3A211F` |
| `color.neutral-soft` | `#E7E9EB` | `#232823` |

What belongs here: named roles and their light/dark values only. What does
not belong here: any statement of which role a specific piece of content uses
(e.g. which status tier a particular finding receives) — that mapping is made
by whatever consumes this spec, not by this spec.

## 2. Typography

| Token | Role | Stack |
|---|---|---|
| `font.display` | Large numerals, hero metrics | A grotesk sans, distinguished from body by weight/size rather than by family — e.g. `"Inter", "Helvetica Neue", Arial, sans-serif` |
| `font.heading` | Section and sub-section headings | Same family as `font.display`, heavier weight |
| `font.body` | Prose, table cells, descriptions | A humanist/grotesk sans optimized for reading at small sizes — e.g. `"Inter", "Segoe UI", Roboto, sans-serif` |
| `font.label` | Uppercase micro-labels, column headers, eyebrows | Same as `font.body`, with letter-spacing applied |
| `font.mono` | Code, file paths, identifiers, tabular figures | `"SF Mono", Menlo, Consolas, "Liberation Mono", monospace` |

**Type scale**

| Token | Approx. size | Typical weight |
|---|---|---|
| `text.hero` | Largest on the page | 600 |
| `text.3xl` | Page/report title | 600 |
| `text.2xl` | Top-level section heading | 600 |
| `text.xl` | Sub-section heading | 600 |
| `text.lg` | Card/item title | 700 |
| `text.base` | Body text | 400 |
| `text.sm` | Table cells, secondary text | 400 |
| `text.xs` | Captions, meta lines | 400 |
| `text.label` | Uppercase micro-labels | 600-700, with `letterSpacing.label` applied |

| Token | Value |
|---|---|
| `letterSpacing.label` | Wide (uppercase labels only; never applied to body or heading text) |
| `lineHeight.body` | Loose (comfortable for dense reading) |
| `lineHeight.heading` | Tight |

## 3. Layout & Spacing

**Spacing scale**

| Token | Value |
|---|---|
| `space.xs` | 0.25rem |
| `space.sm` | 0.5rem |
| `space.md` | 0.75rem |
| `space.lg` | 1rem |
| `space.xl` | 1.5rem |
| `space.2xl` | 2.25rem |
| `space.3xl` | 3.25rem |
| `space.4xl` | 4.5rem |

**Structural patterns** — a full-bleed, brand-red band opens and closes the
document (header and footer), matching in color and typographic weight,
distinguished from each other by alignment (header content left/right-
distributed; footer content centered) — a "bookend," not a repeated block.
This band is letterhead, not page content: fill it with `color.brand-fixed`
(§1), never with `color.primary` — `color.primary` is theme-swapped to a
softer dark-mode value, and binding the band to it washes the letterhead out
to a low-contrast coral under `prefers-color-scheme: dark`. Implement
`color.brand-fixed` as its own CSS custom property (e.g.
`--color-brand-fixed: #B3212E;`) declared once, outside any
`prefers-color-scheme`/`data-theme` block, rather than as a bare hex literal
inline. All text inside the band uses `color.text.on-fill`, which is
identical in both themes, so contrast holds regardless of viewer theme
without the band itself needing to change.

### Header & footer: reference markup, not just rules

Prose rules for this band have proven insufficient in practice — a
from-scratch generation pass, working only from a verbal description,
produced a header with the logo's wordmark duplicated as a second text line,
the title moved to the right instead of stacked under the logo, and metadata
rendered as plain "LABEL: value" text pairs instead of chip badges — all
individually "reasonable" readings of a prose spec, but a visibly different
report from one run to the next. To keep every generated report structurally
identical (not merely on-palette), reuse this markup and class structure
verbatim, changing only the bracketed content:

```html
<header class="band">
  <div class="wrap">
    <div class="header-row">
      <div class="header-left">
        <div class="brand"><img src="[the §7 logo data URI]" alt="Simform"></div>
        <h1 class="title" contenteditable="true">[Project Name] — Frontend Audit Report</h1>
        <div class="subtitle">[Technology Stack summary]</div>
      </div>
      <div class="chip-row">
        <div class="meta-chip"><div class="chip-label">Audit Date</div><div class="chip-value" contenteditable="true">[date]</div></div>
        <div class="meta-chip"><div class="chip-label">Client</div><div class="chip-value" contenteditable="true">[client]</div></div>
        <div class="meta-chip"><div class="chip-label">Department</div><div class="chip-value" contenteditable="true">[department]</div></div>
        <div class="meta-chip"><div class="chip-label">Auditor</div><div class="chip-value" contenteditable="true">Simform Solutions</div></div>
      </div>
    </div>
  </div>
</header>
```

`.subtitle` (Technology Stack summary) deliberately carries no
`contenteditable` attribute — it is read-only, unlike the title and the four
metadata chips beside it. No chip for Audit Level (or any other scope/
methodology indicator) is ever added to this row — see Report Generation's
"The Report Is About the Project, Never About the Audit Process."

```css
header.band, footer.band{background:var(--color-brand-fixed);color:var(--text-on-fill);}
header.band{padding:var(--space-xl) 0;}
header.band .header-row{display:flex;justify-content:space-between;align-items:flex-start;gap:var(--space-xl);flex-wrap:wrap;}
.header-left{display:flex;flex-direction:column;gap:var(--space-md);min-width:260px;}
.brand{display:flex;align-items:center;gap:var(--space-md);}
.brand img{display:block;height:38px;width:auto;}
header.band .chip-row{display:flex;gap:var(--space-sm);flex-wrap:wrap;align-content:flex-start;}
.meta-chip{background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.25);border-radius:var(--radius-md);padding:7px 16px;min-width:108px;}
.chip-label{font-size:.63rem;text-transform:uppercase;letter-spacing:.08em;font-weight:700;color:rgba(245,247,249,0.75);margin-bottom:3px;}
.chip-value{font-size:.88rem;font-weight:700;color:var(--text-on-fill);outline:none;}
h1.title{font-size:1.7rem;color:var(--text-on-fill);}
.subtitle{color:rgba(245,247,249,0.82);font-size:.92rem;margin-top:2px;}
footer.band{padding:var(--space-2xl) 0;text-align:center;margin-top:var(--space-4xl);}
footer.band .brand{justify-content:center;opacity:.92;}
footer.band .brand img{height:24px;}
.footer-line{font-size:.85rem;color:rgba(245,247,249,0.85);margin-top:var(--space-md);}
.disclaimer{font-size:.72rem;color:rgba(245,247,249,0.6);margin-top:var(--space-sm);max-width:640px;margin-left:auto;margin-right:auto;}
```

```html
<footer class="band">
  <div class="wrap">
    <div class="brand"><img src="[the §7 logo data URI]" alt="Simform"></div>
    <div class="footer-line">Generated by [Auditor chip value] · Generated on [date]</div>
    <div class="disclaimer" contenteditable="true">[confidentiality/scope disclaimer text]</div>
  </div>
</footer>
```

`.footer-line` carries no `contenteditable` attribute — both segments are
derived (from the header's `Auditor` chip and the auto-stamped generation
date), so editing the attribution happens once, in the header chip, rather
than in two places that could drift out of sync. `.disclaimer` (the
Confidentiality Notice) is the one editable field in the footer.

Rules this markup encodes, stated explicitly because each was gotten wrong
once when left implicit:
- **Never add a text wordmark next to the logo image** ("Simform Solutions",
  a tagline, or any restatement of what the logo already spells out) — the
  logo asset in §7 already contains the "SIMFORM" wordmark; a second text
  lockup beside it is visual duplication, not reinforcement. If a tagline is
  wanted, it is the report's `<div class="subtitle">` (the technology-stack
  line), not a second line under the brand mark.
- **Title and subtitle stack directly under the logo, in the left column**
  (`.header-left`) — never moved to the right or paired one-to-one with the
  metadata.
- **Metadata renders as `.meta-chip` pill badges** (translucent white fill,
  uppercase label, bold value) in a `.chip-row` on the right — never as plain
  inline "LABEL: value" text pairs, which is both visually inconsistent with
  §6's badge component and reproduces the low-contrast-label problem §11
  already documents a fix for.
- Any additional header content specific to one audit's scope (e.g. a
  "Security-Focused Audit" scope tag) is an *additional* chip in the same
  `.chip-row`, or a badge placed with the rest of the report's badges in the
  body — not a new, one-off pill style invented for that report.
- **Section-header pattern:** every top-level section begins with three
  stacked elements in fixed order — a small uppercase eyebrow label in
  `color.primary`, a heading in `text.2xl`, and a thin horizontal rule in
  `color.primary` beneath both. This triad is the only heading pattern used;
  no section heading appears without its eyebrow and rule.
- **Container rhythm:** the page canvas (`color.background.page`) is itself
  the spacing device between stacked surfaces (`color.background.surface`) —
  surfaces never touch, and the gap between them is consistently `space.2xl`
  or greater.
- **Column usage:** single-column stacking is the default. A two-column grid
  is only used where exactly two parallel, comparably-weighted blocks exist
  side by side; it is never used to force unrelated content into proximity.
- **Max-width:** content is constrained to a centered column at wide
  viewports rather than running edge-to-edge; the page canvas remains visible
  on either side.

## 4. Tables

| Property | Rule |
|---|---|
| Header row fill | `color.secondary` |
| Header row text | `color.text.on-fill`, uppercase, `font.label`, `letterSpacing.label` |
| Row separators | A single hairline in `color.border.default` between rows; no vertical rules |
| Row background | Uniform `color.background.surface` — no alternating/zebra striping |
| Row padding | `space.md` vertical, `space.lg` horizontal, minimum |
| Text alignment | Prose/identifier columns left-aligned; short categorical or numeric columns right-aligned or badge-centered |
| Overflow | Any table wider than its container scrolls horizontally within its own boundary; the page itself never scrolls sideways |
| Monospace cells | Cells containing paths, identifiers, or code use `font.mono`, optionally tinted with a semantic color role when the content itself signals a status |

## 5. Cards & Containers

| Property | Rule |
|---|---|
| Radius | `radius.md` for all cards and callouts; `radius.full` reserved for badges only |
| `radius.sm` | Small controls, inline elements |
| `radius.md` | Cards, tables, alert containers |
| `radius.full` | Badges/pills only |
| Elevation | A single, low-opacity soft shadow on every surface placed on the page canvas — consistent across card types, never varied for emphasis (emphasis is carried by color/border, not by shadow weight) |
| Padding | `space.lg` minimum on any card; `space.xl` on cards containing multiple sub-elements (heading + body + list) |
| Status-tier accent | A container may carry a single accent edge (top or left) filled with a semantic color role from §1, signaling that container's status tier without needing a text label to do so |

## 6. Badges & Status Indicators

| Property | Rule |
|---|---|
| Shape | `radius.full` (fully rounded pill) |
| Sizing | Compact — small enough to sit inline with a heading without disrupting its line height |
| Text | `font.label`, uppercase, bold, no letter-wrap |
| Fill | One semantic role's strong color (§1) for text, or its soft tint as background with the strong color as text — never an arbitrary color outside the token set |

Badges are a single reusable component regardless of what they're labeling —
a status tier, a category, or an assignment all use the same shape, sizing,
and text treatment, distinguished only by which semantic color role fills
them.

## 7. Logo & Brand Identity Placement

### Asset

The mark is the Simform ribbon-"S" logo, supplied as a pre-cut,
transparent-background PNG so it drops onto any `color.primary`-filled band
without a visible edge. Embed it as an inline data URI (no external request,
no CDN dependency) — do not substitute a text initial, a generic monogram, or
a redrawn/approximated icon when this asset is available:

```
data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFUAAAAeCAYAAABdalL1AAAEHUlEQVR42u2Ya0iUQRSGV81LKlmBUVEbaBdLosiiIisI0tCiC2oU/VAooSKlkoIoMlIkSqMoi5CwiKQfFkSJEUTlD4k1u2CaWXYv2NKy7GLeeqfehcP0re6KYD/mwIPOnJn5vnln5sz51qe7u9tmrH/N10hgRDWiGlE9szkg18jWP6IOB8dABYgysvVsgzwQfTk4CsYYuTwznx5SKiXiCZCg7eg2cBDkge+9jB8CpoKfoBb8Ejt/JGgBb1k3kYv8GHRpC6t8X8A71k0A/tqzfoDnohwEJrFdA58lx5QnTonQBJyizg7GghfiHV02HoSDO9q7cjSIasE88K37X7sNGvn/W5AEfNyMsRg0ib41wE5fHOvOi/ZXWbdaG2ch6y+JuhKLd3PQp94nDTQLn5pLDggSY7zS+reDQuBLfyzrK7U5BnAuqv04q7m7E3Wl9sD3IJWDV2q+MhBlMcZrTiYdHGLbM/TFWIhaJsR3TcyXC6msWrTNZ10B30uRSN86+r6AIyAXNLCuWIxxHXSATWA9uMc2SfQvEXOMF/2WivrYvoqqVmSu8B212CU/+fLBot0P8A5MAn4cY0oPotaK8ZJZt0BbWD9N1ATtvf3BSwo6TdSHUlg1lwmaqGEsb+CY2SxvFs+uFGM5RH2qlX6+Hl5mt0A+CAAZIAk0ijaBYBeIEXUHwCjGyGowC9S7eYYfiABPGBf3qHgPdoAP4C7j8GCt3xFQBRwgFIxmLKwED0S7VnCcc4nVxkgBaWALyw5xpyi7yFQyHiSCmeAKfRHepFRqcm9EWQX7bRRoESgFM0ChZaD+a9kU8iQFUQKcc9N2JJ9Rzzw4GuwEceAwFyWA7aQpwV8TGy9E1yWl21D+7dQW8xQ4zcunAJSLy9DGhXVyPvt4We6mL9JyNm6Ov41HWcXCVu2ol9Jv5/HtFL759AWCLLBWlNXF9omXhX78Z7NcyIugkUfVCULALvpX9HL8VQyuYt9kUR8JWhiSwrXjn872Nxk+XH0eMYyoukwxx0xq085479XxV+lSFrd7udiRAdxFj8Aasdu7mG650i51pIp57NQOGAGeiTbSXCv+lGnXftDOft9EqhTZS6hS77AVdIAShoEb4CHDQw53t7QLTBEXMsS5wpmdbdVYRaAO1DDNbGMKFuHtTtVZJtIo3Zy8dWX7yVzJr8wCKkA0fdOZ8hSxnMHyKtE/RKQysfTnsZzLcpybd53OndjKZ98HKVoblaJ9BEN4kq4xBVSX9DBebKU96HEZ1GmX8x98vPw9NYgXwESW1SqeBdvBZzd9grmbWwfg4yZUXFT/zWeqbuoiaOb/6vhv5O8Btl7CyEDZQCxkn376UyLtZfpUYTPm1be/OwvTvqON9YOoxswv/0ZUI6oxI6oR1YhqzIhqRDWiGlP2G+NyMlBtEbPfAAAAAElFTkSuQmCC
```

Native size 85×30px (white mark, transparent background). Render at
`height:38px` (auto width) in the header and `height:24px` in the footer —
never upscale beyond ~2x native size, since it will visibly soften.

| Property | Rule |
|---|---|
| Placement | Once in the header (leading edge), once in the footer (centered) — never repeated within the body |
| Clear space | A fixed minimum margin around the mark equal to at least `space.lg`, never crowded by adjacent text or controls |
| Footer tone | Smaller and lighter-weight than the header treatment — reduce to `height:24px` and `opacity:.92` rather than swapping to a different asset |
| Confidentiality/disclaimer line | Styled as the smallest, least prominent text in the footer — `text.xs`, muted weight |

## 8. Iconography

| Property | Rule |
|---|---|
| Style | Line/stroke-based, not filled |
| Weight | Light to regular stroke weight, never bold/heavy |
| Color | Monochrome, inheriting the surrounding text color rather than an independent icon-specific color |
| Usage policy | Functional only — an icon appears where it aids instant recognition of a stable, recurring field type (e.g. a date-like field, an identifier-like field); icons are never used decoratively or to fill visual space |

## 9. Visual Hierarchy Principles

These are qualitative rules, not tokens — they should hold even if the
specific content they apply to changes.

- A page has exactly one hero element — its single most important metric or
  statement — rendered at the largest size and strongest color available.
  Every other metric on the same page is visually equal to its peers,
  distinguished only by semantic color, never by size.
- `color.background.emphasis` and `color.border.emphasis` are reserved for
  exactly one callout per page. Reusing them for multiple simultaneous
  callouts dilutes the one that matters most.
- `color.primary` carries brand identity and primary emphasis only — it never
  signals a status tier. Status tiers are carried exclusively by the semantic
  roles defined for that purpose in §1 (`color.danger`, `color.warning`,
  `color.success`, `color.neutral`), independent of brand color.
  `color.secondary` carries all structural chrome (table headers, dividers).
  Brand color, status color, and structural color are three independent
  systems — none borrows another's meaning, and none is ever swapped for
  another.
- Density and white space are balanced by padding and inter-container spacing
  (§3), not by shrinking type or tightening line-height — a dense report
  should still read as calm.

## 10. Responsive Behavior

| Token | Value | Behavior below this width |
|---|---|---|
| `breakpoint.sm` | ~560px | Multi-column groupings (KPI strips, metadata grids) collapse to a single column |
| `breakpoint.md` | ~768px | Two-column layouts collapse to one; wide tables gain independent horizontal scroll containers |
| `breakpoint.lg` | ~900px | Grid groupings of 4+ items reduce to 2-across |

- The page itself never scrolls horizontally at any width — only individual
  wide elements (tables, code blocks) scroll within their own bounds.
- Spacing tokens scale down by one step at `breakpoint.sm` and below, rather
  than being replaced by unrelated values.

## 11. Accessibility Constraints (visual only)

- Every text/background pairing defined in §1 must meet WCAG AA contrast
  (4.5:1 for body-sized text, 3:1 for text at `text.xl` and above). This
  constraint is binding on any future edit to §1's values — a palette change
  that fails this check is not a valid edit.
- `::selection` (and `::-moz-selection`) must be explicitly set, globally, to
  a fixed high-contrast pairing — `#FFE07A` background with `#171B26` text —
  rather than left to the browser default. The report's only editable fields
  (the header's Project Name/Client/Department/Audit Date/Auditor chips, and
  the footer's Confidentiality Notice) sit directly on the `color.primary`
  -filled header/footer band; the unstyled default text-selection color
  (translucent blue-on-white) fails contrast against white-on-red chrome and
  is illegible when a user selects text to edit it. This pairing is fixed
  rather than theme-swapped, the same way §7's logo and the framing band's
  fill are fixed.
- A generic `[contenteditable]:hover`/`:focus` rule using `color.accent-soft`
  as its background is **not** safe here: every editable field lives inside
  `header.band`/`footer.band`, where `accent-soft` is still pale blue and the
  band's text is `color.text.on-fill` (white) — pale-blue-on-white-text is a
  second, independent contrast failure from the `::selection` one above, and
  it reproduces specifically in light mode (in dark mode `accent-soft`
  happens to be dark navy, which still passes against white text, so this
  failure mode is invisible in a dark-mode-only check — verify any such rule
  in **both** explicit themes, not just one). The hover/focus rule for
  `header.band`/`footer.band` `[contenteditable]` must instead use a fixed
  light overlay (e.g. `rgba(255,255,255,0.22)` background,
  `rgba(255,255,255,0.6)` outline) that keeps `text.on-fill` white text
  legible. Since no editable field exists outside the header/footer band, a
  single band-scoped rule is sufficient — there is no competing
  `color.background.surface`-card variant to reconcile it against.
