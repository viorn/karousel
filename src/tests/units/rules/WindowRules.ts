tests.register("WindowRules", 1, () => {
    // --- добавление нового правила, когда для класса ничего нет
    {
        const rules: WindowRule[] = [
            { class: "kfind", caption: undefined, tile: true },
        ];
        const updated = WindowRules.update(rules, "konsole", false, undefined);
        Assert.equal(updated.length, 2, { message: "новое правило для класса добавляется" });
        Assert.equal(updated[0].class, "kfind", { message: "существующие правила не меняются" });
        Assert.equal(updated[1].class, "konsole", { message: "новое правило содержит класс окна" });
        Assert.equal(updated[1].tile, false, { message: "плавающее состояние сохраняется в правило" });
        Assert.assert(!("width" in updated[1]), { message: "у плавающего правила нет ширины" });
    }

    // --- обновление существующего правила по точному классу: позиция и порядок сохраняются
    {
        const rules: WindowRule[] = [
            { class: "plasmashell", caption: undefined, tile: false },
            { class: "konsole", caption: undefined, tile: false },
            { class: "kfind", caption: undefined, tile: true },
        ];
        const updated = WindowRules.update(rules, "konsole", true, 812);
        Assert.equal(updated.length, 3, { message: "правило не дублируется" });
        Assert.equal(updated[1].class, "konsole", { message: "правило остаётся на своём месте" });
        Assert.equal(updated[1].tile, true, { message: "tile обновляется" });
        Assert.equal(updated[1].width, 812, { message: "ширина сохраняется" });
        Assert.equal(updated[0].tile, false, { message: "соседние правила не трогаются" });
        Assert.equal(updated[2].class, "kfind", { message: "порядок правил сохраняется" });
    }

    // --- правила с caption-скоупом не трогаются, для класса создаётся отдельное правило
    {
        const rules: WindowRule[] = [
            { class: "zoom", caption: "zoom", tile: false },
        ];
        const updated = WindowRules.update(rules, "zoom", true, undefined);
        Assert.equal(updated.length, 2, { message: "правило с caption не считается правилом для класса" });
        Assert.equal(updated[0].caption, "zoom", { message: "правило с caption остаётся как было" });
        Assert.equal(updated[0].tile, false, { message: "tile правила с caption не меняется" });
        Assert.equal(updated[1].class, "zoom", { message: "добавлено отдельное правило для класса" });
        Assert.equal(updated[1].caption, undefined, { message: "у нового правила нет caption" });
    }

    // --- правило «на всё» (class undefined / "" / ".*") не считается правилом для класса
    {
        const ruleClasses: (string | undefined)[] = [undefined, "", ".*"];
        for (const ruleClass of ruleClasses) {
            const rules: WindowRule[] = [
                { class: ruleClass, caption: undefined, tile: false },
            ];
            const updated = WindowRules.update(rules, "konsole", true, undefined);
            Assert.equal(updated.length, 2, { message: "правило «на всё» не обновляется, правило для класса создаётся: " + ruleClass });
            Assert.equal(updated[0].tile, false, { message: "правило «на всё» не меняется: " + ruleClass });
            Assert.equal(updated[1].tile, true, { message: "правило для класса создано: " + ruleClass });
        }
    }

    // --- широкое regex-правило обновляется, а не дублируется
    {
        const rules: WindowRule[] = [
            { class: "jetbrains-.*", caption: "splash", tile: false },
            { class: "jetbrains-.*", caption: undefined, tile: false },
        ];
        const updated = WindowRules.update(rules, "jetbrains-idea", true, 700);
        Assert.equal(updated.length, 2, { message: "широкое правило не дублируется" });
        Assert.equal(updated[0].caption, "splash", { message: "правило с caption не трогается" });
        Assert.equal(updated[1].class, "jetbrains-.*", { message: "шаблон широкого правила сохраняется" });
        Assert.equal(updated[1].tile, true, { message: "широкое правило обновляется" });
        Assert.equal(updated[1].width, 700, { message: "ширина пишется в широкое правило" });
    }

    // --- точные дубликаты склеиваются в один
    {
        const rules: WindowRule[] = [
            { class: "konsole", caption: undefined, tile: false },
            { class: "kfind", caption: undefined, tile: true },
            { class: "konsole", caption: undefined, tile: true },
        ];
        const updated = WindowRules.update(rules, "konsole", true, undefined);
        Assert.equal(updated.length, 2, { message: "дубликаты удаляются" });
        Assert.equal(updated[0].class, "konsole", { message: "остаётся первое вхождение" });
        Assert.equal(updated[1].class, "kfind", { message: "порядок остальных сохраняется" });
    }

    // --- повторное сохранение не растит массив (главное требование)
    {
        let rules: WindowRule[] = [
            { class: "kfind", caption: undefined, tile: true },
        ];
        for (let i = 0; i < 5; i++) {
            rules = WindowRules.update(rules, "konsole", true, 500 + i);
        }
        Assert.equal(rules.length, 2, { message: "повторное сохранение не добавляет дубликаты" });
        Assert.equal(rules[1].width, 504, { message: "последняя ширина сохраняется" });
    }

    // --- перевод в плавающий режим убирает ширину из правила
    {
        let rules: WindowRule[] = [
            { class: "konsole", caption: undefined, tile: true, width: 812 },
        ];
        rules = WindowRules.update(rules, "konsole", false, undefined);
        Assert.equal(rules.length, 1, { message: "правило не дублируется" });
        Assert.equal(rules[0].tile, false, { message: "правило становится плавающим" });
        Assert.assert(!("width" in rules[0]), { message: "поле width удалено, а не равно undefined" });
    }

    // --- escapeClass
    {
        Assert.equal(WindowRules.escapeClass("konsole"), "konsole", { message: "простой класс не меняется" });
        Assert.equal(WindowRules.escapeClass("org.kde.konsole"), "org\\.kde\\.konsole", { message: "точки экранируются" });
        Assert.equal(WindowRules.escapeClass("a+b"), "a\\+b", { message: "плюс экранируется" });
        Assert.equal(WindowRules.escapeClass("foo (bar)"), "foo \\(bar\\)", { message: "скобки экранируются" });
        Assert.equal(WindowRules.escapeClass("a|b"), "a\\|b", { message: "вертикальная черта экранируется" });
    }

    // --- экранированный класс матчится обратно и не матчит другие классы
    {
        const escaped = WindowRules.escapeClass("org.kde.konsole");
        Assert.assert(WindowRules.matchesClass(escaped, "org.kde.konsole"), { message: "экранированный класс матчит себя" });
        Assert.assert(!WindowRules.matchesClass(escaped, "orgxkdekxonsole"), { message: "точки не становятся джокером" });
        Assert.assert(!WindowRules.matchesClass(escaped, "org.kde.konsole2"), { message: "матчинг полный, а не префиксный" });
        Assert.assert(!WindowRules.matchesClass(undefined, "org.kde.konsole"), { message: "правило без класса не считается правилом для класса" });
    }

    // --- serialize: JSON с отступами, читается обратно без потерь
    {
        const rules: WindowRule[] = [
            { class: "konsole", caption: undefined, tile: true, width: 812 },
        ];
        const serialized = WindowRules.serialize(rules);
        Assert.assert(serialized.includes("\n"), { message: "JSON форматируется с отступами" });
        Assert.equal(JSON.stringify(JSON.parse(serialized)), JSON.stringify(rules), { message: "JSON читается обратно" });
    }
});
