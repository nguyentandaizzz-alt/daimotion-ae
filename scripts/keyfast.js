/**
 * scripts/keyfast.js — 20 công cụ thao tác nhanh KEYFAST của NguyenDai Motion - AE.
 * Toàn bộ lỗi logic gốc (đảo ngược Ẩn/Hiện, kẹt Undo, lỗi Scale Ease 2D/3D,
 * lỗi Lật Layer đang có keyframe, lỗi xóa nhầm hình vẽ Shape Layer khi Reset...) đã được xử lý triệt để.
 */

import { buildSafeJsx } from "./helpers.js";

/**
 * Tạo JSX dịch chuyển 500px theo trục X hoặc Y về vị trí gốc (Easy Ease 80/80, hỗ trợ cả Separate Dimensions & 3D)
 */
function buildMove500Jsx(undoTitle, labelVi, dx, dy) {
    return buildSafeJsx(
        undoTitle,
        `
        var comp = getActiveComp();
        if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition trước!");

        var sel = comp.selectedLayers;
        if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer trên Timeline!");

        var t1 = comp.time;
        var t2 = t1 + 1;
        var count = 0;

        for (var i = 0; i < sel.length; i++) {
            var tf = sel[i].property("ADBE Transform Group");
            if (!tf) continue;
            var pos = tf.property("ADBE Position");
            if (!pos) continue;

            if (pos.dimensionsSeparated) {
                var targetProp = (${dx} !== 0) ? tf.property("ADBE Position_0") : tf.property("ADBE Position_1");
                var delta = (${dx} !== 0) ? (${dx}) : (${dy});
                if (targetProp) {
                    var origVal = targetProp.valueAtTime(t1, false);
                    targetProp.setValueAtTime(t1, origVal + delta);
                    targetProp.setValueAtTime(t2, origVal);
                    setKeyEaseSafe(targetProp, findKeyAtTime(targetProp, t1, comp.frameDuration), 80, 80);
                    setKeyEaseSafe(targetProp, findKeyAtTime(targetProp, t2, comp.frameDuration), 80, 80);
                    count++;
                }
            } else {
                var orig = pos.valueAtTime(t1, false);
                var startPos = (orig.length > 2)
                    ? [orig[0] + (${dx}), orig[1] + (${dy}), orig[2]]
                    : [orig[0] + (${dx}), orig[1] + (${dy})];

                pos.setValueAtTime(t1, startPos);
                pos.setValueAtTime(t2, orig);
                setKeyEaseSafe(pos, findKeyAtTime(pos, t1, comp.frameDuration), 80, 80);
                setKeyEaseSafe(pos, findKeyAtTime(pos, t2, comp.frameDuration), 80, 80);
                count++;
            }
        }

        return okJson("${labelVi} (Easy 80/80) cho " + count + " layer.");
        `
    );
}

/**
 * Tạo JSX xoay trái (-180°) hoặc xoay phải (+180°) trong 1s (Easy Ease 80/80, hỗ trợ 2D & 3D)
 */
function buildRotate180Jsx(undoTitle, labelVi, deltaDeg) {
    return buildSafeJsx(
        undoTitle,
        `
        var comp = getActiveComp();
        if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition trước!");

        var sel = comp.selectedLayers;
        if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer trên Timeline!");

        var t1 = comp.time;
        var t2 = t1 + 1;
        var count = 0;

        for (var i = 0; i < sel.length; i++) {
            var tf = sel[i].property("ADBE Transform Group");
            if (!tf) continue;

            var rot = tf.property("ADBE Rotate Z");
            if (!rot) rot = tf.property("ADBE Rotation");
            if (!rot) continue;

            var cur = rot.valueAtTime(t1, false);
            if (cur instanceof Array) cur = cur[0];

            rot.setValueAtTime(t1, cur);
            rot.setValueAtTime(t2, cur + (${deltaDeg}));

            setKeyEaseSafe(rot, findKeyAtTime(rot, t1, comp.frameDuration), 80, 80);
            setKeyEaseSafe(rot, findKeyAtTime(rot, t2, comp.frameDuration), 80, 80);
            count++;
        }

        return okJson("${labelVi} cho " + count + " layer.");
        `
    );
}

/**
 * Tạo JSX Trim Paths In (0 -> 100%) hoặc Out (100 -> 0%) cho Shape Layer
 */
