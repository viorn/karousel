# Process

## Прочитано

- `docs/superpowers/plans/2026-11-28-floating-by-default.md`
- `docs/superpowers/specs/2026-11-28-floating-by-default-design.md`
- `src/lib/rules/WindowRuleEnforcer.ts`, `src/lib/world/ClientManager.ts`,
  `src/lib/world/World.ts`, `src/lib/config/{config,definition}.ts`,
  `src/tests/units/rules/WindowRuleEnforcer.ts`, `src/tests/utils/global.ts`,
  `src/tests/utils/config.ts`, `src/tests/utils/Assert.ts`,
  `src/tests/utils/mocks/{MockKwinClient,MockWorkspace}.ts`,
  `src/tests/tsconfig.json`, `src/lib/keyBindings/definition.ts`,
  `package/contents/ui/config.ui` (фрагмент Behavior), `README.md` (фрагмент),
  `Makefile`, `run-ts.sh`.

## Проверки (факты)

| Проверка | Результат |
|---|---|
| `git status --short` | `?? docs/` — папка `docs/` ещё не в индексе; сгенерированных файлов в статусе нет |
| `grep "new WindowRuleEnforcer"` по `src` | единственный call site — `src/lib/world/ClientManager.ts:27` (V1) |
| `shouldTile` в `WindowRuleEnforcer.ts` | начинается с `return this.preferTiling.matches(kwinClient) \|\| (` (V2) |
| `MockWorkspace.createWindows(...kwinClients)` | существует, шлёт `windowAdded` (V3) |
| `new MockKwinClient(frameGeometry = MockQmlRect(10,10,100,200), transientFor = null)` | `transient` выставляется из `transientFor !== null` (V4) |
| `Assert.tiledClient(clientManager, client, opts)` / `notTiledClient` | существуют (V5) |
| `getDefaultConfig()` | строится из `configDef`, т.е. новые поля подхватываются автоматически (V6) |
| `init(config)` | возвращает `{ qtMock, workspaceMock, world }` (V7) |
| `src/tests/tsconfig.json` | `include: ./flows/**/*` — новый файл подхватится без регистрации (V8) |
| `package/contents/ui/config.ui` | Behavior-вкладка: `QCheckBox` `kcfg_untileOnDrag` — первый элемент в `QVBoxLayout` внутри scroll-area (V9) |
| `README.md` | «### Minimum window height is respected» на строке 132, далее reload-note (V10) |
| `src/lib/keyBindings/definition.ts:4` | `window-toggle-floating`, `defaultKeySequence: "Meta+Space"` (V11) |
| `toggleFloatingClient` | вызывает `Clients.makeTileable` перед `Tiled` — ручное тайлинг-переключение не сломается при `floatingByDefault` (V12) |
| `World` конструктор | `this.addExistingClients()` по `Workspace.windows`, который в `init()` пуст (V13) |
| `src/lib/config/config.ts` | в `Config` есть все поля, кроме `noLayering` (он есть только в `configDef`) — ранее существовавшая несогласованность (V14) |

## Находки

- **F1 (несоответствие):** «Review Focus» — «Windows that already exist when the
  script starts … covered by the flow test that adds windows through
  `Workspace.windowAdded`». По V13 стартовый путь тестом не покрывается; оба
  пути сходятся в `ClientManager.addClient`, поэтому риск низкий, но
  формулировку стоит поправить. См. `decision.md` D2.
- **F2 (неточность инструкции):** Task 1 Step 3 — «Change `shouldTile` to start
  with `this.preferTiling.matches(kwinClient) || (`». По V2 эта строка уже такая;
  фактически нужно только вставить `!this.config.floatingByDefault &&` внутрь
  скобок. Не ломает исполнение, но может запутать исполнителя.
- **F3 (мелочь):** пункт «Review Focus» про non-normal окна с `floatingByDefault:
  true` не покрыт отдельными кейсами — они отсекаются первым же условием флага,
  т.е. проверка избыточна; оставлять как есть допустимо.

## Внесённые правки плана

- F1 — переписан последний пункт «Review Focus»: указано, что стартовый путь
  (`World.addExistingClients`) в тестах не покрыт, оба пути сходятся в
  `ClientManager.addClient`, со ссылками `src/lib/workspace.ts:4`,
  `src/lib/world/World.ts:93`.
- F2 — переписан пункт Task 1 Step 3: убрана инструкция «change `shouldTile` to
  start with…» (строка уже такая), осталась только вставка
  `!this.config.floatingByDefault &&` + пояснение про короткое замыкание
  `preferTiling`.
- F3 — в пункт про non-normal окна добавлено, что с включённым флагом они
  отсекаются самим флагом и отдельных кейсов не требуют.

Дополнительно проверено перед правками (факты):

- `src/lib/workspace.ts:4` — обработчик `Workspace.windowAdded` вызывает
  `world.do(cm => cm.addClient(kwinClient))` (V15).
- `src/lib/world/World.ts:93` — `addExistingClients()` перебирает
  `Workspace.windows` и вызывает `this.clientManager.addClient(...)` (V16).
- `src/lib/keyBindings/definition.ts` — `window-toggle-floating` по умолчанию
  `Meta+Space` (V11).
- Сравнение старого и нового набора кейсов в
  `src/tests/units/rules/WindowRuleEnforcer.ts`: 10 существующих кейсов сохранены
  (порядок сохранился, добавлены 2 jetbrains-кейса) — потерь покрытия нет (V17).

## Не проверено

- Реальное поведение KWin с включённым флагом (нет окружения).
- Запуск `make test` — тесты не запускались, т.к. изменений в коде нет
  (помечено как непроверенное).
