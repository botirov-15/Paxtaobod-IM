---
name: "Paxtaobod Ixtisoslashgan Maktabi"
description: "Warm academic cream-and-forest-green design system with frosted glass accents for the Paxtaobod Specialized School Student Telegram Mini App and Admin Dashboard."
---

## Overview

The **Paxtaobod Ixtisoslashgan Maktabi** design system unifies a mobile-first Student Telegram Mini App and a desktop-first Administrator Dashboard under one refined academic identity. Inspired by classic scholarly parchment, botanical forest green, and tactile frosted glass, it feels warm, welcoming, and intellectually serious without ever appearing childish or cluttered.

- **Student Mini App:** Light, calm, touch-friendly, with subtle glassmorphic navigation, generous rounded cards, and motivating gold/sage progress cues.
- **Admin Dashboard:** Crisp, data-dense, structured around a fixed collapsible left sidebar, clean tables, and clear status indicators sharing the exact same palette and typographic voice.

## Colors

Green is the dominant brand anchor, paired with warm cream backgrounds, soft sage secondary sections, and wheat-colored hairline borders. Accent hues (warm gold for stars and achievements, soft blue for information, muted red for warnings/errors, and soft orange for active highlights) are used purposefully and sparingly.

- **Cream (`#F6F3E9`):** Primary application background and reading canvas.
- **Forest Green (`#174B36`):** Primary brand color for primary buttons, active states, hero overlays, and key headers.
- **Soft Sage (`#E7EBDD`):** Secondary surface tint for grouped sections, subtle cards, and sidebar active states.
- **Wheat (`#D8C69B`):** Delicate 1px card and container borders.
- **Deep Green (`#263B30`):** Primary body and heading text on light surfaces.
- **Muted Sage Gray (`#858B7D`):** Muted metadata, captions, and inactive icons (paired with `#404943` `on-surface-variant` where WCAG AA 4.5:1 body contrast is required).

```yaml
colors:
  cream: "#F6F3E9"
  forest-green: "#174B36"
  soft-sage: "#E7EBDD"
  wheat: "#D8C69B"
  deep-green: "#263B30"
  muted-sage-gray: "#858B7D"
  primary: "#174B36"
  on-primary: "#FFFFFF"
  primary-container: "#C6FDDF"
  on-primary-container: "#002114"
  secondary: "#5B6055"
  on-secondary: "#FFFFFF"
  secondary-container: "#E7EBDD"
  on-secondary-container: "#263B30"
  tertiary: "#6B5D3A"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#F4E1B4"
  on-tertiary-container: "#241A01"
  background: "#F6F3E9"
  on-background: "#263B30"
  surface: "#F6F3E9"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F7F4EA"
  surface-container: "#E7EBDD"
  surface-container-high: "#E0E4D6"
  surface-container-highest: "#D8DCD0"
  on-surface: "#263B30"
  on-surface-variant: "#404943"
  outline: "#D8C69B"
  outline-variant: "#C0C9C2"
  gold: "#7B5900"
  on-gold: "#FFFFFF"
  gold-container: "#FFDEA4"
  on-gold-container: "#261900"
  gold-accent: "#C89B3C"
  info: "#00668A"
  on-info: "#FFFFFF"
  info-container: "#C4E7FF"
  on-info-container: "#001E2C"
  orange: "#954907"
  on-orange: "#FFFFFF"
  orange-container: "#FFDBC7"
  on-orange-container: "#311300"
  error: "#A43B2C"
  on-error: "#FFFFFF"
  error-container: "#FFDAD4"
  on-error-container: "#842417"
  success: "#1C503A"
  on-success: "#FFFFFF"
  success-container: "#C6FDDF"
  on-success-container: "#002114"
```

## Typography

**Manrope** drives all headings, page titles, numeric KPIs, and prominent UI labels with geometric clarity. **Inter** handles body copy, descriptions, table cells, and metadata. Both typefaces provide full Uzbek Latin character and apostrophe (`o‘`, `g‘`, `‘`) support. Tabular numerals (`tabular-nums`) are applied to all rankings, star counts, timers, and dashboard metrics.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

- **Student Mini App (Mobile-first):** Fluid single-column layout (`390px` base, adapting smoothly to tablet and desktop) with `16px` horizontal page padding, safe-area bottom clearance (`96px`) for the floating frosted-glass bottom navigation bar, and `16px` vertical section rhythm.
- **Admin Dashboard (Desktop-first):** Collapsible `260px` fixed left sidebar paired with a top header (`64px`) and a responsive 12-column fluid content grid (`24px` gutters and `24px` page margins).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on warm tonal layering (`cream` → `surface-container-lowest` white → `soft-sage` containers), thin `1px` wheat (`#D8C69B`) borders, and ultra-soft green-tinted ambient shadows (`0 8px 24px rgba(23, 75, 54, 0.06)`).

- **Tasteful Glassmorphism:** Applied exclusively to floating bottom navigation, modal dialogs, pop-up menus, hero overlays, and floating notifications using translucent white (`bg-surface-container-lowest/80 backdrop-blur-md`) with a crisp `1px` translucent border. Never apply glass blur over long-form reading text, PDF viewers, or test questions.

## Shapes

A soft, approachable rounded geometry unifies every control and container. Inner nested elements step down in radius relative to their parent container's padding.

```yaml
rounded:
  sm: 12px
  DEFAULT: 14px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are lightweight, calm, and purposeful—never bouncy or distracting. Interactive presses settle within `120ms`, while modals and carousels glide smoothly over `240ms` using `transform` and `opacity` only.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language:** Exclusively Uzbek Latin (`O‘zbekcha lotin`) with proper apostrophes (`o‘`, `g‘`, `‘`). No English placeholders or Lorem Ipsum.
- **Tone:** Warm, encouraging, scholarly, and respectful (`"Salom, Sanjarbek!"`, `"Bilimingizni sinab ko‘ring"`).
- **Action Labels:** Clear Uzbek verb phrases (`"Boshlash"`, `"Kitobni o‘qish"`, `"Taklif yuborish"`, `"Sertifikat yaratish"`).
- **Branding:** Always display `PAXTAOBOD` with `Ixtisoslashgan maktab` beneath it.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
