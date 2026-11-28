# Реализация плана 2026-11-28-floating-by-default

Источник: `docs/superpowers/plans/2026-11-28-floating-by-default.md`
(после ревью: `.agents/protocols/review-floating-by-default/`).

## Ожидания до работы

1. **Task 1, Step 2 (red):** `make test PATTERN=WindowRuleEnforcer` и
   `make test PATTERN="Floating by default"` падают на компиляции, а не на
   ассертах — плановые ошибки `Expected 1 arguments, but got 2` и
   `Property 'floatingByDefault' does not exist on type 'Config'`.
2. После реализации поведение: флаг `false` = прежнее поведение (весь набор
   текущих юнит-кейсов без изменений результатов); флаг `true` = тайлит только
   `tile: true`-правило.
3. `make lint` — без ошибок ESLint.
4. Полный `make test` — зелёный (изменение сигнатуры конструктора и глобального
   `Config` затрагивает весь тестовый набор).
5. **Task 2:** `make build` перегенерирует `package/contents/config/main.xml`;
   `config.ui` остаётся корректным XML; сгенерированные файлы не попадают в
   `git status` (они в `.gitignore`).
6. Ручная проверка «Meta+Space тайлит плавающее окно» — только в реальном KWin,
   локально недоступна.

## Вне рамок

- Никаких изменений в формате window-rules.
- Никакого live-перетайлинга при смене настройки.
