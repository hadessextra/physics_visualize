# physics_visualize

Interactive physics visualizations built with a lab-instrument carbon & chalk UI.

## Routes

- `/kinematics/projectile` — 2D projectile launch under uniform gravity with attached velocity vector, decaying trail, and live `v(t)`, `vₓ(t)`, `vᵧ(t)` plots.
- `/sandbox` — Free geometric canvas (blank / axes / grid / 1D axis, axis orientation & tilt, vectors, bodies, and surfaces).

## Project Structure

- `src/shared/math.ts` — 2D vectors (`Vec2`), math helpers, and number formatting.
- `src/physics/` — Pure simulation models in SI units only (zero DOM/Canvas/React imports), grouped by domain:
  - `core/` — SI types, fixed-timestep loop (`engine.ts`), and geometric sandbox (`sandboxScene.ts`).
  - `kinematics/` — 2D projectile motion (`projectile.ts`).
  - `dynamics/` — Planned: Newton's laws, friction, inclined planes, momentum/energy.
  - `electrostatics/` — Planned: point charges, Coulomb's law, electric fields & potential.
  - `oscillations/` — Planned: harmonic oscillators, pendulums, waves.
- `src/scene/` — Canvas 2D viewport & reticle (`viewport.ts`), sandbox renderer (`sandboxRenderer.ts`), and projectile renderer (`projectileRenderer.ts`).
- `src/ui/` — Multi-route shell (`App.tsx`, `router.ts`), shared controls (`controls.tsx`, `units.ts`), oscilloscope plot (`TimeSeriesPlot.tsx`), and section pages (`ProjectilePage.tsx`, `SandboxPage.tsx`).
- `specs/` — Approved physics specifications (`_template.md`, `projectile.md`).
- `docs/ui-style.md` — Lab-instrument design system (carbon & chalk, `tabular-nums`, physical color bindings).
- `tests/` — Vitest unit tests for invariants and geometry (`core.test.ts`, `projectile.test.ts`).

## Local Development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:5173/kinematics/projectile` (or `/sandbox`).

## Docker

Production build (`nginx`, `http://localhost:8080`):

```bash
docker compose up --build
```

Dev mode with Vite HMR (`http://localhost:5173`):

```bash
docker compose --profile dev up --build dev
```

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
