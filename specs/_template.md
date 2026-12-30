# <Topic Title>

- **Status:** `draft` <!-- change to `approved` after owner review -->
- **Scene ID / Route:** `<section>/<topic>` (`/<section>/<topic>`)
- **Physics module:** `src/physics/<domain>/<topic>.ts`

## 1. Physical Model & Assumptions

- Coordinate frame and positive axes (e.g. `+x` right, `+y` up).
- Idealizations (e.g. point mass, uniform gravitational field, negligible air drag).

## 2. Governing Equations (SI Units Only)

Write all formulas strictly in SI units (`m`, `kg`, `s`, `rad`, `m/s`, `N`, `J`).

- State variables:
- Equations of motion / closed-form relations:
- Derived observables (forces, energies, momentum):

## 3. Constants & Parameter Ranges

| Symbol | Name | SI Unit | Min | Max | Step | Default |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

## 4. Numerical Integrator

- Chosen method (e.g. Velocity Verlet, RK4, analytical) and fixed timestep `dt` in seconds.
- Guards against division by zero, singularities, and contact handling.

## 5. Conservation Laws & Invariants

- Conserved quantities and acceptable numerical tolerances.
- Dimensional and unit checks.

## 6. Limiting Cases

- `t = 0`: expected initial state and observables.
- `v -> 0`, zero force / zero friction / boundary angles.
- No `NaN` or `Infinity` across the full parameter range.

## 7. Visualization & UI

Follow [docs/ui-style.md](../docs/ui-style.md) (monochrome carbon & chalk chrome, `tabular-nums` monospace, color bound strictly to physical quantities, hard `0–2px` corners, edge reticle ticks, and decaying motion trails).

- **Canvas elements:** objects, trajectories/trails, vectors and their semantic role bindings (`velocity`, `force`, `accent`, `default`), default canvas mode.
- **Live equations:** formulas displayed next to readouts and which symbols match canvas vector colors.
- **Controls:** sliders, toggles, and presets (e.g. Earth / Moon / Mars, frictionless).
- **Direct manipulation:** what can be clicked or dragged directly on the canvas.
- **Readouts & plots:** numeric readouts, energy bars, or time-series plots shown alongside the stage.
