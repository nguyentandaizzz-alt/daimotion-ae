/**
 * app.js — Điều phối giao diện DAI MOTION (NguyenDai Motion - AE v2.0).
 * - Tự động render toàn bộ nhóm công cụ từ scripts.js
 * - Tìm kiếm tức thì không phân biệt dấu tiếng Việt trên toàn bộ 43 lệnh
 * - Hộp thoại nhập thông số Dark Mode mượt mà cho các công cụ có cấu hình
 * - Bảng đọc thông số Active Comp & Nhật ký Log / Preview Mode
 */

import { TOOL_GROUPS, ALL_TOOLS } from "./scripts.js";
import { initAEBridge, runInAE, getBridgeMode } from "./bridge.js";

// Gắn helper ra window để dễ gọi thử trong DevTools Console khi cần debug
window.runInAE = runInAE;

const dom = {
    envPill: document.getElementById("env-pill"),
    envText: document.getElementById("env-text"),
    btnQuickComp: document.getElementById("btn-quick-comp"),
    searchInput: document.getElementById("search-input"),
    btnClearSearch: document.getElementById("btn-clear-search"),

    compCard: document.getElementById("comp-card"),
    compName: document.getElementById("comp-name"),
    compRes: document.getElementById("comp-res"),
    compFps: document.getElementById("comp-fps"),
    compDur: document.getElementById("comp-dur"),
    compLayers: document.getElementById("comp-layers"),
    btnCloseComp: document.getElementById("btn-close-comp"),

    groupsRoot: document.getElementById("groups-root"),
    emptySearch: document.getElementById("empty-search"),

    consoleDrawer: document.getElementById("console-drawer"),
    logList: document.getElementById("log-list"),
    jsxPreviewBox: document.getElementById("jsx-preview-box"),
    btnToggleJsx: document.getElementById("btn-toggle-jsx"),
    btnClearLog: document.getElementById("btn-clear-log"),
    btnCloseConsole: document.getElementById("btn-close-console"),

    bottomBar: document.getElementById("bottom-bar"),
    btnToggleConsole: document.getElementById("btn-toggle-console"),
    statusMsg: document.getElementById("status-msg"),

    configModal: document.getElementById("config-modal"),
    configForm: document.getElementById("config-form"),
    modalTitle: document.getElementById("modal-title"),
    modalFields: document.getElementById("modal-fields"),
    modalSubmit: document.getElementById("btn-modal-submit"),
    btnModalClose: document.getElementById("btn-modal-close"),
    btnModalCancel: document.getElementById("btn-modal-cancel")
};

// Lưu giá trị thông số người dùng vừa nhập cho từng công cụ trong phiên làm việc
const savedToolParams = new Map();
let activeModalState = null;

/**
 * Chuẩn hóa chuỗi bỏ dấu tiếng Việt để tìm kiếm cực nhanh kể cả khi tắt Unikey trong AE
 */
function normalizeSearchText(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
}

