# physics_visualize

Интерактивные визуализации физических процессов.

## Структура проекта

- `src/shared/math.ts` — 2D-векторы (`Vec2`), математика и форматирование чисел.
- `src/physics/` — Чистые модели в единицах СИ и фиксированный шаг `dt` (`engine.ts`, `sandboxScene.ts`). Без импортов DOM/Canvas/React.
- `src/scene/canvas2d.ts` — Камера (`м ↔ пикс`), типы холста (`чистый`, `оси`, `сетка`, `ось 1D`), поворот/направление осей и отрисовка объектов.
- `src/ui/` — Минималистичный русскоязычный интерфейс (`App.tsx`, `CanvasStage.tsx`, `units.ts`, `styles.css`).
- `specs/` — Физические и UI-спецификации сцен (`_template.md`).
- `docs/ui-style.md` — Дизайн-система интерфейса (carbon & chalk, `tabular-nums`, цветовое кодирование физических величин).
- `tests/core.test.ts` — Юнит-тесты инвариантов, математики и преобразований координат.

## Локальный запуск

```bash
pnpm install
pnpm dev
```

Открыть в браузере: `http://localhost:5173`

## Запуск через Docker

Продакшн-сборка (`nginx`, `http://localhost:8080`):

```bash
docker compose up --build
```

Режим разработки с hot-reload (`http://localhost:5173`):

```bash
docker compose --profile dev up --build dev
```

## Проверки

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
