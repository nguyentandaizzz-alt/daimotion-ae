/**
 * scripts/helpers.js — Các hàm tiện ích tạo mã ExtendScript (chuẩn ES3) an toàn cho After Effects.
 */

export const JSX_CORE_HELPERS = `
function escJson(val) {
    if (val === null || val === undefined) return "";
    return String(val)
        .replace(/\\\\/g, "\\\\\\\\")
        .replace(/"/g, '\\\\"')
        .replace(/\\r/g, "\\\\r")
        .replace(/\\n/g, "\\\\n")
        .replace(/\\t/g, "\\\\t");
}

function okJson(msg, extraJson) {
    return '{"ok":true,"message":"' + escJson(msg) + '"' + (extraJson ? ',' + extraJson : '') + '}';
}

function errJson(msg) {
    return '{"ok":false,"error":"' + escJson(msg) + '"}';
}

function getActiveComp() {
    if (!app.project) return null;
    var item = app.project.activeItem;
    return (item && (item instanceof CompItem)) ? item : null;
}

function findKeyAtTime(prop, t, frameDur) {
    var eps = (frameDur || 0.04) * 0.5;
    for (var k = 1; k <= prop.numKeys; k++) {
        if (Math.abs(prop.keyTime(k) - t) <= eps) return k;
    }
    return prop.nearestKeyIndex(t);
}

function setKeyEaseSafe(prop, keyIndex, inInf, outInf) {
    if (!prop || keyIndex < 1 || keyIndex > prop.numKeys) return;
    try {
        var infIn = Math.max(0.1, Math.min(100, inInf));
        var infOut = Math.max(0.1, Math.min(100, outInf));
        prop.setInterpolationTypeAtKey(keyIndex, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        var dim = prop.keyInTemporalEase(keyIndex).length || 1;
        var inArr = [];
        var outArr = [];
        for (var d = 0; d < dim; d++) {
            inArr.push(new KeyframeEase(0, infIn));
            outArr.push(new KeyframeEase(0, infOut));
        }
        prop.setTemporalEaseAtKey(keyIndex, inArr, outArr);
    } catch (eEase) {}
}

function parseNum(str, fallback) {
    if (str === null || str === undefined) return fallback;
    var cleaned = String(str).replace(/[^0-9.\\-]/g, "");
    var n = parseFloat(cleaned);
    return isNaN(n) ? fallback : n;
}
`;

export function buildSafeJsx(undoTitle, bodyEs3Code) {
    const safeUndo = undoTitle ? String(undoTitle).replace(/\\/g, "\\\\").replace(/"/g, '\\"') : "";
    return `(function () {
${JSX_CORE_HELPERS}
    var __undoOpened = false;
    try {
        ${safeUndo ? `app.beginUndoGroup("${safeUndo}"); __undoOpened = true;` : ""}
        ${bodyEs3Code}
    } catch (__err) {
        return errJson("Lỗi ExtendScript (dòng " + (__err.line || "?") + "): " + __err.toString());
    } finally {
        if (__undoOpened) {
            try { app.endUndoGroup(); } catch (__eUndo) {}
        }
    }
})();`;
}

/**
 * Tạo & quản lý cửa sổ ScriptUI nổi (new Window("palette", ...)) trên Windows / macOS AE 2026:
 * - Tự ghi nhớ vị trí kéo thả trên màn hình và giữ mở liên tục sau khi bấm Chạy.
 * - Dùng `win.hide()` khi bấm Đóng để tương thích hoàn toàn với CEP trên Windows.
 */
export function buildFloatingPaletteJsx(paletteKey, windowTitle, builderEs3Code) {
    const safeKey = JSON.stringify(String(paletteKey));
    const safeTitle = JSON.stringify(String(windowTitle));

    return `(function () {
${JSX_CORE_HELPERS}
    try {
        if (!$.global.__QUICKFORM_PALETTES) {
            $.global.__QUICKFORM_PALETTES = {};
        }

        var existingWin = $.global.__QUICKFORM_PALETTES[${safeKey}];
        if (existingWin) {
            try {
                existingWin.show();
                existingWin.active = true;
                return okJson("Đã hiển thị bảng Setting: " + ${safeTitle});
            } catch (eReuse) {
                $.global.__QUICKFORM_PALETTES[${safeKey}] = null;
            }
        }

        var win = new Window("palette", ${safeTitle}, undefined, { resizeable: false });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.margins = 16;
        win.spacing = 10;

        $.global.__QUICKFORM_PALETTES[${safeKey}] = win;
        win.onClose = function () {
            $.global.__QUICKFORM_PALETTES[${safeKey}] = null;
            return true;
        };

        function closePalette() {
            try { win.hide(); } catch (eH) {}
        }

        function addInputRow(parent, labelText, defaultText, labelWidth, inputChars) {
            var row = parent.add("group");
            row.orientation = "row";
            row.alignChildren = ["left", "center"];
            row.spacing = 8;
            var lbl = row.add("statictext", undefined, labelText);
            lbl.preferredSize.width = labelWidth || 155;
            var edt = row.add("edittext", undefined, String(defaultText));
            edt.characters = inputChars || 10;
            return edt;
        }

        function runWithUndo(undoName, fn) {
            var opened = false;
            try {
                app.beginUndoGroup(undoName);
                opened = true;
                fn();
            } catch (err) {
                alert("Lỗi: " + err.toString());
            } finally {
                if (opened) {
                    try { app.endUndoGroup(); } catch (eU) {}
                }
            }
        }

        ${builderEs3Code}

        win.layout.layout(true);
        win.center();
        win.show();
        win.active = true;

        return okJson("Đã mở bảng Setting nổi: " + ${safeTitle});
    } catch (__err) {
        return errJson("Không mở được bảng Setting (dòng " + (__err.line || "?") + "): " + __err.toString());
    }
})();`;
}

export function jsxStr(val) {
    return JSON.stringify(String(val ?? ""));
}
