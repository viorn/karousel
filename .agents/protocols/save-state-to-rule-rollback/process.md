# Процесс: откат save-state-to-rule

Решение — в [decision.md](decision.md), здесь только факты.

## Откат коммитов

```
$ git revert --no-commit 965ce09 4a22af2
$ git status --short            # 15 M, 5 D, 2 A (удалённые/изменённые файлы фичи)
$ git diff abdcb92 --stat       # пусто — дерево совпало с abdcb92
```

Дальше первый коммит отката был сделан одной командой на оба revert, поэтому
сообщение пришлось исправить: `git commit --amend` → `3585e10 Revert
save-state-to-rule feature` с двумя строками `This reverts commit ...`.
Промежуточно оставался незавершённый `git revert 965ce09` («нечего
коммитить») — снят через `git revert --abort`.

Проверка после отката:

```
$ make build        # все тесты зелёные (55 "Running test", без Save state to rule)
$ grep -c 'saveRules' package/contents/code/main.js
0
```

## Чистка машины

```
$ make toolbox
$ rm -f ~/.local/bin/karousel-rules ~/.local/share/dbus-1/services/org.karousel.Rules.service
$ rmdir ~/.local/share/dbus-1/services ~/.local/share/dbus-1
$ ls -l ~/.local/bin/karousel-rules ~/.local/share/dbus-1
ls: ... '/home/vyuyukin/.local/bin/karousel-rules': Нет такого файла или каталога
ls: ... '/home/vyuyukin/.local/share/dbus-1': Нет такого файла или каталога
```

`make install` (в Makefile это `--install || --upgrade`, первая попытка
ожидаемо падает на «уже существует»):

```
Обновление пакета из файла: .../package
Пакет обновлён: /home/vyuyukin/.local/share/kwin/scripts/karousel/
```

Проверки установленного состояния:

```
$ grep -c 'saveRules' ~/.local/share/kwin/scripts/karousel/contents/code/main.js
0
$ grep -c 'save-state-to-rule' package/contents/code/main.js ~/.local/share/kwin/scripts/karousel/contents/code/main.js
0
0
$ ~/.local/bin/karousel-toolbox status
  пакет:        установлен
  kwinrc:       true
  в KWin:       загружен и работает
  шорткаты:     записей karousel-* = 105
  ...            # строки «правила:» больше нет
$ kreadconfig6 --file kwinrc --group Script-karousel --key windowRules | wc -c
1269
```

`grep -n 'save-state-to-rule' ~/.config/kwinrc ~/.config/kglobalshortcutsrc` —
совпадений нет, висячих записей шортката в конфигах не осталось.

## Грабли

- `git revert --no-commit 965ce09 4a22af2` + `git commit -m "Revert \"docs: ...\""`
  дал сообщение, описывающее только второй коммит, хотя откатил оба; пришлось
  делать `--amend`. Правильнее сразу: `git revert 965ce09 4a22af2` (без
  `--no-commit`), затем при необходимости `--amend`.
- Повторный `git revert 965ce09` после уже сделанного отката оставляет
  состояние «нечего коммитить» (все конфликты «разрешены») — выходить через
  `git revert --abort`, а не `--continue`.

## Не проверено

- Пока KWin не перезапущен, в памяти живёт старая версия скрипта, поэтому
  `Meta+Ctrl+Shift+S` может ещё срабатывать (и писать правило) до перезахода.
  Проверяется после следующего логина: шортката `karousel-save-state-to-rule`
  в System Settings быть не должно.