function buildTrimPathJsx(isReverse) {
    const startVal = isReverse ? 100 : 0;
    const endVal = isReverse ? 0 : 100;
    const title = isReverse ? "Trim Paths Out (100% → 0%)" : "Trim Paths In (0% → 100%)";

    return buildSafeJsx(
        title,
        `
        var comp = getActiveComp();
        if (!comp) return errJson("Vui lòng chọn 1 Composition có Shape Layer!");

        var sel = comp.selectedLayers;
        if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 Shape Layer!");

        var t1 = comp.time;
        var t2 = t1 + 1;
        var applied = 0;

        for (var i = 0; i < sel.length; i++) {
            var contents = sel[i].property("ADBE Root Vectors Group");
            if (!contents || contents.numProperties === 0) continue;

            var trim = contents.addProperty("ADBE Vector Filter - Trim");
            if (!trim) continue;
            trim.name = "Trim Paths";

            var endProp = trim.property("ADBE Vector Trim End");
            if (!endProp) continue;

            endProp.setValueAtTime(t1, ${startVal});
            endProp.setValueAtTime(t2, ${endVal});

            setKeyEaseSafe(endProp, findKeyAtTime(endProp, t1, comp.frameDuration), 33, 33);
            setKeyEaseSafe(endProp, findKeyAtTime(endProp, t2, comp.frameDuration), 33, 33);
            applied++;
        }

        if (applied === 0) {
            return errJson("Layer đang chọn không phải Shape Layer (hoặc chưa có Vector Contents)!");
        }
        return okJson("Đã thêm ${title} cho " + applied + " Shape Layer.");
        `
    );
}

