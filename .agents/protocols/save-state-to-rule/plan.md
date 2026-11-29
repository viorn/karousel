# План: «save state to rule»

## Цель

Добавить действие Karousel, которое берёт **текущее состояние активного окна**
(плавающее или тайлинговое) и **сохраняет его в правило Karousel для класса этого
окна**, чтобы не редактировать JSON `windowRules` вручную.

Жёсткие требования пользователя:

1. **Никаких дубликатов.** Если правило для этого типа окон уже есть — обновить его
   на месте (порядок правил и все остальные записи сохранить), а не добавлять новое.
2. **Сохранять на диск** (kwinrc, `[Script-karousel] windowRules`) — иначе смысл теряется.
3. **Сохранять ширину**, если окно в тайлинге.

## Ограничения (установлены в предыдущей задаче)

- Декларативный KWin-скрипт **не может** добавлять пункты в контекстное меню заголовка:
  `JSEngineGlobalMethodsWrapper` (объект `KWin`) даёт только `readConfig`, а
  `Scripting::actionsForUserActionMenu` пропускает декларативные скрипты (`// TODO`).
  → триггер = глобальный шорткат (`ShortcutHandler` через `ShortcutAction`).
- В песочнице скрипта нет ни `writeConfig`, ни ФС, ни запуска процессов.
  → запись в kwinrc делает внешний хелпер, вызываемый через `DBusCall`.
- `loadConfig()` выполняется один раз в `init()`, а `WindowRuleEnforcer` компилирует
  правила в `readonly` матчеры в конструкторе.
  → набор правил должен стать изменяемым в рантайме.

## Шаги

1. `WindowRule` + необязательное поле `width` (px, только для `tile: true`).
2. Новый модуль `WindowRules` (namespace): `parse`, `escapeClass`, `matchesClass`,
   `update` (in-place, без дублей), `serialize`.
3. `WindowRuleEnforcer`: матчеры становятся изменяемыми, `setRules()`, `getRuleWidth()`.
4. `ClientManager`: хранит распарсенные правила, `saveWindowRule()` (обновляет правила,
   пересобирает enforcer, возвращает JSON), применение ширины правила при первом тайлинге.
5. `ClientWrapper`: необязательный стартовый `preferredWidth` (сидирование ширины колонки).
6. `Actions.saveStateToRule` + key binding `save-state-to-rule` (`Meta+Ctrl+Shift+S`).
7. QML: `DBusCall id: saveRules` + `Notification id: notificationWindowRuleSaved`.
8. Персистентность: `bin/karousel-rules` (python3 + dbus + GLib) — D-Bus-активируемый
   сервис `org.karousel.Rules`, пишет `windowRules` через `kwriteconfig6`.
   `karousel-toolbox install/uninstall` ставят/удаляют скрипт и
   `~/.local/share/dbus-1/services/org.karousel.Rules.service`.
9. Тесты: юнит на `WindowRules.update` (обновление вместо добавления, экранирование,
   caption-правила не трогаются, `.*` не перетирается, round-trip ширины) + flow-тест,
   что после шортката новое окно того же класса тайлится с сохранённой шириной.
10. `make build`, `make install`, README, протоколы, коммит/пуш.

## Критерии готовности

- Повторное нажатие шортката на окне того же класса **не увеличивает** число правил.
- Правило с `caption` для того же класса не изменяется.
- Правило с классом `.*` не изменяется.
- После перезапуска сессии (или скрипта) поведение сохраняется.
