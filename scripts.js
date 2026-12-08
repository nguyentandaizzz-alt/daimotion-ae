/**
 * scripts.js — Điểm khai báo tập trung toàn bộ nhóm công cụ của QUICK FORM SUITE (AE 2026).
 *
 * Cấu trúc module:
 * - ./scripts/helpers.js : Các hàm bọc Undo Group, Floating ScriptUI Palette, JSON escape & KeyframeEase ES3.
 * - ./scripts/keyfast.js : 20 nút thao tác nhanh KEYFAST.
 * - ./scripts/sheets.js  : Toàn bộ nút thuộc Sheet 1, Sheet 2, Sheet 3 + Info Comp & Text Test.
 */

import { KEYFAST_TOOLS } from "./scripts/keyfast.js";
import { SHEET_1_TOOLS, SHEET_2_TOOLS, SHEET_3_TOOLS } from "./scripts/sheets.js";
import { buildSafeJsx, buildFloatingPaletteJsx } from "./scripts/helpers.js";

export { buildSafeJsx, buildFloatingPaletteJsx };

export const TOOL_GROUPS = [
    {
        id: "group-keyfast",
        eyebrow: "01 / KEYFAST",
        subtitle: "20 lệnh nhanh",
        layout: "keyfast",
        tools: KEYFAST_TOOLS
    },
    {
        id: "group-sheet-1",
        eyebrow: "02 / SHEET 1",
        subtitle: "Motion & Audio",
        layout: "sheet",
        tools: SHEET_1_TOOLS
    },
    {
        id: "group-sheet-2",
        eyebrow: "03 / SHEET 2",
        subtitle: "VFX & Comp",
        layout: "sheet",
        tools: SHEET_2_TOOLS
    },
    {
        id: "group-sheet-3",
        eyebrow: "04 / SHEET 3",
        subtitle: "Tiện ích & Test",
        layout: "sheet",
        tools: SHEET_3_TOOLS
    }
];

export const ALL_TOOLS = TOOL_GROUPS.flatMap((group) => group.tools);
