import { useState } from 'react';
import { DEFAULT_FIXED_DT_SECONDS } from '../physics/core/engine';
import { formatNumber } from '../shared/math';
import { ProjectilePage } from './ProjectilePage';
import { APP_ROUTES, useAppRoute } from './router';
import { SandboxPage } from './SandboxPage';

/** Fixed simulation timestep in milliseconds for header telemetry. */
const FIXED_DT_MS = DEFAULT_FIXED_DT_SECONDS * 1000;

export function App() {
  const { route, navigate } = useAppRoute();
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const rightToggleLabel = route === '/kinematics/projectile' ? 'Plots' : 'Properties';
  const leftToggleLabel = route === '/kinematics/projectile' ? 'Params' : 'Menu';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__group">
          <button
            type="button"
            className={leftOpen ? 'chip-btn chip-btn--active' : 'chip-btn'}
            onClick={() => setLeftOpen((open) => !open)}
          >
            {leftToggleLabel}
          </button>
          <h1 className="topbar__title">Physics Visualize</h1>

          <nav className="route-nav" aria-label="Simulation sections">
            {APP_ROUTES.map((entry) => (
              <a
                key={entry.path}
                href={entry.path}
                className={route === entry.path ? 'route-tab route-tab--active' : 'route-tab'}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(entry.path);
                }}
              >
                {entry.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="topbar__group">
          <span className="topbar__telemetry">DT: {formatNumber(FIXED_DT_MS, 2)} ms</span>
          <button
            type="button"
            className={rightOpen ? 'chip-btn chip-btn--active' : 'chip-btn'}
            onClick={() => setRightOpen((open) => !open)}
          >
            {rightToggleLabel}
          </button>
        </div>
      </header>

      {route === '/kinematics/projectile' ? (
        <ProjectilePage leftOpen={leftOpen} rightOpen={rightOpen} />
      ) : (
        <SandboxPage
          leftOpen={leftOpen}
          rightOpen={rightOpen}
          onEnsureRightOpen={() => setRightOpen(true)}
        />
      )}
    </div>
  );
}
