---
name: Parallax Design System
colors:
  surface: '#10131a'
  surface-dim: '#10131a'
  surface-bright: '#363941'
  surface-container-lowest: '#0b0e15'
  surface-container-low: '#191b23'
  surface-container: '#1d2027'
  surface-container-high: '#272a31'
  surface-container-highest: '#32353c'
  on-surface: '#e1e2ec'
  on-surface-variant: '#c2c6d6'
  inverse-surface: '#e1e2ec'
  inverse-on-surface: '#2e3038'
  outline: '#8c909f'
  outline-variant: '#424754'
  surface-tint: '#adc6ff'
  primary: '#adc6ff'
  on-primary: '#002e6a'
  primary-container: '#4d8eff'
  on-primary-container: '#00285d'
  inverse-primary: '#005ac2'
  secondary: '#d0bcff'
  on-secondary: '#3c0091'
  secondary-container: '#571bc1'
  on-secondary-container: '#c4abff'
  tertiary: '#ffb786'
  on-tertiary: '#502400'
  tertiary-container: '#df7412'
  on-tertiary-container: '#461f00'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d8e2ff'
  primary-fixed-dim: '#adc6ff'
  on-primary-fixed: '#001a42'
  on-primary-fixed-variant: '#004395'
  secondary-fixed: '#e9ddff'
  secondary-fixed-dim: '#d0bcff'
  on-secondary-fixed: '#23005c'
  on-secondary-fixed-variant: '#5516be'
  tertiary-fixed: '#ffdcc6'
  tertiary-fixed-dim: '#ffb786'
  on-tertiary-fixed: '#311400'
  on-tertiary-fixed-variant: '#723600'
  background: '#10131a'
  on-background: '#e1e2ec'
  surface-variant: '#32353c'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  code-md:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  panel-padding: 12px
  gutter: 1px
---

## Brand & Style

The design system is engineered for **technical precision and high-density information management**. It targets developers, DevOps engineers, and API architects who require a workspace that feels like a professional IDE rather than a standard web application.

The aesthetic follows a **Modern Corporate** direction with **Minimalist** leanings. It prioritizes functionality and structural clarity, utilizing a dark-mode-first approach to reduce eye strain during long debugging sessions. The UI is characterized by thin, high-contrast borders, purposeful use of saturated accent colors against a monochromatic backdrop, and a rigorous adherence to a compact grid. The emotional response should be one of "controlled power"—tools are exactly where expected, and the interface recedes to let the data (APIs and code) take center stage.

## Colors

The palette is strictly optimized for dark mode. The **Background (#0D0D0D)** provides deep contrast, while the **Surface (#1A1A1A)** defines the primary work areas, panels, and sidebars.

- **Primary (Blue):** Used for primary actions, focus states, and active tab indicators.
- **Secondary (Purple):** Reserved specifically for "Diff" operations, comparison highlights, and Parallax-specific analytical features.
- **Borders:** A single, consistent color (#2D2D2D) is used for all panel divisions, ensuring the UI feels cohesive and structured without adding visual noise.
- **Semantic Colors:** Green, Orange, and Red are used sparingly for HTTP status codes (2xx, 4xx, 5xx), validation states, and system alerts.
- **Typography:** Pure white is used for headings and active code, while muted gray is the default for descriptions, labels, and inactive UI elements.

## Typography

This design system uses a dual-font approach. **Inter** handles all UI chrome, navigation, and administrative text, providing a clean, neutral sans-serif base. **JetBrains Mono** is utilized for all technical content, including JSON payloads, code snippets, URL paths, and environment variables.

Typography is scaled for density. The base body size is 14px, but significant portions of the application (sidebars, property panels) utilize 13px or 12px sizes to maximize information density. Labels often use uppercase with slight tracking to differentiate from interactive text.

## Layout & Spacing

The layout utilizes a **Fixed-Panel Grid** system. The application is divided into functional zones:
1.  **Global Activity Bar (Narrow Left):** Icon-based navigation.
2.  **Sidebar (Wide Left):** Tree-view for API collections and resources.
3.  **Main Stage (Center):** Tabbed interface for editors and comparisons.
4.  **Utility Panel (Right/Bottom):** Documentation or response output.

The "Gutter" is defined as 1px, represented by the border color, creating the "IDE split-pane" effect. Content within panels uses a strict 12px or 16px internal padding. This design system avoids fluid white space in favor of a "packed" interface that maximizes the visible area for code and data. Breakpoints are optimized for desktop (1440px+) and laptop (1024px+), with minimal support for smaller screens due to the technical nature of the tool.

## Elevation & Depth

This design system eschews traditional shadows in favor of **Tonal Layering and Borders**. 

- **Level 0 (Background):** Used for the main application shell and empty areas (#0D0D0D).
- **Level 1 (Surface):** Used for active panels, sidebars, and the main editor background (#1A1A1A).
- **Level 2 (Floating):** Used for context menus and tooltips. These are the only elements that receive a subtle, sharp shadow (Black, 40% opacity, 4px blur) to separate them from the underlying panels.

Depth is primarily communicated via **Low-contrast outlines**. Every panel is separated by a 1px border (#2D2D2D). Active states (like a selected tab or focused input) are indicated by high-contrast primary blue borders or accent lines rather than lifts or glows.

## Shapes

The design system uses a **Soft (0.25rem)** roundedness profile to maintain a professional, "engineered" look. 

- **Standard Elements:** Buttons, input fields, and tags use a 4px (0.25rem) radius.
- **Container Elements:** Tabs and panels use 4px for top corners but may remain sharp (0px) at the bottom where they meet other panels to maintain the grid-block aesthetic.
- **Icons:** Use a slightly more rounded profile if they are decorative, but functional icons remain crisp.
- **Active Indicators:** Vertical indicators in the sidebar or horizontal lines under tabs have 0px radius for a clean "bar" appearance.

## Components

### Buttons & Inputs
- **Primary Button:** Solid Blue (#3B82F6) with white text. No gradients.
- **Secondary Button:** Ghost style with a subtle border (#2D2D2D) and muted text.
- **Input Fields:** Darker than the surface (#0D0D0D), 1px border, blue outline on focus.

### VS Code-style Tabs
- Active tabs feature a subtle top-border or bottom-border in Primary Blue.
- Inactive tabs use the surface color and muted text.
- Close buttons appear only on hover.

### Sidebar (Apidog-style)
- Uses a tree-view structure with narrow vertical spacing.
- **Method Badges:** Small, bold uppercase labels (GET, POST, etc.) using semantic colors (Green for GET, Orange for POST, etc.).
- Active selection uses a subtle background highlight and a 2px left-border blue accent.

### Request Editor (Hoppscotch-style)
- Key-value pairs for headers/params use a clean table-like layout with no cell borders, only row dividers.
- The URL bar is prominent, using JetBrains Mono for the address.

### Split-Pane Comparison
- Uses a vertical or horizontal 1px divider that is draggable.
- Changed lines in the diff view use semi-transparent purple (#8B5CF6 at 15% opacity) as a background highlight.