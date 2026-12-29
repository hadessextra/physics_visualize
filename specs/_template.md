# <Topic Title>

- **Status:** `draft` <!-- change to `approved` after owner review -->
- **Scene ID:** `<topic-id>`
- **Physics module:** `src/physics/scenes/<topic>.ts`

## 1. Physical Model & Assumptions

- Coordinate frame and positive axes (e.g. `+x` right, `+y` up).
- Idealizations (e.g. point mass, uniform gravitational field, negligible air drag).

## 2. Governing Equations (SI Units Only)

Write all equations in SI units (`m`, `kg`, `s`, `rad`, `N`, `J`).

- State variables:
- Differential equations / closed-form relations:
- Derived observables (forces, energies, momenta):

## 3. Constants & Parameter Ranges

| Symbol | Name | SI Unit | Min | Max | Step | Default |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

## 4. Numerical Integrator

- Chosen method (e.g. Velocity Verlet, RK4, analytical) and fixed timestep `dt` in `s`.
- Stability / singularity guards (e.g. division-by-zero prevention, contact handling).

## 5. Conservation Laws & Invariants

- Quantities that must remain conserved (with numerical tolerance).
- Dimensional / unit checks.

## 6. Limiting Cases

- `t = 0`: expected initial state and observables.
- `v -> 0` or zero-force / zero-mass / boundary-angle cases.
- No `NaN` or `Infinity` across full parameter ranges.
