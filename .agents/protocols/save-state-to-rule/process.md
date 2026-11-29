# Процесс: save state to rule

Связанные документы: [plan.md](plan.md), [decision.md](decision.md).
Решения — только в `decision.md`, здесь только факты и хронология.

## Разведка: можно ли добавить пункт в меню заголовка (User Actions)

Запрос был «пункт в меню по правой кнопке на заголовке окна». Проверка по
исходникам KWin 6.3.6 (`/tmp/kwin-6.3.6`, tarball с download.kde.org):

```
$ grep -n -A20 actionsForUserActionMenu src/scripting/scripting.cpp src/scripting/scripting.h
src/scripting/scripting.cpp:841: QList<QAction *> KWin::Scripting::actionsForUserActionMenu(...)
    // TODO: Allow declarative scripts to add their own user actions.
    if (Script *script = qobject_cast<Script *>(s)) { ... }
```

- `src/scripting/scripting.h:270-304` — `class JSEngineGlobalMethodsWrapper`:
  `public Q_SLOTS:` содержит только
  `QVariant readConfig(const QString &key, QVariant defaultValue = QVariant());`
- `grep -n "qmlBase\|setContextProperty" src/scripting/scripting.cpp` → только
  строка 569: `m_context->setContextProperty(QStringLiteral("KWin"), new JSEngineGlobalMethodsWrapper(this));`
- `Script::scriptValueToAction` читает свойство `text` (не `title`) и требует
  callable `triggered`; в `src/useractions.cpp:352-364` скриптовые действия
  попадают в подменю `&Extensions` перед `Close`.
- В master KDE/kwin (`scripting.cpp:802-812`) — тот же TODO и тот же каст.

Вывод (записан в D6 `implement-floating-by-default/decision.md`): пункт меню
для декларативного скрипта невозможен, триггером выбран глобальный шорткат.

## Реализация

Файлы (все созданы/изменены в этой сессии):

| Файл | Что |
| --- | --- |
| `src/lib/rules/WindowRules.ts` | новый namespace: `parseRegex`, `hasCaptionScope`, `matchesClass`, `matches`, `escapeClass`, `update`, `serialize` |
| `src/lib/rules/WindowRule.ts` | добавлено необязательное `width?: number` |
| `src/lib/rules/WindowRuleEnforcer.ts` | матчеры перестали быть `readonly`, добавлены `setRules()`, `getRules()`, `getPreferredWidth()` |
| `src/lib/world/ClientManager.ts` | поле `windowRules`, `saveWindowRule()`, сидирование ширины в `addClient` |
| `src/lib/world/ClientWrapper.ts` | необязательный параметр `preferredWidth` |
| `src/lib/keyBindings/Actions.ts` | `saveStateToRule` |
| `src/lib/keyBindings/definition.ts` | биндинг `save-state-to-rule`, дефолт `Meta+Ctrl+Shift+S` |
| `src/lib/extern/dbuscall.ts` | `arguments`, `finished`, `failed` |
| `src/extern/global.d.ts` | глобалы `saveRules`, две нотификации |
| `src/lib/world/World.ts` | подписка на `finished`/`failed` в начале конструктора |
| `package/contents/ui/main.qml` | `DBusCall id: saveRules` + 2 `Notification` |
| `bin/karousel-rules` | новый D-Bus-хелпер (`/usr/bin/python3`) |
| `bin/karousel-toolbox` | `install_rules_helper` / `remove_rules_helper` / `rules_helper_installed`, статус, usage |
| `README.md` | строка в таблице биндингов + раздел «Saving the window state to a rule» |

## Проверки

```
$ ./run-ts.sh ./src/tests WindowRules
Running test WindowRules
EXIT=0

$ ./run-ts.sh ./src/tests "Save state to rule"
Running test Save state to rule: floating window
Running test Save state to rule: tiled window
Running test Save state to rule: updates an existing rule
EXIT=0

$ make build
... 55 строк "Running test" ... EXIT=0
```

Изолированный D-Bus (одноразовый `dbus-run-session`, временные
`XDG_CONFIG_HOME`/`XDG_DATA_HOME`):

