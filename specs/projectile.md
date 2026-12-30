# Projectile Motion (2D Kinematics under Uniform Gravity)

- **Status:** `approved`
- **Scene ID / Route:** `kinematics/projectile` (`/kinematics/projectile`)
- **Physics module:** `src/physics/kinematics/projectile.ts`

## 1. Physical Model & Assumptions

- 2D point mass (ball) moving in a vertical plane under uniform gravitational acceleration.
- Coordinate frame: `+x` horizontal to the right, `+y` vertically upward, flat ground at `y = 0`.
- Idealizations: uniform gravitational field `g = const` directed along `-y`, negligible air drag, non-rotating point mass.

## 2. Governing Equations (SI Units Only)

All quantities are in SI units (`m`, `s`, `rad`, `m/s`, `m/s^2`, `J/kg`).

- **State variables:**
  - Time $t$ (`s`)
  - Position $(x, y)$ (`m`)
  - Velocity $(v_x, v_y)$ (`m/s`) — stored in Cartesian coordinates internally to avoid polar round-trip loss at $v \to 0$
  - Grounded flag `landed: boolean`
- **Initial conditions at $t = 0$:**
  - $x(0) = x_0$ (any finite horizontal position, default `0 m`)
  - $y(0) = y_0 \ge 0$ (on or above ground plane `y = 0`)
  - $v_x(0) = v_0 \cos\theta_0$
  - $v_y(0) = v_0 \sin\theta_0$
- **Equations of motion (in flight):**
  - $\frac{dx}{dt} = v_x, \quad \frac{dy}{dt} = v_y$
  - $\frac{dv_x}{dt} = 0, \quad \frac{dv_y}{dt} = -g$
- **Derived observables:**
  - Speed magnitude: $v(t) = \sqrt{v_x^2 + v_y^2}$ (`m/s`)
  - Velocity direction: $\theta(t) = \operatorname{atan2}(v_y, v_x)$ (`rad`)
  - Specific kinetic energy: $e_k = \frac{1}{2} v^2$ (`J/kg`)
  - Specific gravitational potential energy: $e_p = g y$ (`J/kg`)
  - Specific total mechanical energy: $e_{\text{tot}} = \frac{1}{2} v^2 + g y$ (`J/kg`)

## 3. Constants & Parameter Ranges

| Symbol | Name | SI Unit | Min | Max | Step | Default |
| --- | --- | --- | --- | --- | --- | --- |
| $g$ | Gravitational acceleration | `m/s²` | `0` | `25` | `0.1` | `9.81` (`STANDARD_GRAVITY_M_S2`) |
| $v_0$ | Initial speed | `m/s` | `0` | `30` | `0.5` | `12` |
| $\theta_0$ | Launch angle | `rad` (UI: `°`) | $-\pi/2$ (`-90°`) | $\pi/2$ (`90°`) | $\pi/180$ (`1°`) | $\pi/4$ (`45°`) |
| $x_0$ | Initial horizontal position | `m` | `-20` (UI) | `20` (UI) | `0.5` | `0` |
| $y_0$ | Initial height | `m` | `0` | `20` (UI) | `0.5` | `0` |

## 4. Numerical Integrator

- **Proposed method:** **Velocity Verlet** at fixed timestep `dt = 1 / 120 s` (decoupled from display FPS via `advanceFixedTimestep`):
  - $x_{n+1} = x_n + v_{x,n}\,\Delta t$
  - $y_{n+1} = y_n + v_{y,n}\,\Delta t - \frac{1}{2} g\,(\Delta t)^2$
  - $v_{x,n+1} = v_{x,n}$
  - $v_{y,n+1} = v_{y,n} - g\,\Delta t$
- For constant acceleration $a_y = -g$, Velocity Verlet is **analytically exact** to floating-point precision (zero energy drift, unlike semi-implicit Euler which has $O(\Delta t)$ height/energy drift).
- **Ground contact (`y = 0`):** If $y_{n+1} \le 0$ while descending, solve $\frac{1}{2} g (\Delta t_{\text{hit}})^2 - v_{y,n} \Delta t_{\text{hit}} - y_n = 0$ for the exact impact sub-step $\Delta t_{\text{hit}} \in [0, \Delta t]$, clamp $y = 0$, record the impact velocity sample, and mark `landed = true` (single ball stops cleanly upon contact).
- **Singularity guards:** Reject non-finite or $\Delta t \le 0$; handle $g = 0$ cleanly in landing interpolation (linear fallback without division by zero).

## 5. Conservation Laws & Invariants

- Horizontal velocity invariant: $|v_x(t) - v_x(0)| < 10^{-12}$ throughout flight.
- Specific mechanical energy conservation: $|e_{\text{tot}}(t) - e_{\text{tot}}(0)| < 10^{-9}$ throughout flight (before ground contact).
- Exact analytical agreement for $y_0 = 0, v_0 > 0, \theta_0 \in (0, \pi/2), g > 0$:
  - Flight time $T = \frac{2 v_0 \sin\theta_0}{g}$
  - Max height $H = \frac{(v_0 \sin\theta_0)^2}{2g}$
  - Horizontal range $R = \frac{v_0^2 \sin(2\theta_0)}{g}$

## 6. Limiting Cases

- `t = 0`: exact initial position $(0, y_0)$ and velocity $(v_0 \cos\theta_0, v_0 \sin\theta_0)$.
- `v0 = 0, y0 > 0`: pure vertical free fall ($x(t) = 0, v_x(t) = 0$).
- `v0 = 0, y0 = 0`: stays cleanly at rest on the ground without `NaN`.
- `theta0 = +90°`: vertical throw ($v_x = 0$, zero horizontal drift even at apex where $v \to 0$).
- `theta0 = 0°`: horizontal launch from height $y_0$.
- `g = 0`: uniform straight-line motion ($v(t) = v_0 = \text{const}$).
- No `NaN` or `Infinity` across the full parameter range.

## 7. Visualization & UI

Follows [docs/ui-style.md](../docs/ui-style.md) (monochrome carbon & chalk chrome, `tabular-nums` monospace, semantic physical colors, hard `1px` frames, edge reticle ticks, decaying motion trails).

- **Separate route per topic:** `/kinematics/projectile` (dedicated canvas & parameter panel, alongside `/sandbox`).
- **Canvas:** ground line at `y = 0`, ball with decaying trajectory trail, live velocity vector arrow attached to the ball (`#78e08f` acid-green, length scaled cleanly from `m/s` to world meters, dynamically changing direction & magnitude), optional gravity vector (`#e5484d` lab red).
- **Controls:** `Play / Pause / Step / Reset`, sliders for $v_0$, $\theta_0$, $x_0$, $y_0$, $g$ (with Earth/Moon/Mars/0g presets), plus direct mouse dragging of the ball to any valid point $(x_0, y_0)$ with $y_0 \ge 0$ and dragging the velocity arrow tip to aim.
- **Side panel (3 separate live plots):**
  1. $v(t)$ — speed magnitude vs time (`#78e08f`)
  2. $v_x(t)$ — horizontal velocity vs time (`#d8d5cc`)
  3. $v_y(t)$ — vertical velocity vs time (`#e5a04d`)
  paired with live color-matched equations and `tabular-nums` readouts.
