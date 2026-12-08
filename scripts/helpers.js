/**
 * scripts/helpers.js — Các hàm tiện ích tạo mã ExtendScript (chuẩn ES3) an toàn cho After Effects.
 *
 * Đảm bảo:
 * 1. Mọi chuỗi trả về đều escape chuẩn JSON (hỗ trợ tiếng Việt, dấu ngoặc kép, xuống dòng).
 * 2. Mọi lệnh thay đổi dữ liệu trong AE luôn đóng `app.endUndoGroup()` trong `finally` (không bao giờ kẹt Undo).
 * 3. Tự khớp số chiều (1D / 2D / 3D / Spatial) khi gán `setTemporalEaseAtKey` thông qua `keyInTemporalEase(k).length`.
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
`;

/**
 * Bọc một đoạn thân mã ExtendScript (ES3) trong IIFE có sẵn helper + try/catch/finally Undo Group
 */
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
 * Escape chuỗi JS để nhúng an toàn vào bên trong literal "..." của mã ExtendScript
 */
export function jsxStr(val) {
    return JSON.stringify(String(val ?? ""));
}