```
Activating service name='org.karousel.Rules' requested by ':1.0' (uid=1000 ...)
Successfully activated service 'org.karousel.Rules'
karousel-rules: сохранено правил: 2
--- kwinrc after call 1: [{"class":"konsole","tile":true,"width":812},{"class":"kfind","tile":true}]
--- kwinrc after call 2: [{"class":"konsole","tile":false}]
Error: org.karousel.Rules.Error / windowRules: невалидный JSON: Expecting value: line 1 column 1 (char 0)
```

CLI: `--check rules.json` → `ok: 1 правил` (exit 0); невалидный payload →
сообщение и exit 1; `--help` → `usage: karousel-rules [--dump | --check FILE]`
(exit 2).

Живая сессия:

```
$ ~/.local/bin/karousel-rules --dump          # реальные правила, первым plasmashell tile:false
$ qdbus6 org.karousel.Rules /Rules org.karousel.Rules.getWindowRules   # EXIT=0
$ pgrep -af karousel-rules                     # после sleep 2 — пусто (idle-quit работает)
$ kreadconfig6 --file kwinrc --group Script-karousel --key windowRules > /tmp/rules.json
$ qdbus6 ... saveWindowRules "$(cat /tmp/rules.json)"   # CALL_EXIT=0
$ diff /tmp/kwinrc.before ~/.config/kwinrc              # пусто, kwinrc не изменился
```

Установка:

```
$ make install
Ошибка установки пакета ... Файл или каталог .../kwin/scripts/karousel уже существует
$ make install   # второй шаг Makefile — --upgrade
Обновление пакета из файла: ... Пакет обновлён
EXIT=0
```

`make install` ставит только пакет KWin (цель — `kpackagetool6`), хелпер он не
трогает. На этой машине хелпер поставлен руками:

```
$ make toolbox
$ mkdir -p ~/.local/share/dbus-1/services
$ install -m 755 ./bin/karousel-rules ~/.local/bin/karousel-rules
$ printf '[D-BUS Service]\nName=org.karousel.Rules\nExec=%s\n' "$HOME/.local/bin/karousel-rules" \
    > ~/.local/share/dbus-1/services/org.karousel.Rules.service
$ chmod 644 ~/.local/share/dbus-1/services/org.karousel.Rules.service
$ karousel-toolbox status
  правила:      save state to rule → D-Bus-хелпер установлен
```

## Грабли

- `WindowRules.withState(...)` вызывался как член namespace изнутри самого
  namespace → `error TS2339: Property 'withState' does not exist on type
  'typeof WindowRules'`. Исправлено: вызов без префикса (`withState(`).
- Мок `moveCursorToFocus` в `src/tests/utils/global.ts` не имел полей
  `arguments`/`finished`/`failed` после расширения интерфейса `DBusCall` →
  `error TS2739`. Дописано.
- Первая версия `src/tests/units/rules/WindowRules.ts` содержала опечатки в
  сообщениях и бессмысленную проверку `Assert.assert(... === undefined || true)`.
  Файл переписан целиком.
- `dbus.service.BusName(...)` падал с `NameExistsException` при повторной
  активации уже запущенного сервиса. Обёрнуто в `try/except`, ссылка хранится
  в `global bus_name`, чтобы объект имени не собрал GC.
- `kwriteconfig5` в системе отсутствует (есть только `kwriteconfig6`), поэтому
  поиск бинарника идёт в порядке `kwriteconfig6` → `kwriteconfig5`.
- `~/.local/share/dbus-1/services` не существовал — установщик обязан делать
  `mkdir -p`.
- Шебанг хелпера — `#!/usr/bin/python3`: `which python3` указывает на
  linuxbrew-питон 3.15 без `dbus`/`gi`, системный `/usr/bin/python3` (3.13)
  их имеет. Проверка зависимостей в toolbox тоже зовёт `/usr/bin/python3`
  явно.

## Не проверено

- Появление шортката в System Settings → Shortcuts → Karousel и работа
  уведомлений в живой сессии — требует перезахода (скрипт загружается при
  старте KWin).
- Обновление правила `konsole` в живом `kwinrc` по нажатию `Meta+Ctrl+Shift+S`
  — тот же сценарий, требует перезахода.
- Работа хелпера, если `kwriteconfig6` отсутствует в `PATH` окружения
  D-Bus-активации (в хелпере есть поиск по `PATH`, но реальный `PATH`
  активированного сервиса не замерялся).
