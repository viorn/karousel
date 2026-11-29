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

## 23:12–23:15 — разбор вопроса «может, это лишний костыль?»

Проверено по коду и конфигу:

- `package/contents/ui/config.ui:504-548` — вкладка `tab_windowRules` содержит
  только `QLabel "Tiled desktops:"` + `QLineEdit kcfg_tiledDesktops` и один
  `QPlainTextEdit kcfg_windowRules`; отдельного «общего правила» в UI нет.
- `~/.config/kwinrc` `[Script-karousel] windowRules` — первая запись
  `plasmashell`/`tile:false`, последняя добавленная — `konsole`/`tile:true`;
  catch-all правила `"class": ".*"` в конфиге нет.
- `src/lib/rules/WindowRuleEnforcer.ts:15-26` — `preferTiling.matches()`
  проверяется первым, поэтому правило `{"class": ".*", "tile": false}` даёт
  ровно тот же результат, что и `floatingByDefault: true`; `createWindowRuleRegexes`
  для caption `.*` не добавляет класс в `followCaption` (строка 67-69).
- `rg shouldTile` — `shouldTile` вызывается только из `ClientManager.addClient:39`
  и из `captionChanged`-обработчика, т.е. оба подхода проходят одну и ту же точку.

Факты по `tiledDesktops`:

- `src/lib/config/definition.ts:210-214` — default `".*"`.
- `src/lib/rules/DesktopFilter.ts:20-24` — пустая строка (после trim) →
  `null` → `shouldWorkOnDesktop` всегда `true` («работать на всех десктопах»).
- `src/lib/world/DesktopManager.ts:23-27` — при провале фильтра `getDesktop`
  возвращает `undefined`; `ClientManager.addClient:38-41` в этом случае создаёт
  Floating, а `toggleFloatingClient:170-173` делает ранний `return` — ручной
  тайлинг тоже недоступен.

## 10:54–11:00 — исследование: пункт меню «сделать плавающим/тайлинговым по умолчанию»

Проверено:

- `/usr/lib/x86_64-linux-gnu/libkwin.so.6.3.6` — `strings | grep -c registerUserActionsMenu`
  → `1`, т.е. символ есть в установленном KWin 6.3.6 (ранее искал по неверным
  путям `/usr/lib64`, `/usr/lib` — на этой системе библиотека лежит в
  `/usr/lib/x86_64-linux-gnu`).
- `develop.kde.org/docs/plasma/kwin/api/` (`/tmp/kwinapi.html`): глобальные
  функции скрипта — `print`, `readConfig`, `registerShortcut`,
  `registerScreenEdge`, `unregisterScreenEdge`, `registerRealtimeScreenEdge`,
  `registerTouchScreenEdge`, `callDBus`, `assert*`, `registerUserActionsMenu`.
  **`writeConfig` отсутствует.**
- `qdbus6 org.kde.KWin /Scripting` → только `isScriptLoaded`, `loadScript`,
  `loadDeclarativeScript`, `start`, `unloadScript`. Метода записи конфига нет.
- `src/lib/extern/kwin.ts:4` — в типах объявлен только `readConfig`.
- `src/main/main.ts` — `loadConfig()` вызывается один раз из `init()`.
- `src/lib/world/ClientManager.ts:27` — `windowRuleEnforcer` создаётся в
  конструкторе и хранится в `private readonly`; правила парсятся один раз.
- `src/lib/rules/ClientMatcher.ts` — матчер хранит готовый `RegExp`, т.е. для
  изменения правил в рантайме нужно пересоздавать матчеры.
- `src/lib/world/ClientManager.ts:112-126` — есть `tileKwinClient` /
  `floatKwinClient` для немедленного применения к текущему окну.
- `~/.config/kwinrc` `[Script-karousel] windowRules`: в файле лежит обычный
  JSON-текст с `\n` и `\\.` (2 бэкслеша), т.е. `JSON.stringify`-совместимый;
  значит писать значение можно через `kwriteconfig6` без ручного
  экранирования (KConfig сам экранирует переводы строк).

Не проверено:

- Доступна ли глобальная функция `registerUserActionsMenu` из JS-модуля
  declarative-скрипта (`package/contents/ui/main.qml` импортирует
  `../code/main.js`): документация описывает её как глобальную функцию
  контекста скрипта, но smoke-тест в Karousel не делался.
- Живёт ли QJSValue-callback, если не держать ссылку в JS (известные грабли
  KWin-скриптов; в документации не оговорено).

## 11:00–11:05 — можно ли хранить флаг в нативных правилах KWin

Проверено на установленном KWin 6.3.6:

- `kcm_kwinrules.so` (`/usr/lib/x86_64-linux-gnu/qt6/plugins/plasma/kcms/systemsettings/`)
  — полный список настраиваемых свойств: `Fullscreen`, `Initial placement`,
  `Minimized`, `Virtual desktop(s)`, `Activities`, `Keep above`, `Keep below`,
  `Skip taskbar`, `Skip pager`, `Skip switcher`, `No border`, `Shortcut`,
  `Active/Inactive opacity`, `Focus stealing prevention`, `Focus protection`,
  `Accept focus`, `Closeable`, `Desktop file name`, `Block compositing`,
  `Adaptive sync`, `Allow tearing`, `Ignore requested geometry`,
  `Obey geometry restrictions`, `Titlebar color scheme`, `Minimum/Maximum Size`,
  `Position`, `Window types`. Пользовательских/кастомных полей нет:
  `strings | grep -iE 'custom|arbitrary|user.?defined|free.?form'` даёт только
  фразу про aspect ratio.
- Правило «Tile/Tiling» в KCM 6.3.6 отсутствует (`strings | grep -i 'til(e|ing)'`
  — пусто).
- Ключи правил в `~/.config/kwinrulesrc` — плоские (`wmclass`, `wmclassmatch`,
  `noborder`, `noborderrule=2`, `desktops`, `desktopsrule=2`, …), суффикс
  `*rule` = force/apply/remember. Неизвестные ключи KWin игнорирует.
- `qdbus6 org.kde.KWin /KWin org.kde.KWin.queryWindowInfo` → открывает
  интерактивный диалог «выбери окно» и возвращает QVariantMap свойств
  (при вызове без клика вернул `org.kde.KWin.Error.UserCancel`), т.е. метод
  существует и работает.
- `readConfig` в скрипте читает только группу скрипта (`Script-karousel`),
  к `kwinrulesrc` доступа нет; ФС и запуска процессов в песочнице скрипта нет.

Не проверено:

- Можно ли добавить кнопку с логикой в `config.ui` (generic scripted KCM
  `kcm_kwin4_genericscripted`) — по всем признакам нет, это .ui без кода.
