# Process

## Task 1

### Step 1 — тесты (написаны)

- `src/tests/units/rules/WindowRuleEnforcer.ts` — заменён на 19 кейсов
  (12 с флагом off, включая 2 jetbrains, + 7 с флагом on), enforcer создаётся
  на каждый кейс с `{ floatingByDefault }`.
- `src/tests/flows/floatingByDefault.ts` — новый: normal-окно, окно под
  `tile: true`-правилом (`kfind`) и transient к плавающему родителю.

### Step 2 — red

```
$ make test PATTERN=WindowRuleEnforcer
src/tests/flows/floatingByDefault.ts(3,12): error TS2339: Property 'floatingByDefault' does not exist on type 'Config'.
src/tests/units/rules/WindowRuleEnforcer.ts(32,13): error TS2554: Expected 1 arguments, but got 2.
make: *** [Makefile:20: test] Ошибка 2
```

Совпало с ожиданием плана. Замечание: `run-ts.sh` компилирует весь проект, поэтому
оба файла падают при любом PATTERN — это нормально для этого раннера.

### Step 3 — реализация

- `src/lib/config/definition.ts`: запись `{ name: "floatingByDefault", type: "Bool", default: false }`
  после `untileOnDrag`.
- `src/lib/config/config.ts`: поле `floatingByDefault: boolean;`.
- `src/lib/rules/WindowRuleEnforcer.ts`: поле `config`, конструктор
  `(windowRules, config)`, условие `!this.config.floatingByDefault &&` первым
  внутри скобок после `preferTiling`-короткого замыкания, merged
  `namespace WindowRuleEnforcer { export interface Config { floatingByDefault: boolean } }`.
- `src/lib/world/ClientManager.ts:27`: `new WindowRuleEnforcer(parsedWindowRules, config)`.

### Step 4 — green

```
$ make test PATTERN=WindowRuleEnforcer      → Running test WindowRuleEnforcer      (exit 0)
$ make test PATTERN="Floating by default"   → Running test Floating by default     (exit 0)
```

### Step 5 — lint

```
$ make lint    → pnpm exec eslint ./src   (без вывода ошибок, exit 0)
```

### Полный прогон

```
$ make test
EXIT=0, "Running test ..." встретилось 51 раз, иных строк (ассертов) нет
```

### Step 6 — коммит

```
f093fd8 feat: add floatingByDefault setting
```
Файлы: definition.ts, config.ts, WindowRuleEnforcer.ts, ClientManager.ts,
unit-тест, flow-тест, спека, план.

## Task 2

- `package/contents/ui/config.ui`: чекбокс `kcfg_floatingByDefault` вставлен
  сразу после `kcfg_untileOnDrag` в Behavior-вкладке (тот же `QVBoxLayout`,
  отступ 40 пробелов, как у соседей).
- `README.md`: секция «### Floating by default» между «Minimum window height is
  respected» и blockquote про поломку жестов при reload.

### Проверки

```
$ make build          → EXIT=0 (lint, тесты, tsc, генерация main.xml)
$ grep -A2 'name="floatingByDefault"' package/contents/config/main.xml
        <entry name="floatingByDefault" type="Bool">
            <default>false</default>
        </entry>
$ python3 -c "xml.dom.minidom.parse('package/contents/ui/config.ui')"
config.ui: well-formed XML
$ grep -n floatingByDefault package/contents/code/main.js
385:        name: "floatingByDefault",
2309:        return this.preferTiling.matches(kwinClient) || (!this.config.floatingByDefault &&
$ git status --short
 M README.md
 M package/contents/ui/config.ui
?? .agents/
```

Сгенерированные `main.js` / `main.xml` в статус не попадают — они в
`.gitignore`, как и требовалось.

### Коммит

```
26cccdb feat: expose floating-by-default setting in the UI
```

## Грабли

