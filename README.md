# physics_visualize

Interactive physics visualizations designed to make theoretical physical processes intuitive and explorable.

## Architecture

- `src/physics/` — Pure, deterministic simulation models, fixed-timestep loop, and SI unit definitions (zero DOM/Canvas/React imports).
- `src/scene/` — Canvas 2D viewport (`m <-> px`), adaptive metric grid, and vector rendering.
- `src/ui/` — React controls, playback toolbar, and SI-to-display unit formatting.
- `src/shared/` — Reusable `Vec2`, math, and number formatting helpers.
- `specs/` — Scene specifications (equations, parameter ranges, invariants, limiting cases).
- `tests/` — Vitest unit tests for invariants, math helpers, and viewport transforms.

## Local Development

```bash
pnpm install
pnpm dev
```

## Docker

Production build (nginx on `http://localhost:8080`):

```bash
docker compose up --build
```

Development mode with Vite HMR (`http://localhost:5173`):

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
