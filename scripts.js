/**
 * scripts.js — Điểm khai báo tập trung toàn bộ nhóm công cụ của NguyenDai Motion - AE.
 *
 * Cấu trúc module:
 * - ./scripts/helpers.js : Các hàm bọc Undo Group, JSON escape & KeyframeEase ES3 an toàn.
 * - ./scripts/keyfast.js : 20 nút thao tác nhanh KEYFAST (Di chuyển, Scale, Ẩn/Hiện, Xoay, Trim, Stagger, Reset...).
 * - ./scripts/sheets.js  : Toàn bộ nút thuộc Sheet 1, Sheet 2, Sheet 3 + Info Comp & Text Test.
 *
 * Khi cần thêm công cụ mới cho cả team:
 * -> Chỉ cần thêm 1 object vào nhóm tương ứng (hoặc tạo nhóm mới trong `TOOL_GROUPS`)
 * -> Commit & Push lên GitHub Pages -> Cả team bấm `↻ Update` trong AE là có ngay!
 */

import { KEYFAST_TOOLS } from "./scripts/keyfast.js";
import { SHEET_1_TOOLS, SHEET_2_TOOLS, SHEET_3_TOOLS } from "./scripts/sheets.js";
import { buildSafeJsx } from "./scripts/helpers.js";

export { buildSafeJsx };

export const TOOL_GROUPS = [
    {
        id: "group-keyfast",
        title: "KEYFAST",
        subtitle: "20 lệnh nhanh",
        icon: "◉",
        layout: "keyfast", // Lưới 4 cột gọn cho 20 nút thao tác 1 chạm
        tools: KEYFAST_TOOLS
    },
    {
        id: "group-sheet-1",
        title: "SHEET 1",
        subtitle: "Motion & Audio",
        icon: "∿",
        layout: "sheet", // Lưới nút chữ nhật 2–3 cột tự co giãn theo độ rộng panel
        tools: SHEET_1_TOOLS
    },
    {
        id: "group-sheet-2",
        title: "SHEET 2",
        subtitle: "VFX & Comp",
        icon: "❐",
        layout: "sheet",
        tools: SHEET_2_TOOLS
    },
    {
        id: "group-sheet-3",
        title: "SHEET 3",
        subtitle: "Tiện ích & Test",
        icon: "◈",
        layout: "sheet",
        tools: SHEET_3_TOOLS
    }
];

export const ALL_TOOLS = TOOL_GROUPS.flatMap((group) => group.tools);