function nowTimeStr() {
    return new Date().toLocaleTimeString("vi-VN", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function flashLed() {
    dom.envPill.classList.add("flash");
    setTimeout(() => dom.envPill.classList.remove("flash"), 140);
}

function setStatus(message, state = "idle") {
    dom.bottomBar.dataset.state = state;
    dom.statusMsg.textContent = message;
    dom.statusMsg.title = message;
}

function appendLog(message, level = "info") {
    const row = document.createElement("div");
    row.className = `log-item ${level !== "info" ? `log-item--${level}` : ""}`.trim();

    const ts = document.createElement("span");
    ts.className = "log-ts";
    ts.textContent = `[${nowTimeStr()}]`;

    const body = document.createElement("span");
    body.textContent = message;

    row.appendChild(ts);
    row.appendChild(body);
    dom.logList.prepend(row);
}

function updateEnvironmentBadge(mode) {
    dom.envPill.dataset.mode = mode;
    if (mode === "ae") {
        dom.envText.textContent = "AE Ready";
        setStatus("Đã kết nối After Effects CEP", "success");
    } else if (mode === "preview") {
        dom.envText.textContent = "Preview Mode";
        setStatus("Preview Mode — Đang mở ngoài AE", "preview");
    } else {
        dom.envText.textContent = "Checking";
        setStatus("Đang kiểm tra kết nối CEP...", "running");
    }
}

function showCompInfo(data) {
    if (!data) return;
    dom.compName.textContent = data.name || "Untitled Comp";
    dom.compName.title = data.name || "";
    dom.compRes.textContent = data.resolution || `${data.width}×${data.height}`;
    dom.compFps.textContent = `${data.fps}`;
    dom.compDur.textContent = data.duration !== undefined ? `${data.duration}s` : "—";
    dom.compLayers.textContent = data.numLayers !== undefined ? `${data.numLayers}` : "—";
    dom.compCard.classList.add("visible");
}

/**
 * Gửi lệnh JSX của công cụ sang After Effects (hoặc giả lập khi ở Preview Mode)
 */
async function executeTool(tool, params, buttonEl) {
    const displayLabel = tool.shortLabel || tool.title;
    const jsxCode = tool.buildJsx(params);
    dom.jsxPreviewBox.textContent = jsxCode.trim();

    flashLed();
    if (buttonEl) {
        buttonEl.classList.add("triggered");
        buttonEl.disabled = true;
    }

    setStatus(`Đang chạy: ${displayLabel}...`, "running");

    try {
        const previewFallback = tool.previewMock || {
            ok: true,
            message: `[Preview Mode] Đã mô phỏng lệnh "${tool.title}". Mở trong After Effects để chạy thật.`
        };

        const res = await runInAE(jsxCode, { previewMock: previewFallback });

        if (!res.ok) {
            const errMsg = res.error || `Không thể chạy "${displayLabel}".`;
            setStatus(errMsg, "error");
            appendLog(`${displayLabel}: ${errMsg}`, "error");
            return;
        }

        if (res.action === "comp_info" && res.data) {
            showCompInfo(res.data);
        }

        const stateType = res.preview ? "preview" : "success";
        const msg = res.message || `Đã chạy xong ${displayLabel}.`;
        setStatus(msg, stateType);
        appendLog(msg, stateType);
    } catch (err) {
        const msg = err.message || String(err);
        setStatus(msg, "error");
        appendLog(`${displayLabel}: ${msg}`, "error");
    } finally {
        if (buttonEl) {
            buttonEl.disabled = false;
            setTimeout(() => buttonEl.classList.remove("triggered"), 130);
        }
    }
}

/**
 * Mở hộp thoại tùy chỉnh thông số ngay trên giao diện Web cho 10 công cụ nâng cao
 */
function openConfigModal(tool, buttonEl) {
    const cfg = tool.config;
    if (!cfg) return;

    const prevValues = savedToolParams.get(tool.id) || {};
    dom.modalTitle.textContent = cfg.title || tool.title;
    dom.modalSubmit.textContent = cfg.submitLabel || "Áp dụng";
    dom.modalFields.innerHTML = "";

    let firstFocusable = null;

    for (const field of cfg.fields) {
        const val = prevValues[field.name] !== undefined ? prevValues[field.name] : field.defaultValue;
        const fieldId = `cfg_${tool.id}_${field.name}`;

        const wrapper = document.createElement("div");
        wrapper.className = `form-field ${field.type === "checkbox" ? "form-field--checkbox" : ""}`.trim();

        const label = document.createElement("label");
        label.className = "field-label";
        label.htmlFor = fieldId;
        label.textContent = field.label;

        let inputEl;

        if (field.type === "select") {
            inputEl = document.createElement("select");
            inputEl.className = "field-select";
            for (const opt of field.options || []) {
                const optionEl = document.createElement("option");
                optionEl.value = opt.value;
                optionEl.textContent = opt.label;
                if (String(opt.value) === String(val)) {
                    optionEl.selected = true;
                }
                inputEl.appendChild(optionEl);
            }
        } else if (field.type === "checkbox") {
            inputEl = document.createElement("input");
            inputEl.type = "checkbox";
            inputEl.className = "field-checkbox";
            inputEl.checked = Boolean(val);
        } else {
            inputEl = document.createElement("input");
            inputEl.type = field.type === "number" ? "number" : "text";
            inputEl.className = "field-input";
            inputEl.value = val ?? "";
            if (field.placeholder) inputEl.placeholder = field.placeholder;
            if (field.min !== undefined) inputEl.min = String(field.min);
            if (field.max !== undefined) inputEl.max = String(field.max);
            if (field.step !== undefined) inputEl.step = String(field.step);
        }

        inputEl.id = fieldId;
        inputEl.name = field.name;

        if (field.type === "checkbox") {
            wrapper.appendChild(inputEl);
            wrapper.appendChild(label);
        } else {
            wrapper.appendChild(label);
            wrapper.appendChild(inputEl);
        }

        dom.modalFields.appendChild(wrapper);
        if (!firstFocusable) firstFocusable = inputEl;
    }

    activeModalState = { tool, buttonEl };
    dom.configModal.classList.add("open");

    if (firstFocusable) {
        setTimeout(() => {
            firstFocusable.focus();
            if (typeof firstFocusable.select === "function" && firstFocusable.type !== "checkbox") {
                firstFocusable.select();
            }
        }, 20);
    }
}

function closeConfigModal() {
    dom.configModal.classList.remove("open");
    activeModalState = null;
}

/**
 * Render toàn bộ nhóm công cụ (KEYFAST + Sheet 1 + Sheet 2 + Sheet 3)
 */
function renderAllGroups() {
    dom.groupsRoot.innerHTML = "";

    for (const group of TOOL_GROUPS) {
        const section = document.createElement("section");
        section.className = "tool-group";
        section.dataset.groupId = group.id;

        const header = document.createElement("div");
        header.className = "group-header";
        header.innerHTML = `
            <span class="group-icon" aria-hidden="true"></span>
            <span class="group-title"></span>
            <span class="group-sub"></span>
            <div class="group-divider"></div>
        `;
        header.querySelector(".group-icon").textContent = group.icon;
        header.querySelector(".group-title").textContent = group.title;
        header.querySelector(".group-sub").textContent = group.subtitle || "";

        const grid = document.createElement("div");
        grid.className = group.layout === "keyfast" ? "grid-keyfast" : "grid-sheet";

        for (const tool of group.tools) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.id = tool.id;
            btn.title = tool.tooltip || tool.title;

            // Dữ liệu phục vụ tìm kiếm không dấu cực nhanh
            btn.dataset.search = normalizeSearchText(
                `${tool.shortLabel || ""} ${tool.title || ""} ${tool.tooltip || ""} ${tool.keywords || ""}`
            );

            if (group.layout === "keyfast") {
                btn.className = `kf-btn ${tool.variant === "warn" ? "kf-btn--warn" : ""}`.trim();

                const sym = document.createElement("span");
                sym.className = "kf-symbol";
                sym.textContent = tool.symbol;

                const lbl = document.createElement("span");
                lbl.className = "kf-label";
                lbl.textContent = tool.shortLabel;

                btn.appendChild(sym);
                btn.appendChild(lbl);

                if (tool.config) {
                    const dot = document.createElement("span");
                    dot.className = "cfg-dot";
                    dot.textContent = "⋯";
                    btn.appendChild(dot);
                }
            } else {
                btn.className = `sheet-btn ${tool.variant === "accent" ? "sheet-btn--accent" : ""}`.trim();

                const txt = document.createElement("span");
                txt.className = "sheet-btn-text";
                txt.textContent = tool.title;
                btn.appendChild(txt);

                if (tool.config) {
                    const dot = document.createElement("span");
                    dot.className = "cfg-dot";
                    dot.textContent = "⚙";
                    btn.appendChild(dot);
                }
            }

            btn.addEventListener("click", () => {
                if (tool.config) {
                    openConfigModal(tool, btn);
                } else {
                    executeTool(tool, {}, btn);
                }
            });

            grid.appendChild(btn);
        }

        section.appendChild(header);
        section.appendChild(grid);
        dom.groupsRoot.appendChild(section);
    }
}

/**
 * Lọc tìm kiếm thời gian thực trên tất cả các nhóm nút
 */
function filterTools(rawQuery) {
    const query = normalizeSearchText(rawQuery).trim();
    dom.btnClearSearch.classList.toggle("visible", rawQuery.length > 0);

    let totalVisible = 0;

    for (const groupEl of dom.groupsRoot.querySelectorAll(".tool-group")) {
        let groupVisible = 0;
        for (const btn of groupEl.querySelectorAll("button")) {
            const matched = !query || btn.dataset.search.includes(query);
            btn.style.display = matched ? "" : "none";
            if (matched) {
                groupVisible++;
                totalVisible++;
            }
        }
        groupEl.classList.toggle("hidden", groupVisible === 0);
    }

    dom.emptySearch.classList.toggle("visible", totalVisible === 0);
}

function bindEvents() {
    // Tìm kiếm
    dom.searchInput.addEventListener("input", (e) => {
        filterTools(e.target.value);
    });

    dom.searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && dom.searchInput.value) {
            dom.searchInput.value = "";
            filterTools("");
        }
    });

    dom.btnClearSearch.addEventListener("click", () => {
        dom.searchInput.value = "";
        filterTools("");
        dom.searchInput.focus();
    });

    // Nút đọc nhanh thông tin Comp trên thanh Header
    dom.btnQuickComp.addEventListener("click", () => {
        const compInfoTool = ALL_TOOLS.find((t) => t.id === "s3-comp-info");
        if (compInfoTool) {
            executeTool(compInfoTool, {}, dom.btnQuickComp);
        }
    });

    dom.btnCloseComp.addEventListener("click", () => {
        dom.compCard.classList.remove("visible");
    });

    // Ngăn kéo Log & JSX Inspector
    dom.btnToggleConsole.addEventListener("click", () => {
        dom.consoleDrawer.classList.toggle("open");
    });

    dom.btnCloseConsole.addEventListener("click", () => {
        dom.consoleDrawer.classList.remove("open");
    });

    dom.btnToggleJsx.addEventListener("click", () => {
        const visible = dom.jsxPreviewBox.classList.toggle("visible");
        dom.btnToggleJsx.classList.toggle("active", visible);
    });

    dom.btnClearLog.addEventListener("click", () => {
        dom.logList.innerHTML = "";
        appendLog("Đã làm sạch nhật ký.", getBridgeMode() === "ae" ? "info" : "preview");
    });

    // Hộp thoại cấu hình thông số
    dom.btnModalClose.addEventListener("click", closeConfigModal);
    dom.btnModalCancel.addEventListener("click", closeConfigModal);

    dom.configModal.addEventListener("click", (e) => {
        if (e.target === dom.configModal) {
            closeConfigModal();
        }
    });

    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && dom.configModal.classList.contains("open")) {
            closeConfigModal();
        }
    });

    dom.configForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!activeModalState) return;

        const { tool, buttonEl } = activeModalState;
        const params = {};

        for (const field of tool.config.fields) {
            const el = dom.configForm.elements.namedItem(field.name);
            if (!el) continue;
            if (field.type === "checkbox") {
                params[field.name] = el.checked;
            } else if (field.type === "number") {
                params[field.name] = parseFloat(el.value);
            } else {
                params[field.name] = el.value;
            }
        }

        savedToolParams.set(tool.id, params);
        closeConfigModal();
        executeTool(tool, params, buttonEl);
    });
}

// Khởi chạy
renderAllGroups();
bindEvents();

initAEBridge((mode) => {
    updateEnvironmentBadge(mode);
    if (mode === "ae") {
        appendLog("Đã kết nối thành công với Adobe After Effects CEP.", "success");
    } else if (mode === "preview") {
        appendLog("Đang chạy ở Preview Mode trên trình duyệt (bấm thử mọi nút để kiểm tra UI & xem JSX).", "preview");
    }
});
