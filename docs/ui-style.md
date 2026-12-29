# UI & Visual Style Guide — Lab Instrument System

Every scene and panel in `physics_visualize` follows a **monochrome carbon-and-chalk laboratory instrument** aesthetic inspired by optical benches and oscilloscopes.

## Core Rules

1. **Lock every number to `tabular-nums` monospace**
   - Use `'IBM Plex Mono'`, `'JetBrains Mono'`, or `'Space Mono'` (with system monospace fallback) and `font-variant-numeric: tabular-nums` everywhere.
   - Live readouts such as `t = 14.825 s` or `ω = 3.142 rad/s` must never jitter horizontally while a simulation runs.

2. **Bind color strictly to physical quantities — never UI decoration**
   - All chrome (buttons, borders, backgrounds, slider tracks, fader thumbs, sidebars, tabs) remains **monochrome carbon and chalk**.
   - Color appears **only** on physical quantities in the canvas (vectors, bodies, wave fringes, trails), small role swatches, and matching symbols inside live equations so students read the physics immediately.

3. **Hard `1px` corners, reticle ticks, and decaying trails**
   - Use `0px–2px` border radius and crisp `1px solid` carbon frames instead of pill buttons, soft cards, or glassmorphism.
   - Draw millimeter-style hairline reticle ticks along the canvas viewport edges whenever axes or grids are active.
   - For moving masses and particles, render subtle decaying motion trails behind the trajectory.

4. **Put the equation right next to the live variable**
   - Display the governing formula immediately above or beside its live numeric readouts.
   - Highlight each symbol (e.g. force `F`, velocity `v`, kinetic energy `½mv²`, potential `mgh`) in the **exact same semantic hue** as its matching arrow or curve on the canvas.

---

## Color Tokens

### Monochrome Chrome (Carbon & Chalk)

| Token | Hex | Usage |
| --- | --- | --- |
| `--bg-void` | `#090909` | Outer frame / deepest background |
| `--bg-canvas` | `#0b0b0a` | Canvas 2D stage background |
| `--bg-panel` | `#111110` | Top bar, sidebars, playback bar |
| `--bg-control` | `#181816` | Inputs, buttons, readout boxes |
| `--bg-control-hover` | `#21211e` | Hover state for controls |
| `--bg-control-active` | `#2a2a26` | Selected toggle / active button |
| `--border-hairline` | `#262623` | Structural 1px dividers and frames |
| `--border-strong` | `#45453f` | Active / focused 1px borders |
| `--text-main` | `#e4e2da` | Primary chalk text and numbers |
| `--text-muted` | `#8a8880` | Secondary labels and axis ticks |
| `--text-dim` | `#5c5a54` | Subtle metadata and inactive hints |

### Semantic Physical Quantity Hues

| Role / Quantity | Token | Hex | Typical Usage |
| --- | --- | --- | --- |
| `default` (Geometry / Position) | `--phys-default` | `#d8d5cc` | Position vectors, neutral bodies, reference markers |
| `velocity` (Velocity / Kinetic) | `--phys-velocity` | `#78e08f` | Velocity $\vec{v}$, kinetic energy $E_k$ |
| `force` (Force / Acceleration) | `--phys-force` | `#e5484d` | Forces $\vec{F}, \vec{N}, \vec{F}_{\text{fr}}$, acceleration $\vec{a}$ |
| `accent` (Energy / Potential / Wave) | `--phys-accent` | `#e5a04d` | Tension $\vec{T}$, potential energy $E_p$, interference fringes |

---

## Controls & Anti-Patterns

- **Sliders:** thin `2px` dark carbon track (`#2e2e2a`) with a crisp vertical rectangular fader thumb (`4px × 12px`, `1px` radius) in muted chalk (`#aba89f` → `#e4e2da` on hover).
- **Avoid:** blue/indigo SaaS dark themes, glowing neon buttons, blurry glass backdrops, rounded pill badges, and decorative colors on non-physical UI controls.
