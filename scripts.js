/**
 * scripts.js — Điểm khai báo tập trung toàn bộ nhóm công cụ của QUICK FORM SUITE (AE 2026).
 * Hỗ trợ load kèm query chống cache (?t=...) để khi bấm ↻ Update trong AE là tải mới 100% các script JSX.
 */

const KEYFAST_5X4_ORDER = [
    // Hàng 1: Di chuyển 4 hướng + Lật
    "kf-up", "kf-down", "kf-left", "kf-right", "kf-flip-layer",
    // Hàng 2: Scale, Opacity + Đảo Time
    "kf-scale-in", "kf-scale-out", "kf-opacity-show", "kf-opacity-hide", "kf-reverse-time",
    // Hàng 3: Xoay, Trim Paths + Curve Ease
    "kf-rot-left", "kf-rot-right", "kf-trim-in", "kf-trim-out", "kf-random-ease",
    // Hàng 4: Giãn Stagger, Dọn dẹp Key/Expr + Reset
    "kf-stagger-left", "kf-stagger-right", "kf-remove-keys", "kf-remove-expr", "kf-reset-layer"
];

function sortKeyfast5x4(tools) {
    const byId = new Map(tools.map((t) => [t.id, t]));
    const ordered = [];
    for (const id of KEYFAST_5X4_ORDER) {
        if (byId.has(id)) {
            ordered.push(byId.get(id));
            byId.delete(id);
        }
    }
    for (const rest of byId.values()) {
        ordered.push(rest);
    }
    return ordered;
}

export async function loadToolGroups(bust) {
    const q = bust ? `?t=${encodeURIComponent(bust)}` : "";
    const [{ KEYFAST_TOOLS }, { SHEET_1_TOOLS, SHEET_2_TOOLS, SHEET_3_TOOLS }] = await Promise.all([
        import(`./scripts/keyfast.js${q}`),
        import(`./scripts/sheets.js${q}`)
    ]);

    const groups = [
        {
            id: "group-keyfast",
            eyebrow: "01 / KEYFAST",
            subtitle: "20 lệnh nhanh",
            layout: "keyfast",
            tools: sortKeyfast5x4(KEYFAST_TOOLS)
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

    const allTools = groups.flatMap((g) => g.tools);
    return { TOOL_GROUPS: groups, ALL_TOOLS: allTools };
}
