# Review: docs/superpowers/plans/2026-11-28-floating-by-default.md

Цель: прочитать план и проверить, что он соответствует фактическому коду репозитория
(сигнатуры, точки вставки, тестовые хелперы, сгенерированные файлы), не меняя код.

## Ожидания до работы

1. Все файлы из «Files» существуют и содержат упомянутые якоря:
   `untileOnDrag` в `definition.ts` / `config.ts`, `new WindowRuleEnforcer(...)`
   в `ClientManager.ts`, `kcfg_untileOnDrag` в `config.ui`, секция
   «Minimum window height is respected» в `README.md`.
2. Тестовые хелперы из «Interfaces» существуют с теми сигнатурами, которыми
   пользуется план: `MockWorkspace.createWindows`, `MockKwinClient(frame, transientFor)`,
   `Assert.tiledClient`, `Assert.notTiledClient`, `getDefaultConfig`, `init()`.
3. Новый файл `src/tests/flows/floatingByDefault.ts` будет автоматически подхвачен
   сборкой тестов (без ручной регистрации).
4. `WindowRuleEnforcer` конструируется в единственном месте — иначе надо править
   все call sites (план упоминает только `ClientManager.ts:27`).
5. Утверждения из «Review Focus» (какие сценарии покрыты какими тестами) верны.
6. Сгенерированные артефакты (`package/contents/code/main.js`,
   `package/contents/config/main.xml`) не коммитятся.

## Что не проверяем

- Поведение в реальном KWin (нет окружения) — только статический анализ.
- Стилистические предпочтения сверх `make lint`.