- Записи `configDef` в `definition.ts` местами слиплись (после `gestureScrollFocus`
  закрывающая скобка и открывающая следующей записи на одной строке). Вставка
  сделана после `untileOnDrag`, где форматирование нормальное; слипшиеся записи
  не трогал, чтобы не расширять диф.
- `noLayering` есть в `configDef` (`definition.ts:202`) и в `config.ui`
  (`config.ui:185`, `kcfg_noLayering`), но отсутствует в интерфейсе `Config`
  (`config.ts`) и нигде в коде не читается — ранее существовавшая мёртвая
  настройка, к этой задаче не относится.

## Не проверено

- Реальное поведение в KWin: окно открывается плавающим при включённом флаге,
  `kfind` тайлится, `Meta+Space` тайлит вручную. Требует перезапуска скрипта в
  живой сессии — локально недоступно.
- Визуальный вид чекбокса в System Settings (валидность XML проверена, рендер —
  нет).

## Установка в живую сессию (`make install`)

```
$ make install
... lint + 51 тест зелёные, tsc, генерация main.xml ...
kpackagetool6 --type=KWin/Script --install=./package || kpackagetool6 --type=KWin/Script --upgrade=./package
Ошибка установки пакета ...: Файл или каталог /home/vyuyukin/.local/share/kwin/scripts/karousel уже существует
Пакет обновлён: /home/vyuyukin/.local/share/kwin/scripts/karousel/
EXIT=0
```

Первая ветка `--install` ожидаемо упала (пакет уже стоит), вторая — `--upgrade` —
прошла. Проверка установленной копии (`~/.local/share/kwin/scripts/karousel`):

- `contents/code/main.js` — 152147 байт, 22:50, 2 вхождения `floatingByDefault`;
- `contents/ui/config.ui` — 1 вхождение `kcfg_floatingByDefault`;
- `contents/config/main.xml` — запись `floatingByDefault`/`<default>false</default>`;
- `~/.config/kwinrc` — ключа `floatingByDefault` в `[Script-karousel]` пока нет,
  значит действует `false`;
- `qdbus6 ... isScriptLoaded karousel` → `true` — в сессии всё ещё работает
  загруженный **старый** код, новый подхватится только после reload/ре-логина.

Reload через D-Bus не выполнялся сознательно: у пользователя включены
`gestureScroll`/`gestureScrollInvert`, а reload ломает жесты до перезапуска KWin.

## Диагностика «окна всё равно тайлятся» (22:51)

Факты, снятые с живой системы:

- `~/.config/kwinrc`, `[Script-karousel]`: `floatingByDefault=true` (записано 22:51:35,
  видимо чекбоксом в Параметрах) — настройка **включена**;
- установленный `main.js` (22:50) содержит проверку флага, `config/main.xml`
  содержит запись — **код установлен**;
- процесс `kwin_wayland` запущен **27 ноя 14:48**, т.е. до установки; KWin держит
  скрипт в памяти с момента загрузки;
- в `journalctl --since 22:49` нет ни одного события unload/load скрипта, только
  строки `Karousel: gesture …` от старого кода;
- `qdbus6 … isScriptLoaded karousel` → `true`.

Вывод (не проверено на 100%, но следует из дат): в сессии по-прежнему исполняется
**старый** `main.js`, поэтому `floatingByDefault` не читается вообще — `loadConfig()`
вызывается один раз в `init()`. Нужен перезапуск скрипта, установки пакета
недостаточно.

Способы перезапуска: `/home/vyuyukin/.local/bin/karousel-toolbox config set
floatingByDefault true` (пишет kwinrc и делает `script_unload` + `script_load`, но
ломает жесты до перезапуска KWin) либо ре-логин (безопасно для жестов; заодно
переоценивает уже открытые окна через `addExistingClients`).

Если после перезапуска окна всё ещё тайлятся — это уже реальный баг, тогда
следующий шаг: временный лог в `World`/`WindowRuleEnforcer` со значением флага.