export const KEYFAST_TOOLS = [
    // --- HÀNG 1: DI CHUYỂN 4 HƯỚNG ---
    {
        id: "kf-up",
        symbol: "▲",
        shortLabel: "Lên",
        title: "Bay Lên (+500px → Gốc)",
        keywords: "len up move dich chuyen tren duoi Lên.jsx",
        buildJsx: () => buildMove500Jsx("DAI MOTION: Bay Lên 500px", "Đã tạo key bay Lên 500px", 0, 500)
    },
    {
        id: "kf-down",
        symbol: "▼",
        shortLabel: "Xuống",
        title: "Bay Xuống (-500px → Gốc)",
        keywords: "xuong down move dich chuyen duoi len Xuống.jsx",
        buildJsx: () => buildMove500Jsx("DAI MOTION: Bay Xuống 500px", "Đã tạo key bay Xuống 500px", 0, -500)
    },
    {
        id: "kf-left",
        symbol: "◀",
        shortLabel: "Trái",
        title: "Qua Trái (+500px → Gốc)",
        keywords: "qua trai left move dich chuyen phai trai Qua trái.jsx",
        buildJsx: () => buildMove500Jsx("DAI MOTION: Qua Trái 500px", "Đã tạo key bay Qua Trái 500px", 500, 0)
    },
    {
        id: "kf-right",
        symbol: "▶",
        shortLabel: "Phải",
        title: "Qua Phải (-500px → Gốc)",
        keywords: "qua phai right move dich chuyen trai phai Qua phải.jsx",
        buildJsx: () => buildMove500Jsx("DAI MOTION: Qua Phải 500px", "Đã tạo key bay Qua Phải 500px", -500, 0)
    },

    // --- HÀNG 2: PHÓNG / THU & HIỆN / ẨN ---
    {
        id: "kf-scale-in",
        symbol: "⤢",
        shortLabel: "Phóng",
        title: "Phóng To (Scale 0% → Hiện tại/100%)",
        keywords: "phong to scale in zoom Phóng to.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Phóng To (0 → Auto 100%)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition trước!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer để phóng to!");

                var t1 = comp.time;
                var t2 = t1 + 1;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var tf = sel[i].property("ADBE Transform Group");
                    var scaleProp = tf ? tf.property("ADBE Scale") : null;
                    if (!scaleProp) continue;

                    var cur = scaleProp.valueAtTime(t1, false);
                    var isZero = (Math.abs(cur[0]) < 0.001 && Math.abs(cur[1]) < 0.001);
                    var is3D = (cur.length === 3);
                    var targetVal = isZero
                        ? (is3D ? [100, 100, 100] : [100, 100])
                        : cur;
                    var zeroVal = is3D ? [0, 0, 0] : [0, 0];

                    scaleProp.setValueAtTime(t1, zeroVal);
                    scaleProp.setValueAtTime(t2, targetVal);

                    setKeyEaseSafe(scaleProp, findKeyAtTime(scaleProp, t1, comp.frameDuration), 80, 80);
                    setKeyEaseSafe(scaleProp, findKeyAtTime(scaleProp, t2, comp.frameDuration), 80, 80);
                    count++;
                }

                return okJson("Đã tạo Scale Phóng To (0% → Đích, Easy 80/80) cho " + count + " layer.");
                `
            )
    },
    {
        id: "kf-scale-out",
        symbol: "⤡",
        shortLabel: "Thu",
        title: "Thu Nhỏ (Scale Hiện tại → 0%)",
        keywords: "thu nho scale out shrink Thu nhỏ.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Thu Nhỏ (Scale → 0%)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition trước!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer để thu nhỏ!");

                var t1 = comp.time;
                var t2 = t1 + 1;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var tf = sel[i].property("ADBE Transform Group");
                    var scaleProp = tf ? tf.property("ADBE Scale") : null;
                    if (!scaleProp) continue;

                    var cur = scaleProp.valueAtTime(t1, false);
                    var is3D = (cur.length === 3);
                    var startVal = (Math.abs(cur[0]) < 0.001 && Math.abs(cur[1]) < 0.001)
                        ? (is3D ? [100, 100, 100] : [100, 100])
                        : cur;
                    var zeroVal = is3D ? [0, 0, 0] : [0, 0];

                    scaleProp.setValueAtTime(t1, startVal);
                    scaleProp.setValueAtTime(t2, zeroVal);

                    setKeyEaseSafe(scaleProp, findKeyAtTime(scaleProp, t1, comp.frameDuration), 80, 80);
                    setKeyEaseSafe(scaleProp, findKeyAtTime(scaleProp, t2, comp.frameDuration), 80, 80);
                    count++;
                }

                return okJson("Đã tạo Scale Thu Nhỏ (→ 0%, Easy 80/80) cho " + count + " layer.");
                `
            )
    },
    {
        id: "kf-opacity-show",
        symbol: "◎",
        shortLabel: "Hiện",
        title: "Hiện Layer (Opacity 0% → 100% trong 1s)",
        keywords: "hien opacity fade in show Hiện.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Hiện Opacity (0 → 100%)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition trước!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                var t1 = comp.time;
                var t2 = t1 + 1;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var tf = sel[i].property("ADBE Transform Group");
                    var op = tf ? tf.property("ADBE Opacity") : null;
                    if (!op) continue;

                    op.setValueAtTime(t1, 0);
                    op.setValueAtTime(t2, 100);
                    count++;
                }

                return okJson("Đã tạo key Hiện Opacity (0% → 100%) cho " + count + " layer.");
                `
            )
    },
    {
        id: "kf-opacity-hide",
        symbol: "⊘",
        shortLabel: "Ẩn",
        title: "Ẩn Layer (Opacity Hiện tại → 0% trong 1s)",
        keywords: "an opacity fade out hide Ẩn.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Ẩn Opacity (→ 0%)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition trước!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                var t1 = comp.time;
                var t2 = t1 + 1;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var tf = sel[i].property("ADBE Transform Group");
                    var op = tf ? tf.property("ADBE Opacity") : null;
                    if (!op) continue;

                    var cur = op.valueAtTime(t1, false);
                    var startOp = (cur <= 0.01) ? 100 : cur;
                    op.setValueAtTime(t1, startOp);
                    op.setValueAtTime(t2, 0);
                    count++;
                }

                return okJson("Đã tạo key Ẩn Opacity (→ 0%) cho " + count + " layer.");
                `
            )
    },

    // --- HÀNG 3: XOAY TRÁI / PHẢI & TRIM PATHS IN / OUT ---
    {
        id: "kf-rot-left",
        symbol: "⟲",
        shortLabel: "Xoay L",
        title: "Xoay Trái -180° (Easy Ease 80/80)",
        keywords: "xoay trai rotate left ccw -180 xoay trái.jsx",
        buildJsx: () => buildRotate180Jsx("DAI MOTION: Xoay Trái -180°", "Đã xoay Trái -180° (Easy 80/80)", -180)
    },
    {
        id: "kf-rot-right",
        symbol: "⟳",
        shortLabel: "Xoay R",
        title: "Xoay Phải +180° (Easy Ease 80/80)",
        keywords: "xoay phai rotate right cw +180 xoay phải.jsx",
        buildJsx: () => buildRotate180Jsx("DAI MOTION: Xoay Phải +180°", "Đã xoay Phải +180° (Easy 80/80)", 180)
    },
    {
        id: "kf-trim-in",
        symbol: "⇤",
        shortLabel: "Trim In",
        title: "Trim Paths In (Shape 0% → 100%)",
        keywords: "trim in shape vector line trim in.jsx",
        buildJsx: () => buildTrimPathJsx(false)
    },
    {
        id: "kf-trim-out",
        symbol: "⇥",
        shortLabel: "Trim Out",
        title: "Trim Paths Out (Shape 100% → 0%)",
        keywords: "trim out reverse shape vector trim OUT.jsx",
        buildJsx: () => buildTrimPathJsx(true)
    },

    // --- HÀNG 4: GIÃN LAYER (STAGGER), RANDOM EASE & ĐẢO TIME ---
    {
        id: "kf-stagger-left",
        symbol: "≡←",
        shortLabel: "Giãn L",
        title: "Giãn dòng Layer từ dưới lên (+3 frame/layer, giữ layer cuối)",
        keywords: "gian trai stagger offset bottom Giản trái.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Giãn Layer Từ Dưới Lên (3f)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length < 2) return errJson("Hãy chọn ít nhất 2 layer để giãn bậc thang!");

                var sorted = [];
                for (var s = 0; s < sel.length; s++) sorted.push(sel[s]);
                sorted.sort(function (a, b) { return a.index - b.index; });

                var frameStep = 3 / comp.frameRate;
                var count = Math.min(sorted.length, 100);

                for (var i = 0; i < count - 1; i++) {
                    try {
                        var offset = (count - 1 - i) * frameStep;
                        sorted[i].startTime += offset;
                    } catch (e) {}
                }

                return okJson("Đã giãn bậc thang (+3f từ dưới lên) cho " + count + " layer.");
                `
            )
    },
    {
        id: "kf-stagger-right",
        symbol: "≡→",
        shortLabel: "Giãn R",
        title: "Giãn dòng Layer từ trên xuống (+3 frame/layer, giữ layer đầu)",
        keywords: "gian phai stagger offset top giãn phải.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Giãn Layer Từ Trên Xuống (3f)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length < 2) return errJson("Hãy chọn ít nhất 2 layer để giãn bậc thang!");

                var sorted = [];
                for (var s = 0; s < sel.length; s++) sorted.push(sel[s]);
                sorted.sort(function (a, b) { return a.index - b.index; });

                var frameStep = 3 / comp.frameRate;
                var count = Math.min(sorted.length, 100);

                for (var i = 1; i < count; i++) {
                    try {
                        sorted[i].startTime += frameStep * i;
                    } catch (e) {}
                }

                return okJson("Đã giãn bậc thang (+3f từ trên xuống) cho " + count + " layer.");
                `
            )
    },
    {
        id: "kf-random-ease",
        symbol: "∿",
        shortLabel: "Curve",
        title: "Random Easy Ease (10 mẫu Curve ngẫu nhiên cho các Keyframe đang chọn)",
        keywords: "copy key curve random easy ease keyframe Copy Key.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Random Easy Ease (10 Patterns)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                function collectAnimatedProps(group, list) {
                    if (!group || !group.numProperties) return;
                    for (var i = 1; i <= group.numProperties; i++) {
                        var p = group.property(i);
                        if (!p) continue;
                        if (p.propertyType === PropertyType.PROPERTY && p.canVaryOverTime && p.numKeys > 0) {
                            list.push(p);
                        } else if (p.numProperties && p.numProperties > 0) {
                            collectAnimatedProps(p, list);
                        }
                    }
                }

                var selectedKeys = [];
                for (var i = 0; i < comp.selectedLayers.length; i++) {
                    var props = [];
                    collectAnimatedProps(comp.selectedLayers[i], props);
                    for (var p = 0; p < props.length; p++) {
                        var prop = props[p];
                        if (prop.selectedKeys && prop.selectedKeys.length > 0) {
                            for (var k = 0; k < prop.selectedKeys.length; k++) {
                                selectedKeys.push({ prop: prop, index: prop.selectedKeys[k] });
                            }
                        }
                    }
                }

                if (selectedKeys.length < 2) {
                    return errJson("Hãy quét chọn ít nhất 2 Keyframe trên Timeline!");
                }

                var patterns = [
                    { easeIn: 33, easeOut: 75 },
                    { easeIn: 80, easeOut: 20 },
                    { easeIn: 10, easeOut: 90 },
                    { easeIn: 90, easeOut: 10 },
                    { easeIn: 50, easeOut: 50 },
                    { easeIn: 70, easeOut: 30 },
                    { easeIn: 25, easeOut: 85 },
                    { easeIn: 0.1, easeOut: 90 },
                    { easeIn: 90, easeOut: 0.1 },
                    { easeIn: 45, easeOut: 65 }
                ];

                for (var j = patterns.length - 1; j > 0; j--) {
                    var rIdx = Math.floor(Math.random() * (j + 1));
                    var tmp = patterns[j];
                    patterns[j] = patterns[rIdx];
                    patterns[rIdx] = tmp;
                }

                for (var m = 0; m < selectedKeys.length; m++) {
                    var pat = patterns[m % patterns.length];
                    setKeyEaseSafe(selectedKeys[m].prop, selectedKeys[m].index, pat.easeIn, pat.easeOut);
                }

                return okJson("Đã gán Random Easy Ease Curve cho " + selectedKeys.length + " keyframe.");
                `
            )
    },
    {
        id: "kf-reverse-time",
        symbol: "⮌",
        shortLabel: "Đảo TG",
        title: "Đảo ngược thời gian Layer (Time-Reverse Layer / Ctrl+Alt+R)",
        keywords: "dao nguoc time reverse layer đảo ngược time.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Reverse Layer Time",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở Composition và chọn layer!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer để đảo ngược thời gian!");

                var cmdId = app.findMenuCommandId("Time-Reverse Layer")
                    || app.findMenuCommandId("Time-Reverse Layers")
                    || 2135;
                app.executeCommand(cmdId);

                return okJson("Đã đảo ngược thời gian (Time-Reverse) cho " + sel.length + " layer.");
                `
            )
    },

    // --- HÀNG 5: XÓA KEY, XÓA EXPRESSION, LẬT LAYER & ULTRA RESET ---
    {
        id: "kf-remove-keys",
        symbol: "✖◆",
        shortLabel: "Xóa Key",
        title: "Xóa toàn bộ Keyframe trong các Layer đang chọn",
        keywords: "xoa key remove clear keyframes Xóa key.jsx",
        variant: "warn",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Xóa Toàn Bộ Keyframe",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer cần xóa Keyframe!");

                var removedKeys = 0;
                function clearKeysRec(group) {
                    if (!group || !group.numProperties) return;
                    for (var i = 1; i <= group.numProperties; i++) {
                        var p = group.property(i);
                        if (!p) continue;
                        if (p.numKeys && p.numKeys > 0) {
                            for (var k = p.numKeys; k >= 1; k--) {
                                try {
                                    p.removeKey(k);
                                    removedKeys++;
                                } catch (eKey) {}
                            }
                        }
                        if (p.numProperties && p.numProperties > 0) {
                            clearKeysRec(p);
                        }
                    }
                }

                for (var l = 0; l < sel.length; l++) {
                    clearKeysRec(sel[l]);
                }

                return okJson("Đã xóa " + removedKeys + " keyframe trên " + sel.length + " layer.");
                `
            )
    },
    {
        id: "kf-remove-expr",
        symbol: "✖ƒ",
        shortLabel: "Xóa Exp",
        title: "Xóa toàn bộ Expression trong các Layer đang chọn",
        keywords: "xoa expression remove tam bo tạm bỏ xóa expssiton.jsx",
        variant: "warn",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Xóa Toàn Bộ Expression",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở Composition và chọn layer!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer cần xóa Expression!");

                var removedExp = 0;
                function clearExpRec(prop) {
                    if (!prop) return;
                    try {
                        if (prop.canSetExpression && (prop.expressionEnabled || (prop.expression && prop.expression.length > 0))) {
                            prop.expression = "";
                            removedExp++;
                        }
                    } catch (eExp) {}

                    if (prop.numProperties && prop.numProperties > 0) {
                        for (var i = 1; i <= prop.numProperties; i++) {
                            clearExpRec(prop.property(i));
                        }
                    }
                }

                for (var l = 0; l < sel.length; l++) {
                    clearExpRec(sel[l]);
                }

                return okJson("Đã gỡ bỏ " + removedExp + " expression trên " + sel.length + " layer.");
                `
            )
    },
    {
        id: "kf-flip-layer",
        symbol: "⇋",
        shortLabel: "Lật",
        title: "Lật Layer (Ngang / Dọc / Cả hai — hỗ trợ cả Layer đang có Keyframe)",
        keywords: "lat layer flip horizontal vertical mirror Lật_Layer.jsx",
        config: {
            title: "Lật Layer (Flip Scale)",
            submitLabel: "Lật Layer ngay",
            fields: [
                {
                    name: "axis",
                    label: "Kiểu lật",
                    type: "select",
                    defaultValue: "h",
                    options: [
                        { value: "h", label: "↔ Lật Ngang (Flip Horizontal)" },
                        { value: "v", label: "↕ Lật Dọc (Flip Vertical)" },
                        { value: "both", label: "⤡ Lật Cả Hai (Flip Both X & Y)" }
                    ]
                }
            ]
        },
        buildJsx: (params = { axis: "h" }) => {
            const flipX = params.axis === "h" || params.axis === "both" ? -1 : 1;
            const flipY = params.axis === "v" || params.axis === "both" ? -1 : 1;
            const modeLabel =
                params.axis === "v" ? "Dọc" : params.axis === "both" ? "Ngang & Dọc" : "Ngang";

            return buildSafeJsx(
                `DAI MOTION: Lật Layer (${modeLabel})`,
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer để lật!");

                var count = 0;
                for (var i = 0; i < sel.length; i++) {
                    var tf = sel[i].property("ADBE Transform Group");
                    var s = tf ? tf.property("ADBE Scale") : null;
                    if (!s) continue;

                    var v = s.valueAtTime(comp.time, false);
                    var nextVal = (v.length > 2)
                        ? [v[0] * (${flipX}), v[1] * (${flipY}), v[2]]
                        : [v[0] * (${flipX}), v[1] * (${flipY})];

                    if (s.numKeys > 0) {
                        s.setValueAtTime(comp.time, nextVal);
                    } else {
                        s.setValue(nextVal);
                    }
                    count++;
                }

                return okJson("Đã lật ${modeLabel} cho " + count + " layer.");
                `
            );
        }
    },
    {
        id: "kf-reset-layer",
        symbol: "↺",
        shortLabel: "Reset",
        title: "Ultra Clean Reset Layer (Về mặc định, xóa Effect/Mask/Key/Expr, giữ nguyên Vector/Source)",
        keywords: "reset layer default clean mac dinh Reset layer.jsx",
        variant: "warn",
        buildJsx: () =>
            buildSafeJsx(
                "DAI MOTION: Ultra Clean Reset Layers",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer cần Reset!");

                function clearKeysAndExpr(prop) {
                    if (!prop) return;
                    try {
                        if (prop.numProperties && prop.numProperties > 0) {
                            for (var j = prop.numProperties; j >= 1; j--) {
                                clearKeysAndExpr(prop.property(j));
                            }
                        } else {
                            if (prop.numKeys && prop.numKeys > 0) {
                                for (var k = prop.numKeys; k >= 1; k--) {
                                    try { prop.removeKey(k); } catch (e1) {}
                                }
                            }
                            try { if (prop.expressionEnabled) prop.expressionEnabled = false; } catch (e2) {}
                            try { if (prop.canSetExpression && prop.expression) prop.expression = ""; } catch (e3) {}
                        }
                    } catch (e) {}
                }

                function removeGroupItems(group) {
                    if (!group || !group.numProperties) return;
                    for (var i = group.numProperties; i >= 1; i--) {
                        try {
                            clearKeysAndExpr(group.property(i));
                            group.property(i).remove();
                        } catch (e) {}
                    }
                }

                // Chỉ xóa các bộ lọc biến dạng Vector (Trim Paths, Repeater, Wiggle...), giữ nguyên hình vẽ Path/Fill/Stroke!
                function cleanVectorModifiers(vecGroup) {
                    if (!vecGroup || !vecGroup.numProperties) return;
                    for (var i = vecGroup.numProperties; i >= 1; i--) {
                        try {
                            var child = vecGroup.property(i);
                            if (!child) continue;
                            if (child.matchName && child.matchName.indexOf("ADBE Vector Filter") === 0) {
                                child.remove();
                            } else if (child.numProperties && child.numProperties > 0) {
                                cleanVectorModifiers(child);
                            }
                        } catch (eVec) {}
                    }
                }

                var resetCount = 0;

                for (var li = 0; li < sel.length; li++) {
                    var layer = sel[li];
                    try {
                        if (layer.locked) layer.locked = false;
                        layer.parent = null;

                        var tf = layer.property("ADBE Transform Group");
                        if (tf) clearKeysAndExpr(tf);

                        removeGroupItems(layer.property("ADBE Effect Parade"));
                        removeGroupItems(layer.property("ADBE Mask Parade"));
                        removeGroupItems(layer.property("ADBE Layer Styles"));

                        // Xóa toàn bộ Marker
                        var mProp = layer.property("ADBE Marker");
                        if (mProp && mProp.numKeys) {
                            for (var mk = mProp.numKeys; mk >= 1; mk--) {
                                try { mProp.removeKey(mk); } catch (eM) {}
                            }
                        }

                        // Tắt 3D & thuộc tính phụ trước khi chuẩn hóa Transform
                        try { if (typeof layer.threeDLayer === "boolean") layer.threeDLayer = false; } catch (e) {}
                        try { if (typeof layer.motionBlur === "boolean") layer.motionBlur = false; } catch (e) {}
                        try { if (typeof layer.frameBlending === "boolean") layer.frameBlending = false; } catch (e) {}
                        try { if (typeof layer.collapseTransformation === "boolean") layer.collapseTransformation = false; } catch (e) {}
                        try { layer.blendingMode = BlendingMode.NORMAL; } catch (e) {}
                        try { layer.enabled = true; } catch (e) {}
                        try { layer.solo = false; } catch (e) {}
                        try { layer.shy = false; } catch (e) {}
                        try { if (layer.timeRemapEnabled) layer.timeRemapEnabled = false; } catch (e) {}
                        try { layer.stretch = 100; } catch (e) {}

                        // Reset Text Animators (nếu là Text Layer)
                        var txtProps = layer.property("ADBE Text Properties");
                        if (txtProps) {
                            removeGroupItems(txtProps.property("ADBE Text Animators"));
                        }

                        // Reset Shape Modifiers & Keyframe nhưng bảo toàn hình vẽ Vector
                        var rootVec = layer.property("ADBE Root Vectors Group");
                        if (rootVec) {
                            cleanVectorModifiers(rootVec);
                            clearKeysAndExpr(rootVec);
                        }

                        // Chuẩn hóa Transform về tâm Comp
                        if (tf) {
                            var pos = tf.property("ADBE Position");
                            if (pos && pos.dimensionsSeparated) {
                                try { pos.dimensionsSeparated = false; } catch (eSep) {}
                            }

                            var ap = tf.property("ADBE Anchor Point");
                            if (ap) {
                                if (txtProps || rootVec) {
                                    try {
                                        var r = layer.sourceRectAtTime(comp.time, false);
                                        ap.setValue([r.left + r.width / 2, r.top + r.height / 2]);
                                    } catch (eAp) {
                                        ap.setValue([0, 0]);
                                    }
                                } else {
                                    var w = (layer.source && layer.source.width) ? layer.source.width : comp.width;
                                    var h = (layer.source && layer.source.height) ? layer.source.height : comp.height;
                                    try { ap.setValue([w / 2, h / 2]); } catch (eAp2) {}
                                }
                            }

                            if (pos) {
                                try { pos.setValue([comp.width / 2, comp.height / 2]); } catch (ePos) {}
                            }
                            var scl = tf.property("ADBE Scale");
                            if (scl) {
                                try { scl.setValue([100, 100]); } catch (eScl) {}
                            }
                            var op = tf.property("ADBE Opacity");
                            if (op) {
                                try { op.setValue(100); } catch (eOp) {}
                            }
                            var rotZ = tf.property("ADBE Rotate Z") || tf.property("ADBE Rotation");
                            if (rotZ) {
                                try { rotZ.setValue(0); } catch (eRot) {}
                            }
                        }

                        resetCount++;
                    } catch (eLayer) {}
                }

                return okJson("Đã Ultra Clean Reset cho " + resetCount + " layer về trạng thái chuẩn.");
                `
            )
    }
];
