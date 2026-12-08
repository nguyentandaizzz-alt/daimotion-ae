/**
 * app.js — Điều phối giao diện QUICK FORM SUITE (v3.3).
 * - Tải động kèm ?t=... chống cache CEF 100% cho toàn bộ cây module JS & JSX
 * - Các nút có bảng Setting gọi trực tiếp cửa sổ ScriptUI nổi (palette) trong AE, giữ mở liên tục
 */

const BUST = (typeof window !== "undefined" && window.__QF_BUST) || Date.now();
const Q = `?t=${encodeURIComponent(BUST)}`;

const POPOUT_SVG = `<svg width="10" height="10" viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3h4v4"/><path d="M13 3L7.5 8.5"/><path d="M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1H6.5"/></svg>`;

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

Promise.all([import(`./scripts.js${Q}`), import(`./bridge.js${Q}`)])
    .then(async ([scriptsMod, bridgeMod]) => {
        const { TOOL_GROUPS, ALL_TOOLS } = await scriptsMod.loadToolGroups(BUST);
        const { initAEBridge, runInAE, getBridgeMode } = bridgeMod;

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
            statusMsg: document.getElementById("status-msg")
        };

        function flashBadge() {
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
                dom.envText.textContent = "Preview";
                setStatus("Preview Mode — Đang mở ngoài AE", "preview");
            } else {
                dom.envText.textContent = "AE...";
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

        async function executeTool(tool, buttonEl) {
            const displayLabel = tool.shortLabel || tool.title;
            const jsxCode = tool.buildJsx();
            dom.jsxPreviewBox.textContent = jsxCode.trim();

            flashBadge();
            if (buttonEl) {
                buttonEl.classList.add("triggered");
                buttonEl.disabled = true;
            }

            setStatus(`Đang chạy: ${displayLabel}...`, "running");

            try {
                const previewFallback = tool.previewMock || {
                    ok: true,
                    message: tool.hasPalette
                        ? `[Preview Mode] Bung cửa sổ Setting nổi "${displayLabel}" ngoài Dock Panel trong AE.`
                        : `[Preview Mode] Đã mô phỏng lệnh "${displayLabel}". Mở trong After Effects để chạy thật.`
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

        function renderAllGroups() {
            dom.groupsRoot.innerHTML = "";

            for (const group of TOOL_GROUPS) {
                const section = document.createElement("section");
                section.className = "tool-group";
                section.dataset.groupId = group.id;

                const header = document.createElement("div");
                header.className = "group-header";
                header.innerHTML = `
                    <span class="group-dot" aria-hidden="true"></span>
                    <span class="group-eyebrow"></span>
                    <div class="group-line"></div>
                    <span class="group-sub"></span>
                `;
                header.querySelector(".group-eyebrow").textContent = group.eyebrow;
                header.querySelector(".group-sub").textContent = group.subtitle || "";

                const grid = document.createElement("div");
                grid.className = group.layout === "keyfast" ? "grid-keyfast" : "grid-sheet";

                for (const tool of group.tools) {
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.id = tool.id;
                    btn.title = tool.tooltip || tool.title;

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

                        if (tool.hasPalette) {
                            const dot = document.createElement("span");
                            dot.className = "cfg-dot";
                            dot.innerHTML = POPOUT_SVG;
                            dot.title = "Mở bảng Setting nổi ngoài Dock Panel";
                            btn.appendChild(dot);
                        }
                    } else {
                        btn.className = `sheet-btn ${tool.variant === "accent" ? "sheet-btn--accent" : ""}`.trim();

                        const txt = document.createElement("span");
                        txt.className = "sheet-btn-text";
                        txt.textContent = tool.title;
                        btn.appendChild(txt);

                        if (tool.hasPalette) {
                            const dot = document.createElement("span");
                            dot.className = "cfg-dot";
                            dot.innerHTML = POPOUT_SVG;
                            dot.title = "Mở bảng Setting nổi ngoài Dock Panel";
                            btn.appendChild(dot);
                        }
                    }

                    btn.addEventListener("click", () => executeTool(tool, btn));
                    grid.appendChild(btn);
                }

                section.appendChild(header);
                section.appendChild(grid);
                dom.groupsRoot.appendChild(section);
            }
        }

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

        dom.searchInput.addEventListener("input", (e) => filterTools(e.target.value));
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

        dom.btnQuickComp.addEventListener("click", () => {
            const compInfoTool = ALL_TOOLS.find((t) => t.id === "s3-comp-info");
            if (compInfoTool) executeTool(compInfoTool, dom.btnQuickComp);
        });

        dom.btnCloseComp.addEventListener("click", () => {
            dom.compCard.classList.remove("visible");
        });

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

        renderAllGroups();

        initAEBridge((mode) => {
            updateEnvironmentBadge(mode);
            if (mode === "ae") {
                appendLog("QUICK FORM SUITE (v3.3) đã kết nối với After Effects.", "success");
            } else if (mode === "preview") {
                appendLog("QUICK FORM SUITE (v3.3) đang chạy ở Preview Mode.", "preview");
            }
        });
    })
    .catch((err) => {
        console.error("Failed to initialize QUICK FORM SUITE:", err);
    });
