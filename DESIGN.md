# CareerPilot AI — Design System (`DESIGN.md`)

**Source of Truth:** `/dashboard` ([ProgressDashboardPage.tsx](file:///d:/Aliababa%20AI%20Hackathon/CareerPilot%20AI/frontend/src/pages/ProgressDashboardPage.tsx), [tailwind.config.js](file:///d:/Aliababa%20AI%20Hackathon/CareerPilot%20AI/frontend/tailwind.config.js), [index.css](file:///d:/Aliababa%20AI%20Hackathon/CareerPilot%20AI/frontend/src/index.css), and `frontend/src/components/ui/*`).  
All public pages (including `/`) must share this exact visual language—light surfaces, dark slate ink, violet primary actions, and semantic status restraint.

---

## 1. Color & Surface Tokens

### Surfaces (Light Mode Only)
| Token | Hex | Tailwind Class | Usage |
|---|---|---|---|
| `--surface-base` | `#f8fafc` | `bg-slate-50` | Page canvas background |
| `--surface-card` | `#ffffff` | `bg-white` | Primary cards, header, modals, inputs |
| `--surface-subtle` | `#f1f5f9` | `bg-slate-100` | Nested wells, progress tracks, muted badges |
| `--surface-muted` | `#e2e8f0` | `bg-slate-200` | Dividers, disabled states |

### Ink / Text Hierarchy
| Token | Hex | Tailwind Class | Usage |
|---|---|---|---|
| `--content-primary` | `#0f172a` | `text-slate-900` | Headings, primary values, primary dark buttons |
| `--content-secondary` | `#334155` | `text-slate-700` | Body copy, secondary button labels |
| `--content-tertiary` | `#475569` | `text-slate-600` | Supporting descriptions, captions |
| `--content-muted` | `#64748b` | `text-slate-500` | Subtle metadata, placeholders |

### Borders
| Token | Hex | Tailwind Class | Usage |
|---|---|---|---|
| `--border-subtle` | `#f1f5f9` | `border-slate-100` | Inner card dividers, footer strips |
| `--border-default` | `#e2e8f0` | `border-slate-200` | Default card & header borders (`border-slate-200/90`) |
| `--border-strong` | `#cbd5e1` | `border-slate-300` | Secondary button & input borders |

### Brand Primary (Violet)
| Token | Hex | Tailwind Class | Usage |
|---|---|---|---|
| `--color-brand-primary` | `#7c3aed` | `bg-brand-600` / `text-brand-600` | Primary brand CTAs, active focus rings |
| `--color-brand-hover` | `#6d28d9` | `hover:bg-brand-700` | Primary CTA hover |
| `--color-brand-active` | `#5b21b6` | `active:bg-brand-800` | Primary CTA pressed |
| `--color-brand-subtle` | `#f5f3ff` | `bg-brand-50` | Subtle brand surface tint & brand badges |
| `--color-brand-border` | `#ddd6fe` | `border-brand-200` | Brand card/badge borders (`hover:border-brand-300`) |

### Readiness Gauge & Semantic Progress Signal
- **Orange / Amber (`#d97706` / `amber-600`, `amber-50` bg, `amber-200` border, `amber-950` text):** **Reserved ONLY for the readiness gauge / progress signal** (mid-tier readiness/provisional indicator in `ProgressRing` and `ProgressBar`). Never use orange/amber as a general brand accent, CTA, or decorative color.
- **Emerald (`#059669`):** High-tier readiness / verified completion (`emerald-50` bg, `emerald-200` border, `emerald-900` text).
- **Rose (`#e11d48`):** Low-tier readiness / error / high-priority alert (`rose-50` bg, `rose-200` border, `rose-950` text).

---

## 2. Typography System

1. **Display Face:** `"Space Grotesk"` (weights `600`, `700`) — used for hero headlines and major section headings with tight tracking (`tracking-[-0.025em]` to `tracking-[-0.03em]`).
2. **Body Face:** `"InterVariable"` / `"Inter"` (weights `400`, `500`, `600`, `700`) — used for all UI labels, navigation, body paragraphs, and card titles.
3. **Mono Face:** `"JetBrains Mono"` with `tabular-nums` — **used ONLY for numbers** (scores, percentages, counts, weights, dates). Never use monospace for eyebrow labels, taglines, status pills, or prose.

### Type Scale
| Role | Spec |
|---|---|
| Hero Display | `text-4xl sm:text-5xl lg:text-[56px]`, `font-bold`, `leading-[1.08]`, `tracking-[-0.03em]`, `text-slate-900` |
| Section H2 | `text-2xl sm:text-3xl`, `font-bold`, `leading-[1.15]`, `tracking-[-0.02em]`, `text-slate-900` |
| Card Title | `text-sm sm:text-base`, `font-bold`, `tracking-tight`, `text-slate-900` |
| Body | `text-sm sm:text-base`, `leading-relaxed`, `text-slate-600` / `text-slate-700` |
| Small / Meta | `text-xs`, `leading-normal`, `text-slate-600` |

---

## 3. Radii, Shadows, Spacing & Grid Scale

### Radii
- `sm`: `4px` (`0.25rem`) — small badges
- `md`: `8px` (`0.5rem`) — buttons (`rounded-lg`), inputs, inner rows
- `lg`: `12px` (`0.75rem`) — standard cards (`rounded-xl`)
- `2xl`: `20px` (`1.25rem`) — large showcase frames

### Shadows
- `shadow-xs`: `0 1px 2px 0 rgba(0, 0, 0, 0.05)` (buttons, header)
- `shadow-card` / `shadow-elevation-1`: `0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)`
- `shadow-card-hover`: `0 4px 14px -2px rgba(15, 23, 42, 0.09), 0 2px 6px -1px rgba(15, 23, 42, 0.04)`
- `shadow-elevation-2`: `0 4px 14px -2px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04)`

### Spacing & Grid
- **Max Container Width:** `max-w-7xl` (`1280px`) centered with `px-4 sm:px-6 lg:px-8`
- **Grid:** 12-column responsive grid (`grid-cols-1 lg:grid-cols-12`, `gap-4` or `gap-6`)
- **Card Padding:** `p-5` (`20px`) standard, `p-6` (`24px`) for primary showcase panels
- **Section Rhythm:** `py-16 sm:py-24` with clean `border-b border-slate-200` dividers
- **Focus Ring:** `focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white`

---

## 4. BAN LIST (Strictly Prohibited)

1. **No dot-grid or gradient-glow backgrounds** (no `DotGrid` canvas, no radial vignette overlays, no cursor-tracking `SpotlightCard` glows).
2. **No eyebrow pills** (no pill/badge tags or monospace kicker lines above headlines).
3. **No three-equal-cards rows** (never place 3 identical metric/feature cards in an equal `grid-cols-3` row).
4. **No numbered `01–07` card grids** (no sequential numbered step boxes).
5. **No checkmark chip rows** (no horizontal strip of checkmark capability items below CTAs).
6. **No invented metrics** (no fabricated scores, percentages, deltas, or latency numbers like `78/100`, `84%`, `+16 pts`, `4.2/5.0`, `180ms -> 24ms`).
7. **No `"demo"` disclaimers** (no `"Demonstration Data"`, `"DEMO"`, or `"(DEMO)"` labels).
8. **No emoji icons** (use `lucide-react` icons only).
9. **No purple-to-blue gradients** (no multi-hue `violet -> blue` gradients anywhere).
