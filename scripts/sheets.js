/**
 * scripts/sheets.js — Toàn bộ công cụ thuộc Sheet 1, Sheet 2 và Sheet 3 của NguyenDai Motion - AE,
 * kèm 2 công cụ kiểm tra kết nối (Info Comp & Text Test).
 *
 * Tất cả các công cụ có bảng Setting thông số (Mask hướng, Chóp 'T', Bounce Key End, RUN Layer,
 * Double Comp, Dài Comp, Đồng hồ, Đếm số, Crop Full) đều mở bằng cửa sổ ScriptUI nổi độc lập
 * (`new Window("palette", ...)`) ngoài Dock Panel và LUÔN GIỮ MỞ sau khi bấm Chạy giống bản Local.
 */

import { buildSafeJsx, buildFloatingPaletteJsx } from "./helpers.js?v=3.3.0";

// ============================================================================
// SHEET 1: MOTION, MASK, 3D & AUDIO (9 TOOLS)
// ============================================================================
export const SHEET_1_TOOLS = [
    {
        id: "s1-scale-loop",
        title: "Scale Loop",
        tooltip: "Dao động Scale 100% ↔ 105% liên tục (tương thích 2D & 3D)",
        keywords: "scale loop out dao dong 5. Scale LoopOut.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Scale Oscillation 100-105%",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở hoặc chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                var expr =
                    "var minScale = 100;\\n" +
                    "var maxScale = 105;\\n" +
                    "var mySpeed = 1;\\n" +
                    "var amp = (maxScale - minScale) / 2;\\n" +
                    "var mid = (maxScale + minScale) / 2;\\n" +
                    "var s = mid + amp * Math.sin(time * mySpeed * Math.PI * 2);\\n" +
                    "(value.length === 3) ? [s, s, s] : [s, s];";

                var count = 0;
                for (var i = 0; i < sel.length; i++) {
                    var tf = sel[i].property("ADBE Transform Group");
                    var sc = tf ? tf.property("ADBE Scale") : null;
                    if (sc && sc.canSetExpression) {
                        sc.expression = expr;
                        count++;
                    }
                }

                return okJson("Đã gán Scale Loop (100% ↔ 105%) cho " + count + " layer.");
                `
            )
    },
    {
        id: "s1-mask-dir",
        title: "Mask hướng",
        tooltip: "Mở bảng Mask 4 Hướng nổi (hỗ trợ cả Ảnh, Precomp, Text & Shape — cửa sổ luôn giữ mở)",
        keywords: "mask 4 huong wipe reveal mask_4huong.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "mask_4huong",
                "Mask Direction Panel — QUICK FORM SUITE",
                `
                var rowDir = win.add("group");
                rowDir.orientation = "row";
                rowDir.alignChildren = ["left", "center"];
                rowDir.spacing = 8;
                var lblDir = rowDir.add("statictext", undefined, "Hướng mở Mask:");
                lblDir.preferredSize.width = 115;
                var dropDir = rowDir.add("dropdownlist", undefined, [
                    "Trái → Phải",
                    "Phải → Trái",
                    "Trên → Dưới",
                    "Dưới → Trên"
                ]);
                dropDir.selection = 0;
                dropDir.preferredSize.width = 140;

                var timeInput = addInputRow(win, "Thời gian mở (giây):", "2", 115, 10);
                var featherInput = addInputRow(win, "Độ mềm (Feather px):", "10", 115, 10);

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.alignment = "fill";
                btnRow.spacing = 8;
                var btnApply = btnRow.add("button", undefined, "Tạo Mask cho Layer(s)");
                btnApply.preferredSize = [180, 28];
                var btnClose = btnRow.add("button", undefined, "Đóng");
                btnClose.preferredSize = [70, 28];

                var statusLbl = win.add("statictext", undefined, "Sẵn sàng (cửa sổ giữ mở để dùng liên tục).");

                btnClose.onClick = function () { closePalette(); };

                btnApply.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Vui lòng chọn một Composition!");
                        return;
                    }
                    var sel = comp.selectedLayers;
                    if (!sel || sel.length === 0) {
                        alert("⚠️ Hãy chọn ít nhất 1 layer trên Timeline!");
                        return;
                    }

                    var dur = Math.max(0.05, parseNum(timeInput.text, 2));
                    var featherVal = Math.max(0, parseNum(featherInput.text, 10));
                    var dir = dropDir.selection ? dropDir.selection.index : 0;

                    runWithUndo("QUICK FORM SUITE: Tạo Mask 4 Hướng", function () {
                        var count = 0;
                        for (var l = 0; l < sel.length; l++) {
                            var layer = sel[l];
                            try {
                                var maskGroup = layer.property("ADBE Mask Parade");
                                if (!maskGroup) continue;

                                var x0 = 0, y0 = 0, x1 = layer.width, y1 = layer.height;
                                if ((layer instanceof TextLayer) || (layer instanceof ShapeLayer)) {
                                    var r = layer.sourceRectAtTime(comp.time, false);
                                    var pad = Math.max(12, featherVal);
                                    x0 = r.left - pad;
                                    y0 = r.top - pad;
                                    x1 = r.left + r.width + pad;
                                    y1 = r.top + r.height + pad;
                                }

                                var mask = maskGroup.addProperty("ADBE Mask Atom");
                                mask.property("ADBE Mask Feather").setValue([featherVal, featherVal]);

                                var fullShape = new Shape();
                                fullShape.vertices = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
                                fullShape.closed = true;

                                var startShape = new Shape();
                                startShape.closed = true;
                                if (dir === 0) {
                                    startShape.vertices = [[x0, y0], [x0, y0], [x0, y1], [x0, y1]];
                                } else if (dir === 1) {
                                    startShape.vertices = [[x1, y0], [x1, y0], [x1, y1], [x1, y1]];
                                } else if (dir === 2) {
                                    startShape.vertices = [[x0, y0], [x1, y0], [x1, y0], [x0, y0]];
                                } else {
                                    startShape.vertices = [[x0, y1], [x1, y1], [x1, y1], [x0, y1]];
                                }

                                var maskPath = mask.property("ADBE Mask Shape");
                                var t1 = comp.time;
                                var t2 = t1 + dur;

                                maskPath.setValueAtTime(t1, startShape);
                                maskPath.setValueAtTime(t2, fullShape);

                                setKeyEaseSafe(maskPath, findKeyAtTime(maskPath, t1, comp.frameDuration), 75, 75);
                                setKeyEaseSafe(maskPath, findKeyAtTime(maskPath, t2, comp.frameDuration), 75, 75);
                                count++;
                            } catch (eMask) {}
                        }

                        if (count === 0) {
                            alert("⚠️ Không thể tạo Mask trên loại layer đang chọn (Null/Audio/Camera)!");
                        } else {
                            statusLbl.text = "✅ Đã tạo Mask (" + dur + "s) cho " + count + " layer.";
                        }
                    });
                };
                `
            )
    },
    {
        id: "s1-3d-all",
        title: "3D Layer",
        tooltip: "Bật 3D cho toàn bộ Layer trong Comp hiện tại và tất cả Precomp con",
        keywords: "3d full comp precomp layer 3D_full_Comp.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Enable 3D All Layers & Precomps",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Hãy chọn một Composition trước khi chạy!");

                var visited = {};
                var layerCount = 0;
                var compCount = 0;

                function enable3DRec(c) {
                    if (!c || !(c instanceof CompItem) || visited[c.id]) return;
                    visited[c.id] = true;
                    compCount++;

                    for (var i = 1; i <= c.numLayers; i++) {
                        var ly = c.layer(i);
                        try {
                            if (ly.threeDLayer !== undefined && ly.threeDLayer === false) {
                                ly.threeDLayer = true;
                                layerCount++;
                            }
                        } catch (e1) {}

                        try {
                            if (ly.source && (ly.source instanceof CompItem)) {
                                enable3DRec(ly.source);
                            }
                        } catch (e2) {}
                    }
                }

                enable3DRec(comp);
                return okJson("Đã bật 3D cho " + layerCount + " layer trên " + compCount + " Comp/Precomp.");
                `
            )
    },
    {
        id: "s1-crop-fit-comp",
        title: "Fit New Comp",
        tooltip: "Tách từng Layer đang chọn ra Comp mới có kích thước vừa khít Layer",
        keywords: "fit new comp crop layer auto crop cpmp.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Auto Crop Selected Layers to New Comp",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Hãy mở một Composition trước!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer trước khi Fit New Comp!");

                var created = 0;
                var parentFolder = comp.parentFolder;

                for (var i = 0; i < sel.length; i++) {
                    var layer = sel[i];
                    var w = 100, h = 100;
                    var isRectLayer = (layer instanceof TextLayer) || (layer instanceof ShapeLayer);
                    var rect = null;

                    if (!isRectLayer && (layer instanceof AVLayer)) {
                        if (layer.source && layer.source.width && layer.source.height) {
                            w = layer.source.width;
                            h = layer.source.height;
                        } else if (layer.width && layer.height) {
                            w = layer.width;
                            h = layer.height;
                        }
                    } else {
                        try {
                            rect = layer.sourceRectAtTime(comp.time, false);
                            w = rect.width > 4 ? Math.ceil(rect.width) : 100;
                            h = rect.height > 4 ? Math.ceil(rect.height) : 100;
                        } catch (eR) {
                            w = layer.width > 4 ? layer.width : 100;
                            h = layer.height > 4 ? layer.height : 100;
                        }
                    }

                    var compW = Math.max(4, Math.round(w));
                    var compH = Math.max(4, Math.round(h));
                    var newName = comp.name + "_CROP_" + layer.name;

                    var newComp = (parentFolder && parentFolder !== app.project.rootFolder)
                        ? parentFolder.items.addComp(newName, compW, compH, comp.pixelAspect, comp.duration, comp.frameRate)
                        : app.project.items.addComp(newName, compW, compH, comp.pixelAspect, comp.duration, comp.frameRate);

                    layer.copyToComp(newComp);
                    var newLayer = newComp.layer(1);
                    var tf = newLayer.property("ADBE Transform Group");

                    if (tf) {
                        if (rect) {
                            var ap = tf.property("ADBE Anchor Point");
                            if (ap) ap.setValue([rect.left + rect.width / 2, rect.top + rect.height / 2]);
                        }
                        var pos = tf.property("ADBE Position");
                        if (pos) pos.setValue([compW / 2, compH / 2]);
                    }
                    created++;
                }

                return okJson("Đã tạo " + created + " Comp vừa khít Layer trong Project Panel.");
                `
            )
    },
    {
        id: "s1-fade-in-audio",
        title: "In Audio",
        tooltip: "Fade In âm thanh từ -45dB lên mức chuẩn trong 1 giây tại Playhead",
        keywords: "in audio fade am thanh tang Fade In Audio.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Fade In Audio (-45dB → 0dB)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn 1 Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer có âm thanh (Audio)!");

                var fadeTime = 1;
                var fadeDB = -45;
                var t1 = comp.time;
                var t2 = t1 + fadeTime;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var layer = sel[i];
                    if (!layer.hasAudio) continue;
                    var audioGrp = layer.property("ADBE Audio Group");
                    var audio = audioGrp ? audioGrp.property("ADBE Audio Levels") : null;
                    if (!audio) continue;

                    var cur = audio.valueAtTime(t1, false);
                    var targetLevel = (cur[0] <= -40 && cur[1] <= -40) ? [0, 0] : cur;

                    audio.setValueAtTime(t1, [fadeDB, fadeDB]);
                    audio.setValueAtTime(t2, targetLevel);
                    count++;
                }

                if (count === 0) return errJson("Layer đang chọn không có kênh Audio!");
                return okJson("Đã tạo Fade In Audio (-45dB → chuẩn, 1s) cho " + count + " layer.");
                `
            )
    },
    {
        id: "s1-fade-out-audio",
        title: "Out Audio",
        tooltip: "Fade Out âm thanh từ mức hiện tại giảm về -45dB trong 1 giây tại Playhead",
        keywords: "out audio fade am thanh giam tat Fade Out Audio.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Fade Out Audio (→ -45dB)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn 1 Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer có âm thanh (Audio)!");

                var fadeTime = 1;
                var fadeDB = -45;
                var t1 = comp.time;
                var t2 = t1 + fadeTime;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var layer = sel[i];
                    if (!layer.hasAudio) continue;
                    var audioGrp = layer.property("ADBE Audio Group");
                    var audio = audioGrp ? audioGrp.property("ADBE Audio Levels") : null;
                    if (!audio) continue;

                    var cur = audio.valueAtTime(t1, false);
                    var startLevel = (cur[0] <= -40 && cur[1] <= -40) ? [0, 0] : cur;

                    audio.setValueAtTime(t1, startLevel);
                    audio.setValueAtTime(t2, [fadeDB, fadeDB]);
                    count++;
                }

                if (count === 0) return errJson("Layer đang chọn không có kênh Audio!");
                return okJson("Đã tạo Fade Out Audio (→ -45dB, 1s) cho " + count + " layer.");
                `
            )
    },
    {
        id: "s1-opacity-blink",
        title: "Chóp 'T'",
        tooltip: "Mở bảng Opacity Blink Controller nổi (tùy chỉnh liên tục ngoài Dock Panel)",
        keywords: "chop t opacity blink nhap nhay OPACITY Chóp tắt.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "opacity_blink",
                "Opacity Blink Controller — QUICK FORM SUITE",
                `
                var fadeInput = addInputRow(win, "Fade Time (giây):", "0.3", 130, 8);
                var pauseInput = addInputRow(win, "Pause Time (giây):", "0.2", 130, 8);
                var lowInput = addInputRow(win, "Low Opacity (%):", "20", 130, 8);
                var highInput = addInputRow(win, "High Opacity (%):", "100", 130, 8);

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var applyBtn = btnRow.add("button", undefined, "Apply Chớp Tắt");
                applyBtn.preferredSize = [150, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [70, 28];

                var statusLbl = win.add("statictext", undefined, "Sẵn sàng.");

                closeBtn.onClick = function () { closePalette(); };

                applyBtn.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Vui lòng mở một Composition!");
                        return;
                    }
                    var sel = comp.selectedLayers;
                    if (!sel || sel.length === 0) {
                        alert("⚠️ Hãy chọn ít nhất 1 layer trên Timeline!");
                        return;
                    }

                    var fade = Math.max(0.01, parseNum(fadeInput.text, 0.3));
                    var pause = Math.max(0, parseNum(pauseInput.text, 0.2));
                    var low = Math.max(0, Math.min(100, parseNum(lowInput.text, 20)));
                    var high = Math.max(0, Math.min(100, parseNum(highInput.text, 100)));

                    var expr =
                        "var fade = " + fade + ";\\n" +
                        "var pause = " + pause + ";\\n" +
                        "var low = " + low + ";\\n" +
                        "var high = " + high + ";\\n" +
                        "var cycle = fade * 2 + pause * 2;\\n" +
                        "var t = (time - inPoint) % cycle;\\n" +
                        "if (t < 0) t += cycle;\\n" +
                        "if (t < fade) {\\n" +
                        "  linear(t, 0, fade, low, high);\\n" +
                        "} else if (t < fade + pause) {\\n" +
                        "  high;\\n" +
                        "} else if (t < fade * 2 + pause) {\\n" +
                        "  linear(t, fade + pause, fade * 2 + pause, high, low);\\n" +
                        "} else {\\n" +
                        "  low;\\n" +
                        "}";

                    runWithUndo("QUICK FORM SUITE: Opacity Blink", function () {
                        var count = 0;
                        for (var i = 0; i < sel.length; i++) {
                            var tf = sel[i].property("ADBE Transform Group");
                            var op = tf ? tf.property("ADBE Opacity") : null;
                            if (op && op.canSetExpression) {
                                op.expression = expr;
                                count++;
                            }
                        }
                        statusLbl.text = "✅ Đã gán Chớp Tắt (" + low + "% ↔ " + high + "%) cho " + count + " layer.";
                    });
                };
                `
            )
    },
    {
        id: "s1-super-r",
        title: "Super 'R'",
        tooltip: "Tạo Marker tại Playhead + Phóng nảy 112% kèm Xoay tít 12 vòng tại tâm (có Motion Blur)",
        keywords: "super r phong to xoay tai tam spin marker phong to xoay tại tâm.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Super R (Marker + Spring Scale + Fast Spin)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                if (comp.motionBlur !== undefined) comp.motionBlur = true;

                var scaleExpr =
                    "var base = 100;\\n" +
                    "var peak = 112;\\n" +
                    "var duration = 1;\\n" +
                    "var s = base;\\n" +
                    "if (thisLayer.marker.numKeys > 0) {\\n" +
                    "  for (var i = 1; i <= thisLayer.marker.numKeys; i++) {\\n" +
                    "    var t = time - thisLayer.marker.key(i).time;\\n" +
                    "    if (t >= 0 && t <= duration) {\\n" +
                    "      s = base + (peak - base) * Math.sin((t / duration) * Math.PI);\\n" +
                    "      break;\\n" +
                    "    }\\n" +
                    "  }\\n" +
                    "}\\n" +
                    "(value.length === 3) ? [s, s, value[2]] : [s, s];";

                var rotExpr =
                    "var duration = 0.5;\\n" +
                    "var revolutions = 12;\\n" +
                    "var rot = 0;\\n" +
                    "if (thisLayer.marker.numKeys > 0) {\\n" +
                    "  for (var i = 1; i <= thisLayer.marker.numKeys; i++) {\\n" +
                    "    var t = time - thisLayer.marker.key(i).time;\\n" +
                    "    if (t >= 0 && t <= duration) {\\n" +
                    "      rot = -360 * revolutions * (t / duration);\\n" +
                    "      break;\\n" +
                    "    }\\n" +
                    "  }\\n" +
                    "}\\n" +
                    "value + rot;";

                var count = 0;
                for (var i = 0; i < sel.length; i++) {
                    var layer = sel[i];
                    if (layer.motionBlur !== undefined) layer.motionBlur = true;
                    layer.marker.setValueAtTime(comp.time, new MarkerValue("auto"));

                    var tf = layer.property("ADBE Transform Group");
                    if (!tf) continue;

                    var sc = tf.property("ADBE Scale");
                    if (sc && sc.canSetExpression) sc.expression = scaleExpr;

                    var rz = tf.property("ADBE Rotate Z") || tf.property("ADBE Rotation");
                    if (rz && rz.canSetExpression) rz.expression = rotExpr;
                    count++;
                }

                return okJson("Đã gán Super 'R' (Marker xoay tâm + nảy Scale) cho " + count + " layer.");
                `
            )
    },
    {
        id: "s1-run-comp",
        title: "Run Comp",
        tooltip: "Tạo Null 'Shake Controller' có sẵn 3 Slider (Frequency, Amplitude, Duration) + Marker rung & phóng 105%",
        keywords: "run comp lac shake wiggle controller null Run Compostion.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Create Comp Shake Controller",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở một Composition!");

                var nullLayer = comp.layers.addNull();
                nullLayer.name = "Shake Controller";
                nullLayer.label = 1;

                var fx = nullLayer.property("ADBE Effect Parade");
                var freqSlider = fx.addProperty("ADBE Slider Control");
                freqSlider.name = "Frequency";
                freqSlider.property("ADBE Slider Control-0001").setValue(20);

                var ampSlider = fx.addProperty("ADBE Slider Control");
                ampSlider.name = "Amplitude";
                ampSlider.property("ADBE Slider Control-0001").setValue(20);

                var durSlider = fx.addProperty("ADBE Slider Control");
                durSlider.name = "Duration";
                durSlider.property("ADBE Slider Control-0001").setValue(0.5);

                nullLayer.property("ADBE Marker").setValueAtTime(comp.time, new MarkerValue("Rung"));

                var wiggleExpr =
                    "var freq = effect('Frequency')('Slider');\\n" +
                    "var amp = effect('Amplitude')('Slider');\\n" +
                    "var dur = effect('Duration')('Slider');\\n" +
                    "var m = thisLayer.marker;\\n" +
                    "var impactTime = -9999;\\n" +
                    "if (m.numKeys > 0) {\\n" +
                    "  var n = m.nearestKey(time).index;\\n" +
                    "  if (m.key(n).time > time) n--;\\n" +
                    "  if (n > 0) impactTime = m.key(n).time;\\n" +
                    "}\\n" +
                    "var t = time - impactTime;\\n" +
                    "(t >= 0 && t < dur) ? wiggle(freq, amp) : value;";

                var scaleExpr =
                    "var dur = effect('Duration')('Slider');\\n" +
                    "var m = thisLayer.marker;\\n" +
                    "var impactTime = -9999;\\n" +
                    "if (m.numKeys > 0) {\\n" +
                    "  var n = m.nearestKey(time).index;\\n" +
                    "  if (m.key(n).time > time) n--;\\n" +
                    "  if (n > 0) impactTime = m.key(n).time;\\n" +
                    "}\\n" +
                    "var t = time - impactTime;\\n" +
                    "(t >= 0 && t < dur) ? [105, 105] : [100, 100];";

                var tf = nullLayer.property("ADBE Transform Group");
                tf.property("ADBE Position").expression = wiggleExpr;
                tf.property("ADBE Scale").expression = scaleExpr;

                for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
                nullLayer.selected = true;

                return okJson("Đã tạo Null 'Shake Controller' tại Playhead (Parent các layer vào Null này để rung toàn Comp).");
                `
            )
    }
];

// ============================================================================
// SHEET 2: VFX, TEXT ANIMATION & COMP MANAGEMENT (8 TOOLS)
// ============================================================================
export const SHEET_2_TOOLS = [
    {
        id: "s2-alarm-shake",
        title: "Rung chuông",
        tooltip: "Tự động rải Marker mỗi 5 giây: phóng nhẹ 105% kèm lắc chuông tắt dần trong 1s",
        keywords: "rung chuong alarm xoay rung 5s Xoay rung 5s.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Alarm Loop 5s (Scale + Shake)",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Hãy mở Comp và chọn Layer!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                var markerInterval = 5;
                var effectDur = 1.0;
                var scalePeak = 1.05;
                var rotAmp = 10;

                var scaleExp =
                    "var effectDur = " + effectDur + ";\\n" +
                    "var upT = 1.0;\\n" +
                    "var peak = " + scalePeak + ";\\n" +
                    "var m = thisLayer.marker;\\n" +
                    "if (m.numKeys > 0) {\\n" +
                    "  var n = m.nearestKey(time).index;\\n" +
                    "  if (m.key(n).time > time) n--;\\n" +
                    "  if (n > 0) {\\n" +
                    "    var dt = time - m.key(n).time;\\n" +
                    "    if (dt >= 0 && dt < effectDur) {\\n" +
                    "      var s = (dt <= upT) ? ease(dt, 0, upT, 1, peak) : 1;\\n" +
                    "      value * s;\\n" +
                    "    } else value;\\n" +
                    "  } else value;\\n" +
                    "} else value;";

                var rotExp =
                    "var effectDur = " + effectDur + ";\\n" +
                    "var upT = 1.0;\\n" +
                    "var amp = " + rotAmp + ";\\n" +
                    "var freq = 20;\\n" +
                    "var m = thisLayer.marker;\\n" +
                    "if (m.numKeys > 0) {\\n" +
                    "  var n = m.nearestKey(time).index;\\n" +
                    "  if (m.key(n).time > time) n--;\\n" +
                    "  if (n > 0) {\\n" +
                    "    var dt = time - m.key(n).time;\\n" +
                    "    if (dt >= 0 && dt <= upT) {\\n" +
                    "      var decay = 1 - (dt / upT);\\n" +
                    "      value + Math.sin(dt * freq * 2 * Math.PI) * amp * decay;\\n" +
                    "    } else value;\\n" +
                    "  } else value;\\n" +
                    "} else value;";

                var total = 0;
                for (var i = 0; i < sel.length; i++) {
                    var layer = sel[i];
                    var markerProp = layer.property("ADBE Marker");
                    if (markerProp) {
                        while (markerProp.numKeys > 0) markerProp.removeKey(1);
                        for (var t = layer.inPoint; t <= comp.duration; t += markerInterval) {
                            markerProp.setValueAtTime(Math.max(0, t), new MarkerValue("alarm"));
                        }
                    }

                    var tf = layer.property("ADBE Transform Group");
                    if (!tf) continue;

                    var sc = tf.property("ADBE Scale");
                    if (sc && sc.canSetExpression) sc.expression = scaleExp;

                    var rz = tf.property("ADBE Rotate Z") || tf.property("ADBE Rotation");
                    if (rz && rz.canSetExpression) rz.expression = rotExp;
                    total++;
                }

                return okJson("Đã gán hiệu ứng Rung Chuông (lặp mỗi 5s) cho " + total + " layer.");
                `
            )
    },
    {
        id: "s2-glitch-in",
        title: "In Glitch 'T'",
        tooltip: "Hiệu ứng xuất hiện chớp Glitch Opacity trong 1s đầu của Layer (điều chỉnh bằng Marker)",
        keywords: "in glict glitch opacity xuat hien 1. Xuất Hiện Glict Opacity.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Glitch Blink Appear",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng chọn một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                var expr =
                    "var freq = 25;\\n" +
                    "var endT = (marker.numKeys > 0) ? marker.key(1).time : (inPoint + 1);\\n" +
                    "if (time >= inPoint && time < endT) {\\n" +
                    "  (Math.sin(time * freq * Math.PI * 2) > 0) ? 100 : 0;\\n" +
                    "} else {\\n" +
                    "  100;\\n" +
                    "}";

                var count = 0;
                for (var i = 0; i < sel.length; i++) {
                    var lyr = sel[i];
                    var tf = lyr.property("ADBE Transform Group");
                    var op = tf ? tf.property("ADBE Opacity") : null;
                    if (!op || !op.canSetExpression) continue;

                    if (lyr.marker.numKeys === 0) {
                        lyr.marker.setValueAtTime(lyr.inPoint + 1, new MarkerValue("Glitch End"));
                    }
                    op.expression = expr;
                    count++;
                }

                return okJson("Đã gán Glitch Opacity xuất hiện (kéo Marker 'Glitch End' để chỉnh độ dài) cho " + count + " layer.");
                `
            )
    },
    {
        id: "s2-light-sweep",
        title: "Light Sweep",
        tooltip: "Thêm hiệu ứng CC Light Sweep tự động quét sáng bóng bẩy từ Trái sang Phải toàn Layer",
        keywords: "cc light sweep anh sang quet 2. CC Light Sweep.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Add CC Light Sweep Full Range",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer để thêm Light Sweep!");

                var expr =
                    "var dur = 5;\\n" +
                    "var pause = 2;\\n" +
                    "var cycle = dur + pause;\\n" +
                    "var r = thisLayer.sourceRectAtTime(time, false);\\n" +
                    "var p1 = toComp([r.left - r.width * 0.75, r.top + r.height / 2]);\\n" +
                    "var p2 = toComp([r.left + r.width * 2.25, r.top + r.height / 2]);\\n" +
                    "var t = (time - inPoint) % cycle;\\n" +
                    "if (t < 0) t += cycle;\\n" +
                    "if (t < dur) {\\n" +
                    "  var prog = t / dur;\\n" +
                    "  [p1[0] + (p2[0] - p1[0]) * prog, p1[1]];\\n" +
                    "} else {\\n" +
                    "  [p2[0], p1[1]];\\n" +
                    "}";

                var applied = 0;
                for (var i = 0; i < sel.length; i++) {
                    var lyr = sel[i];
                    var parade = lyr.property("ADBE Effect Parade");
                    if (!parade) continue;

                    var eff = null;
                    try {
                        eff = parade.addProperty("CC Light Sweep");
                    } catch (eAdd) {}
                    if (!eff) continue;

                    var center = eff.property("Center");
                    if (center && center.canSetExpression) center.expression = expr;

                    try {
                        if (eff.property("Shape")) eff.property("Shape").setValue(1);
                        if (eff.property("Width")) eff.property("Width").setValue(60.0);
                        if (eff.property("Sweep Intensity")) eff.property("Sweep Intensity").setValue(68.0);
                        if (eff.property("Edge Intensity")) eff.property("Edge Intensity").setValue(84.0);
                        if (eff.property("Edge Thickness")) eff.property("Edge Thickness").setValue(4.0);
                        if (eff.property("Direction")) eff.property("Direction").setValue(-30);
                        if (eff.property("Light Color")) eff.property("Light Color").setValue([1, 1, 1]);
                        if (eff.property("Light Reception")) eff.property("Light Reception").setValue(2);
                    } catch (ePreset) {}

                    applied++;
                }

                if (applied === 0) return errJson("Không thể thêm CC Light Sweep (kiểm tra layer hoặc plugin CycoreFX trong AE)!");
                return okJson("Đã gán CC Light Sweep quét tự động cho " + applied + " layer.");
                `
            )
    },
    {
        id: "s2-bounce-end",
        title: "Bounce Key End",
        tooltip: "Mở bảng Spring / Bounce Tool nổi (gán bật nảy cho Keyframe cuối — cửa sổ luôn giữ mở)",
        keywords: "bounce key end bat nhay frame cuoi spring 4. BẬT NHẢY FRAME CUỐI.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "spring_bounce_end",
                "Spring / Bounce Tool — QUICK FORM SUITE",
                `
                var rowProp = win.add("group");
                rowProp.orientation = "row";
                rowProp.alignChildren = ["left", "center"];
                rowProp.spacing = 8;
                var lblProp = rowProp.add("statictext", undefined, "Thuộc tính áp dụng:");
                lblProp.preferredSize.width = 135;
                var ddProp = rowProp.add("dropdownlist", undefined, ["Scale", "Position", "Rotation"]);
                ddProp.selection = 0;
                ddProp.preferredSize.width = 120;

                var ampInput = addInputRow(win, "Biên độ bật (amp):", "20", 135, 8);
                var freqInput = addInputRow(win, "Tần số rung (Hz):", "3", 135, 8);
                var decayInput = addInputRow(win, "Độ tắt dần (decay):", "4", 135, 8);

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var okBtn = btnRow.add("button", undefined, "Áp dụng Bounce");
                okBtn.preferredSize = [155, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [70, 28];

                var statusLbl = win.add("statictext", undefined, "Tự hủy Easy Ease → Linear trước khi gán Bounce.");

                closeBtn.onClick = function () { closePalette(); };

                okBtn.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Vui lòng mở hoặc chọn một Composition!");
                        return;
                    }
                    var sel = comp.selectedLayers;
                    if (!sel || sel.length === 0) {
                        alert("⚠️ Hãy chọn ít nhất 1 layer có Keyframe!");
                        return;
                    }

                    var target = ddProp.selection ? ddProp.selection.text : "Scale";
                    var amp = Math.max(0.5, parseNum(ampInput.text, 20));
                    var freq = Math.max(0.5, parseNum(freqInput.text, 3));
                    var decay = Math.max(0.5, parseNum(decayInput.text, 4));

                    var expr =
                        "// Spring/Bounce — QUICK FORM SUITE\\n" +
                        "var amp = " + amp + ";\\n" +
                        "var freq = " + freq + ";\\n" +
                        "var decay = " + decay + ";\\n" +
                        "var n = 0;\\n" +
                        "if (numKeys > 0) {\\n" +
                        "  n = nearestKey(time).index;\\n" +
                        "  if (key(n).time > time) n--;\\n" +
                        "}\\n" +
                        "if (n > 0) {\\n" +
                        "  var t = time - key(n).time;\\n" +
                        "  if (t >= 0) {\\n" +
                        "    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);\\n" +
                        "    value + (v / 100) * amp * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);\\n" +
                        "  } else value;\\n" +
                        "} else value;";

                    runWithUndo("QUICK FORM SUITE: Spring/Bounce (" + target + ")", function () {
                        var applied = 0;
                        for (var i = 0; i < sel.length; i++) {
                            var tf = sel[i].property("ADBE Transform Group");
                            if (!tf) continue;

                            var prop = null;
                            if (target === "Scale") {
                                prop = tf.property("ADBE Scale");
                            } else if (target === "Position") {
                                prop = tf.property("ADBE Position");
                            } else {
                                prop = tf.property("ADBE Rotate Z") || tf.property("ADBE Rotation");
                            }

                            if (prop && prop.canSetExpression) {
                                for (var k = 1; k <= prop.numKeys; k++) {
                                    try {
                                        prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                                    } catch (eLin) {}
                                }
                                prop.expression = expr;
                                applied++;
                            }
                        }
                        statusLbl.text = "✅ Đã gán Bounce (" + target + ") cho " + applied + " layer.";
                    });
                };
                `
            )
    },
    {
        id: "s2-text-mario",
        title: "Text Mario",
        tooltip: "Hiệu ứng từng chữ cái nhảy nhấp nhô 120% (12fps) vui nhộn kiểu game Mario",
        keywords: "text pixel mario chu nhay animator 6. Text Pixel Mario.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Text Pixel Mario 120%",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 Text Layer!");

                var exp =
                    "posterizeTime(12);\\n" +
                    "function hash(n){ var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }\\n" +
                    "var idx = (typeof textIndex !== 'undefined') ? textIndex : index;\\n" +
                    "var freq = (1.5 + hash(idx + 10) * 1.5) * 2.0;\\n" +
                    "var phase = hash(idx + 100) * Math.PI * 2;\\n" +
                    "(Math.sin(time * freq + phase) * 0.5 + 0.5) * 100;";

                var count = 0;
                for (var i = 0; i < sel.length; i++) {
                    var L = sel[i];
                    var txtGroup = L.property("ADBE Text Properties");
                    if (!txtGroup) continue;

                    try { L.motionBlur = false; } catch (e0) {}

                    var anims = txtGroup.property("ADBE Text Animators");
                    var anim = anims.addProperty("ADBE Text Animator");
                    anim.name = "ScaleJitter_120_2x";

                    var props = anim.property("ADBE Text Animator Properties");
                    var sc = props.addProperty("ADBE Text Scale 3D");
                    if (!sc) sc = props.addProperty("ADBE Text Scale");
                    if (!sc) continue;

                    var v = sc.value;
                    sc.setValue((v.length === 3) ? [120, 120, 100] : [120, 120]);

                    var sels = anim.property("ADBE Text Selectors");
                    var esel = sels.addProperty("ADBE Text Expressible Selector");
                    esel.name = "Amt_2x";
                    esel.property("ADBE Text Expressible Amount").expression = exp;
                    try { esel.property("ADBE Text Expressible Based On").setValue(1); } catch (e1) {}
                    count++;
                }

                if (count === 0) return errJson("Layer đang chọn không phải là Text Layer!");
                return okJson("Đã gán hiệu ứng Text Mario cho " + count + " Text Layer.");
                `
            )
    },
    {
        id: "s2-run-layer",
        title: "RUN Layer",
        tooltip: "Mở bảng Impact Shake (Marker) nổi — tạo Marker rung liên tục tại Playhead mà không bị tắt bảng",
        keywords: "run layer impact shake wiggle marker 7. Run Layer.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "impact_shake_layer",
                "Impact Shake (Marker) — QUICK FORM SUITE",
                `
                var ampEt = addInputRow(win, "Độ mạnh rung (Pixel):", "30", 135, 8);
                var durEt = addInputRow(win, "Thời gian rung (Giây):", "0.5", 135, 8);
                var freqEt = addInputRow(win, "Tần số rung (Hz):", "25", 135, 8);

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var okBtn = btnRow.add("button", undefined, "Tạo Marker & Rung");
                okBtn.preferredSize = [155, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [70, 28];

                var statusLbl = win.add("statictext", undefined, "Di chuyển Playhead và bấm để thêm điểm rung.");

                closeBtn.onClick = function () { closePalette(); };

                okBtn.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Hãy mở một Composition trước!");
                        return;
                    }
                    var sel = comp.selectedLayers;
                    if (!sel || sel.length === 0) {
                        alert("⚠️ Hãy chọn ít nhất 1 layer trên Timeline!");
                        return;
                    }

                    var amp = Math.max(1, parseNum(ampEt.text, 30));
                    var dur = Math.max(0.05, parseNum(durEt.text, 0.5));
                    var freq = Math.max(1, parseNum(freqEt.text, 25));

                    var expr =
                        "var m = marker;\\n" +
                        "var n = 0;\\n" +
                        "if (m.numKeys > 0) {\\n" +
                        "  n = m.nearestKey(time).index;\\n" +
                        "  if (m.key(n).time > time) n--;\\n" +
                        "}\\n" +
                        "if (n > 0) {\\n" +
                        "  var t = time - m.key(n).time;\\n" +
                        "  var dur = " + dur + ";\\n" +
                        "  var amp = " + amp + ";\\n" +
                        "  var freq = " + freq + ";\\n" +
                        "  (t >= 0 && t < dur) ? wiggle(freq, amp * (1 - t / dur)) : value;\\n" +
                        "} else value;";

                    runWithUndo("QUICK FORM SUITE: Impact Shake via Marker", function () {
                        var count = 0;
                        for (var i = 0; i < sel.length; i++) {
                            var lyr = sel[i];
                            var tf = lyr.property("ADBE Transform Group");
                            var pos = tf ? tf.property("ADBE Position") : null;
                            if (!pos || !pos.canSetExpression) continue;

                            lyr.marker.setValueAtTime(comp.time, new MarkerValue("Impact"));
                            pos.expression = expr;
                            count++;
                        }
                        statusLbl.text = "✅ Đã gắn Marker Impact (" + amp + "px / " + dur + "s) cho " + count + " layer.";
                    });
                };
                `
            )
    },
    {
        id: "s2-double-comp",
        title: "Double Comp",
        tooltip: "Mở bảng Deep Duplicate Comp nổi — nhân đôi độc lập Comp cùng toàn bộ nhánh Precomp con",
        keywords: "double comp nhan doi precomp deep duplicate 8. Nhân Đôi Comp.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "deep_duplicate_comp",
                "Deep Duplicate Comp — QUICK FORM SUITE",
                `
                var initComp = getActiveComp();
                var defaultCompName = initComp ? (initComp.name + "_copy") : "New_Comp_copy";

                var row = win.add("group");
                row.orientation = "row";
                row.alignChildren = ["left", "center"];
                row.spacing = 6;
                row.add("statictext", undefined, "Tên Comp mới:");
                var nameInput = row.add("edittext", undefined, defaultCompName);
                nameInput.characters = 22;
                var syncBtn = row.add("button", undefined, "↻");
                syncBtn.preferredSize = [28, 24];
                syncBtn.helpTip = "Lấy tên theo Comp đang mở hiện tại";

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var okBtn = btnRow.add("button", undefined, "Nhân đôi Comp & Precomp");
                okBtn.preferredSize = [180, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [70, 28];

                var statusLbl = win.add("statictext", undefined, "Nhân đôi sâu toàn bộ nhánh Precomp độc lập.");

                syncBtn.onClick = function () {
                    var c = getActiveComp();
                    if (c) nameInput.text = c.name + "_copy";
                };

                closeBtn.onClick = function () { closePalette(); };

                okBtn.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Vui lòng chọn 1 Composition trước khi nhân đôi!");
                        return;
                    }

                    var rawText = String(nameInput.text || "").replace(/^\\s+|\\s+$/g, "");
                    var finalRootName = rawText.length > 0 ? rawText : (comp.name + "_copy");

                    runWithUndo("QUICK FORM SUITE: Deep Duplicate Comp", function () {
                        var parentFolder = comp.parentFolder || app.project.rootFolder;
                        var groupFolder = parentFolder.items.addFolder(finalRootName + "_Group");
                        var copiedMap = {};
                        var subCount = 0;

                        function deepDup(item, isRoot) {
                            if (copiedMap[item.id]) return copiedMap[item.id];

                            var dup = item.duplicate();
                            dup.parentFolder = groupFolder;
                            dup.name = isRoot ? finalRootName : (item.name + "_copy");
                            copiedMap[item.id] = dup;
                            if (!isRoot) subCount++;

                            for (var i = 1; i <= dup.numLayers; i++) {
                                var lyr = dup.layer(i);
                                if (lyr.source && (lyr.source instanceof CompItem)) {
                                    var childCopy = deepDup(lyr.source, false);
                                    lyr.replaceSource(childCopy, false);
                                }
                            }
                            return dup;
                        }

                        var newRootComp = deepDup(comp, true);

                        for (var p = 1; p <= app.project.numItems; p++) {
                            app.project.item(p).selected = false;
                        }
                        newRootComp.selected = true;
                        try { newRootComp.openInViewer(); } catch (eV) {}

                        statusLbl.text = "✅ Đã tạo '" + finalRootName + "' (+" + subCount + " precomp).";
                    });
                };
                `
            )
    },
    {
        id: "s2-extend-comp",
        title: "Dài Comp",
        tooltip: "Mở bảng Kéo Dài Thời Lượng Comp nổi — tự kéo dài toàn bộ nhánh Precomp & Layer",
        keywords: "dai comp keo dai thoi luong duration extend 9. Kéo Dài Comp.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "extend_comp_duration",
                "Kéo Dài Thời Lượng Comp — QUICK FORM SUITE",
                `
                var durInput = addInputRow(win, "Thời lượng mới (giây):", "30", 140, 10);
                var chkReload = win.add("checkbox", undefined, "Tự Save & Reload lại Project sau khi kéo dài");
                chkReload.value = false;

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var okBtn = btnRow.add("button", undefined, "Kéo dài Comp & Precomp");
                okBtn.preferredSize = [175, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [70, 28];

                var statusLbl = win.add("statictext", undefined, "Sẵn sàng.");

                closeBtn.onClick = function () { closePalette(); };

                okBtn.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Hãy mở hoặc chọn một Composition trước!");
                        return;
                    }
                    var newDur = parseNum(durInput.text, 0);
                    if (newDur <= 0) {
                        alert("⚠️ Vui lòng nhập số giây hợp lệ (> 0)!");
                        return;
                    }

                    var visited = {};
                    var postOrder = [];

                    function walkBottomUp(c) {
                        if (!c || !(c instanceof CompItem) || visited[c.id]) return;
                        visited[c.id] = true;
                        for (var i = 1; i <= c.numLayers; i++) {
                            try {
                                var l = c.layer(i);
                                if (l && (l.source instanceof CompItem)) {
                                    walkBottomUp(l.source);
                                }
                            } catch (eW) {}
                        }
                        postOrder.push(c);
                    }

                    runWithUndo("QUICK FORM SUITE: Kéo Dài Thời Lượng Comp", function () {
                        walkBottomUp(comp);

                        for (var i = 0; i < postOrder.length; i++) {
                            var c = postOrder[i];
                            c.duration = newDur;
                            for (var j = 1; j <= c.numLayers; j++) {
                                try {
                                    var ly = c.layer(j);
                                    var wasLocked = ly.locked;
                                    if (wasLocked) ly.locked = false;
                                    if (ly.outPoint < newDur) ly.outPoint = newDur;
                                    if (wasLocked) ly.locked = true;
                                } catch (eL) {}
                            }
                        }

                        statusLbl.text = "✅ Đã kéo dài " + postOrder.length + " Comp/Precomp lên " + newDur + "s.";
                    });

                    if (chkReload.value) {
                        var projFile = app.project.file;
                        if (!projFile) {
                            alert("⚠️ Project chưa từng được Save! Đã kéo dài Comp xong nhưng bỏ qua bước Reload.");
                            return;
                        }
                        try {
                            app.project.save();
                            app.project.close(SaveOptions.SAVECHANGES);
                            app.open(projFile);
                        } catch (eRe) {}
                    }
                };
                `
            )
    }
];

// ============================================================================
// SHEET 3: GENERATORS, RESCALE & DIAGNOSTIC TOOLS (6 TOOLS)
// ============================================================================
export const SHEET_3_TOOLS = [
    {
        id: "s3-bounce-in-s",
        title: "Bounce In 'S'",
        tooltip: "Đập Scale từ 300% → 100% nảy lò xo kèm Fade In Opacity 4 frame đầu",
        keywords: "bounce in s impact scale 300 10. Impact Scale Bounce.jsx",
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Impact Scale Bounce In",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Vui lòng mở một Composition!");

                var sel = comp.selectedLayers;
                if (!sel || sel.length === 0) return errJson("Hãy chọn ít nhất 1 layer!");

                var expr =
                    "var startScale = 300;\\n" +
                    "var endScale = 100;\\n" +
                    "var dur = 0.2;\\n" +
                    "var amp = 0.25;\\n" +
                    "var freq = 4.0;\\n" +
                    "var decay = 6.0;\\n" +
                    "var t = Math.max(0, time - inPoint);\\n" +
                    "var val = (t < dur)\\n" +
                    "  ? easeOut(t, 0, dur, startScale, endScale)\\n" +
                    "  : endScale + (endScale * amp) * Math.sin(freq * (t - dur) * 2 * Math.PI) / Math.exp(decay * (t - dur));\\n" +
                    "(value.length === 3) ? [val, val, value[2]] : [val, val];";

                var frameDur = 1 / comp.frameRate;
                var count = 0;

                for (var i = 0; i < sel.length; i++) {
                    var lyr = sel[i];
                    var tf = lyr.property("ADBE Transform Group");
                    if (!tf) continue;

                    var sc = tf.property("ADBE Scale");
                    var op = tf.property("ADBE Opacity");

                    if (sc && sc.canSetExpression) sc.expression = expr;
                    if (op) {
                        op.setValueAtTime(lyr.inPoint, 0);
                        op.setValueAtTime(lyr.inPoint + frameDur * 4, 100);
                    }
                    count++;
                }

                return okJson("Đã gán Impact Bounce In 'S' (300% → 100%) cho " + count + " layer.");
                `
            )
    },
    {
        id: "s3-digital-clock",
        title: "Đồng hồ",
        tooltip: "Mở bảng Tạo Đồng Hồ Số nổi (Giờ : Phút : Giây : Tick Tac 1/60s, đếm xuôi/ngược)",
        keywords: "dong ho so digital clock timer countdown 11. Đồng Hồ Số.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "digital_clock",
                "Tạo Đồng Hồ Số — QUICK FORM SUITE",
                `
                var chkGrp = win.add("group");
                chkGrp.orientation = "column";
                chkGrp.alignChildren = ["left", "top"];
                chkGrp.spacing = 5;

                var chkHour = chkGrp.add("checkbox", undefined, "Hiển thị Giờ (HH)");
                var chkMin = chkGrp.add("checkbox", undefined, "Hiển thị Phút (MM)");
                var chkSec = chkGrp.add("checkbox", undefined, "Hiển thị Giây (SS)");
                var chkTictac = chkGrp.add("checkbox", undefined, "Hiển thị Tick Tac (1s = 60 TT)");

                chkHour.value = true;
                chkMin.value = true;
                chkSec.value = true;
                chkTictac.value = true;

                var dirRow = win.add("group");
                dirRow.orientation = "row";
                dirRow.alignChildren = ["left", "center"];
                dirRow.spacing = 8;
                var lblDir = dirRow.add("statictext", undefined, "Kiểu chạy:");
                lblDir.preferredSize.width = 110;
                var ddDir = dirRow.add("dropdownlist", undefined, [
                    "Đếm xuôi (00:00 → ...)",
                    "Đếm ngược (... → 00:00)"
                ]);
                ddDir.selection = 0;

                var timeInput = addInputRow(win, "Thời lượng (giây):", "60", 110, 8);

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var okBtn = btnRow.add("button", undefined, "Tạo Đồng Hồ");
                okBtn.preferredSize = [150, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [75, 28];

                var statusLbl = win.add("statictext", undefined, "Tự tạo và mở Comp 'ĐỒNG HỒ SỐ'.");

                closeBtn.onClick = function () { closePalette(); };

                okBtn.onClick = function () {
                    var totalInput = parseNum(timeInput.text, 0);
                    if (totalInput <= 0) {
                        alert("⚠️ Vui lòng nhập thời lượng hợp lệ (> 0 giây)!");
                        return;
                    }
                    if (!chkHour.value && !chkMin.value && !chkSec.value && !chkTictac.value) {
                        alert("⚠️ Hãy tích chọn ít nhất 1 đơn vị hiển thị!");
                        return;
                    }

                    var showHour = chkHour.value;
                    var showMin = chkMin.value;
                    var showSec = chkSec.value;
                    var showTick = chkTictac.value;
                    var reverse = ddDir.selection && ddDir.selection.index === 1;

                    runWithUndo("QUICK FORM SUITE: Tạo Đồng Hồ Số", function () {
                        var proj = app.project || app.newProject();
                        var compName = "ĐỒNG HỒ SỐ";

                        for (var i = proj.numItems; i >= 1; i--) {
                            if ((proj.item(i) instanceof CompItem) && proj.item(i).name === compName) {
                                proj.item(i).remove();
                            }
                        }

                        var comp = proj.items.addComp(compName, 760, 160, 1, totalInput + 5, 30);
                        var clockLayer = comp.layers.addText("00:00:00");
                        clockLayer.name = "Digital Clock";

                        var textProp = clockLayer.property("ADBE Text Properties").property("ADBE Text Document");
                        var textDoc = textProp.value;
                        textDoc.fontSize = 80;
                        textDoc.fillColor = [1, 1, 1];
                        try { textDoc.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (eJ) {}
                        textProp.setValue(textDoc);

                        var exprClock =
                            "var total = " + totalInput.toFixed(2) + ";\\n" +
                            "var t = " + (reverse ? "(total - time)" : "time") + ";\\n" +
                            "if (t < 0) t = 0;\\n" +
                            "if (t > total) t = total;\\n" +
                            "var h = Math.floor(t / 3600);\\n" +
                            "var m = Math.floor((t % 3600) / 60);\\n" +
                            "var s = Math.floor(t % 60);\\n" +
                            "var tt = Math.floor((t - Math.floor(t)) * 60);\\n" +
                            "function pad(n){ return (n < 10) ? ('0' + n) : ('' + n); }\\n" +
                            "var parts = [];\\n" +
                            (showHour ? "parts.push(pad(h));\\n" : "") +
                            (showMin ? "parts.push(pad(m));\\n" : "") +
                            (showSec ? "parts.push(pad(s));\\n" : "") +
                            (showTick ? "parts.push(pad(tt));\\n" : "") +
                            "parts.join(':');";

                        textProp.expression = exprClock;

                        var tf = clockLayer.property("ADBE Transform Group");
                        tf.property("ADBE Anchor Point").expression =
                            "var r = sourceRectAtTime(time, false);\\n" +
                            "[r.left + r.width / 2, r.top + r.height / 2];";
                        tf.property("ADBE Position").setValue([comp.width / 2, comp.height / 2]);

                        try { comp.openInViewer(); } catch (eOpen) {}
                        statusLbl.text = "✅ Đã tạo Comp 'ĐỒNG HỒ SỐ' (" + totalInput + "s).";
                    });
                };
                `
            )
    },
    {
        id: "s3-counter-text",
        title: "Đếm số",
        tooltip: "Mở bảng Auto Counter nổi — tạo Text đếm số tự động có dấu phẩy phân cách hàng nghìn",
        keywords: "dem so counter text number auto 12. Counter Text.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "auto_counter",
                "Auto Counter Text — QUICK FORM SUITE",
                `
                var endValueEt = addInputRow(win, "Số cần chạy đến (End Value):", "700000", 175, 12);
                var durEt = addInputRow(win, "Thời gian chạy (giây):", "5", 175, 12);
                var suffixEt = addInputRow(win, "Ký tự phía sau (tùy chọn):", "++", 175, 12);

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var okBtn = btnRow.add("button", undefined, "Tạo Counter Text");
                okBtn.preferredSize = [165, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [75, 28];

                var statusLbl = win.add("statictext", undefined, "Tạo Text + Null Slider căn giữa Active Comp.");

                closeBtn.onClick = function () { closePalette(); };

                okBtn.onClick = function () {
                    var comp = getActiveComp();
                    if (!comp) {
                        alert("⚠️ Vui lòng mở hoặc chọn một Composition trước!");
                        return;
                    }

                    var endVal = parseNum(endValueEt.text, 700000);
                    var dur = parseNum(durEt.text, 5);
                    var suffix = String(suffixEt.text || "");

                    if (dur <= 0) {
                        alert("⚠️ Thời gian chạy (giây) phải > 0!");
                        return;
                    }
                    if (endVal < 0) {
                        alert("⚠️ Số cần chạy đến phải >= 0!");
                        return;
                    }

                    runWithUndo("QUICK FORM SUITE: Auto Counter Text", function () {
                        var baseCtrlName = "Counter Control";
                        var ctrlName = baseCtrlName;
                        var idx = 1;
                        while (comp.layer(ctrlName) !== null) {
                            idx++;
                            ctrlName = baseCtrlName + " " + idx;
                        }

                        var ctrl = comp.layers.addNull();
                        ctrl.name = ctrlName;

                        var slider = ctrl.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
                        slider.name = "Slider Control";
                        slider.property("ADBE Slider Control-0001").expression =
                            "var endVal = " + endVal + ";\\n" +
                            "var dur = " + dur + ";\\n" +
                            "linear(time - inPoint, 0, dur, 0, endVal);";

                        var txt = comp.layers.addText("0");
                        txt.name = "Counter Text" + (idx > 1 ? (" " + idx) : "");

                        var textExpr =
                            'var s = thisComp.layer("' + escJson(ctrlName) + '").effect("Slider Control")("Slider");\\n' +
                            "function fmt(n) {\\n" +
                            "  n = Math.floor(n);\\n" +
                            "  var str = n.toString();\\n" +
                            "  var rgx = /(\\\\d+)(\\\\d{3})/;\\n" +
                            "  while (rgx.test(str)) str = str.replace(rgx, '$1,$2');\\n" +
                            "  return str;\\n" +
                            "}\\n" +
                            'var suffix = "' + escJson(suffix) + '";\\n' +
                            "var base = fmt(s);\\n" +
                            "suffix.length > 0 ? (base + suffix) : base;";

                        txt.property("ADBE Text Properties").property("ADBE Text Document").expression = textExpr;

                        var tf = txt.property("ADBE Transform Group");
                        tf.property("ADBE Anchor Point").expression =
                            "var r = sourceRectAtTime(time, false);\\n" +
                            "[r.left + r.width / 2, r.top + r.height / 2];";
                        tf.property("ADBE Position").setValue([comp.width / 2, comp.height / 2]);

                        statusLbl.text = "✅ Đã tạo Counter 0 → " + endVal + suffix + " (" + dur + "s).";
                    });
                };
                `
            )
    },
    {
        id: "s3-rescale-comp",
        title: "Crop Full",
        tooltip: "Mở bảng Comp Rescale nổi — co giãn độ phân giải Comp hiện tại hoặc toàn bộ Project",
        keywords: "crop full rescale comp resolution scale factor 13. Crop Full Comp.jsx",
        hasPalette: true,
        buildJsx: () =>
            buildFloatingPaletteJsx(
                "rescale_comp",
                "Comp Rescale — QUICK FORM SUITE",
                `
                var scaleInput = addInputRow(win, "Scale Factor (VD: 0.5 hoặc 2):", "0.5", 165, 8);

                var scopeRow = win.add("group");
                scopeRow.orientation = "row";
                scopeRow.alignChildren = ["left", "center"];
                scopeRow.spacing = 8;
                var lblScope = scopeRow.add("statictext", undefined, "Phạm vi áp dụng:");
                lblScope.preferredSize.width = 115;
                var ddScope = scopeRow.add("dropdownlist", undefined, [
                    "Chỉ Comp đang mở hiện tại",
                    "Toàn bộ Comp trong Project"
                ]);
                ddScope.selection = 0;

                var btnRow = win.add("group");
                btnRow.orientation = "row";
                btnRow.spacing = 8;
                var runBtn = btnRow.add("button", undefined, "Run Rescale");
                runBtn.preferredSize = [150, 28];
                var closeBtn = btnRow.add("button", undefined, "Đóng");
                closeBtn.preferredSize = [75, 28];

                var statusLbl = win.add("statictext", undefined, "Sẵn sàng.");

                closeBtn.onClick = function () { closePalette(); };

                runBtn.onClick = function () {
                    if (!app.project) {
                        alert("⚠️ Chưa có Project nào được mở!");
                        return;
                    }
                    var factor = parseNum(scaleInput.text, 0);
                    if (factor <= 0) {
                        alert("⚠️ Hệ số Scale Factor phải lớn hơn 0!");
                        return;
                    }

                    var targets = [];
                    var isAll = ddScope.selection && ddScope.selection.index === 1;
                    if (isAll) {
                        for (var i = 1; i <= app.project.numItems; i++) {
                            if (app.project.item(i) instanceof CompItem) {
                                targets.push(app.project.item(i));
                            }
                        }
                    } else {
                        var active = getActiveComp();
                        if (!active) {
                            alert("⚠️ Hãy mở một Composition trước (hoặc chọn Toàn bộ Project)!");
                            return;
                        }
                        targets.push(active);
                    }

                    if (targets.length === 0) {
                        alert("⚠️ Không tìm thấy Composition nào để Rescale!");
                        return;
                    }

                    runWithUndo("QUICK FORM SUITE: Rescale Composition(s)", function () {
                        for (var c = 0; c < targets.length; c++) {
                            var item = targets[c];
                            item.width = Math.max(4, Math.round(item.width * factor));
                            item.height = Math.max(4, Math.round(item.height * factor));

                            for (var l = 1; l <= item.numLayers; l++) {
                                var layer = item.layer(l);
                                if (layer.parent !== null) continue;

                                var tf = layer.property("ADBE Transform Group");
                                if (!tf) continue;

                                var scaleProp = tf.property("ADBE Scale");
                                if (scaleProp && !(layer instanceof CameraLayer) && !(layer instanceof LightLayer)) {
                                    if (scaleProp.numKeys > 0) {
                                        for (var k = 1; k <= scaleProp.numKeys; k++) {
                                            var sv = scaleProp.keyValue(k);
                                            scaleProp.setValueAtKey(
                                                k,
                                                sv.length > 2 ? [sv[0] * factor, sv[1] * factor, sv[2] * factor] : [sv[0] * factor, sv[1] * factor]
                                            );
                                        }
                                    } else {
                                        var sv0 = scaleProp.value;
                                        scaleProp.setValue(
                                            sv0.length > 2 ? [sv0[0] * factor, sv0[1] * factor, sv0[2] * factor] : [sv0[0] * factor, sv0[1] * factor]
                                        );
                                    }
                                }

                                var posProp = tf.property("ADBE Position");
                                if (posProp && !posProp.dimensionsSeparated) {
                                    if (posProp.numKeys > 0) {
                                        for (var pk = 1; pk <= posProp.numKeys; pk++) {
                                            var pv = posProp.keyValue(pk);
                                            posProp.setValueAtKey(
                                                pk,
                                                pv.length > 2 ? [pv[0] * factor, pv[1] * factor, pv[2] * factor] : [pv[0] * factor, pv[1] * factor]
                                            );
                                        }
                                    } else {
                                        var pv0 = posProp.value;
                                        posProp.setValue(
                                            pv0.length > 2 ? [pv0[0] * factor, pv0[1] * factor, pv0[2] * factor] : [pv0[0] * factor, pv0[1] * factor]
                                        );
                                    }
                                }
                            }
                        }
                        statusLbl.text = "✅ Đã Rescale (x" + factor + ") cho " + targets.length + " Comp.";
                    });
                };
                `
            )
    },
    {
        id: "s3-comp-info",
        title: "Info Comp",
        tooltip: "Đọc thông tin Comp hiện tại (Tên, Độ phân giải, FPS, Thời lượng, Số Layer) hiển thị lên bảng",
        keywords: "info comp thong tin do phan giai fps test",
        variant: "accent",
        previewMock: {
            ok: true,
            action: "comp_info",
            message: "[Preview Mode] Đã đọc thông số Comp mẫu 'QuickForm_Intro_2026'.",
            data: {
                name: "QuickForm_Intro_2026",
                width: 1920,
                height: 1080,
                resolution: "1920 × 1080",
                fps: 60,
                duration: 15,
                numLayers: 12
            }
        },
        buildJsx: () =>
            buildSafeJsx(
                "",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Chưa chọn Active Comp. Hãy click vào Timeline hoặc chọn 1 Comp!");

                var fps = Math.round(comp.frameRate * 100) / 100;
                var dur = Math.round(comp.duration * 100) / 100;

                return okJson(
                    "Comp: " + comp.name + " (" + comp.width + "×" + comp.height + " @ " + fps + " fps, " + comp.numLayers + " layers)",
                    '"action":"comp_info","data":{' +
                        '"name":"' + escJson(comp.name) + '",' +
                        '"width":' + comp.width + ',' +
                        '"height":' + comp.height + ',' +
                        '"resolution":"' + comp.width + ' × ' + comp.height + '",' +
                        '"fps":' + fps + ',' +
                        '"duration":' + dur + ',' +
                        '"numLayers":' + comp.numLayers +
                    '}'
                );
                `
            )
    },
    {
        id: "s3-test-text",
        title: "Text Test",
        tooltip: "Tạo nhanh 1 Text Layer căn giữa trong Active Comp (kiểm tra kết nối CEP & Undo Group)",
        keywords: "text test tao chu kiem tra ket noi",
        variant: "accent",
        previewMock: {
            ok: true,
            action: "create_text",
            message: "[Preview Mode] Mô phỏng tạo Text Layer 'QUICK FORM SUITE • AE 2026' căn giữa Comp."
        },
        buildJsx: () =>
            buildSafeJsx(
                "QUICK FORM SUITE: Tạo Text Layer Test",
                `
                var comp = getActiveComp();
                if (!comp) return errJson("Chưa mở Active Comp. Hãy mở một Composition trước!");

                var txt = comp.layers.addText("QUICK FORM SUITE • AE 2026");
                txt.name = "QUICKFORM_Test";

                var docProp = txt.property("ADBE Text Properties").property("ADBE Text Document");
                var doc = docProp.value;
                doc.fontSize = Math.max(28, Math.round(comp.height * 0.06));
                doc.fillColor = [1, 1, 1];
                try { doc.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (eJ) {}
                docProp.setValue(doc);

                var tf = txt.property("ADBE Transform Group");
                try {
                    var r = txt.sourceRectAtTime(comp.time, false);
                    tf.property("ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]);
                } catch (eR) {}
                tf.property("ADBE Position").setValue([comp.width / 2, comp.height / 2]);

                return okJson("Đã tạo Text Layer test trong Comp '" + comp.name + "'.");
                `
            )
    }
];
