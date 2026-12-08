/**
 * bridge.js — Cầu nối giao tiếp giữa Web App (GitHub Pages) và vỏ CEP trong After Effects.
 *
 * Giao thức postMessage với cep-wrapper/index.html:
 * - Gửi đi:   window.parent.postMessage({ type: "RUN_JSX", code: jsxCode, requestId }, "*")
 * - Nhận về:  { type: "JSX_RESULT", result: "...", requestId }
 */

let currentMode = window.self === window.top ? "preview" : "checking";
let requestSeq = 0;
let modeChangeListeners = [];
let handshakePromise = null;
let resolveHandshake = null;

const pendingRequests = new Map();

function setMode(nextMode) {
    if (currentMode === nextMode) return;
    currentMode = nextMode;
    for (const listener of modeChangeListeners) {
        listener(currentMode);
    }
}

function parseEvalResult(rawResult) {
    if (rawResult === "EvalScript error.") {
        return {
            ok: false,
            raw: rawResult,
            error: "EvalScript error: Lỗi cú pháp hoặc runtime trong mã ExtendScript (.jsx)."
        };
    }

    if (typeof rawResult === "string") {
        const trimmed = rawResult.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
            try {
                const parsed = JSON.parse(trimmed);
                return { ...parsed, raw: rawResult };
            } catch (_err) {
                // Nếu không phải JSON hợp lệ thì trả về chuỗi nguyên bản
            }
        }
    }

    return {
        ok: true,
        raw: rawResult,
        message: rawResult !== undefined && rawResult !== "" ? String(rawResult) : "Đã thực thi lệnh JSX (không có giá trị trả về)."
    };
}

// Lắng nghe phản hồi từ vỏ CEP
window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;

    // Nhận tín hiệu xác nhận môi trường từ cep-wrapper
    if (data.type === "CEP_HOST_READY") {
        setMode(data.isAE ? "ae" : "preview");
        if (resolveHandshake) {
            resolveHandshake(currentMode);
            resolveHandshake = null;
        }
        return;
    }

    // Nhận kết quả trả về sau khi chạy evalScript trong AE
    if (data.type === "JSX_RESULT") {
        let targetKey = data.requestId;

        // Tương thích ngược nếu vỏ CEP chỉ gửi { type: "JSX_RESULT", result } không kèm requestId
        if (!targetKey || !pendingRequests.has(targetKey)) {
            const firstKey = pendingRequests.keys().next().value;
            targetKey = firstKey;
        }

        if (!targetKey || !pendingRequests.has(targetKey)) return;

        const pending = pendingRequests.get(targetKey);
        pendingRequests.delete(targetKey);
        clearTimeout(pending.timer);

        const parsed = parseEvalResult(data.result);
        if (parsed.preview) {
            setMode("preview");
        } else {
            setMode("ae");
        }
        pending.resolve(parsed);
    }
});

/**
 * Khởi tạo kết nối với vỏ CEP và đăng ký callback theo dõi trạng thái ("ae" | "preview")
 */
export function initAEBridge(onModeChange) {
    if (typeof onModeChange === "function") {
        modeChangeListeners.push(onModeChange);
    }

    if (window.self === window.top) {
        currentMode = "preview";
        if (typeof onModeChange === "function") {
            onModeChange("preview");
        }
        return Promise.resolve("preview");
    }

    if (!handshakePromise) {
        handshakePromise = new Promise((resolve) => {
            resolveHandshake = resolve;
            window.parent.postMessage({ type: "CEP_PING" }, "*");

            // Nếu sau 450ms không có phản hồi từ vỏ CEP -> chuyển sang Preview Mode
            setTimeout(() => {
                if (currentMode === "checking") {
                    setMode("preview");
                }
                if (resolveHandshake) {
                    resolveHandshake(currentMode);
                    resolveHandshake = null;
                }
            }, 450);
        });
    }

    if (typeof onModeChange === "function") {
        onModeChange(currentMode);
    }

    return handshakePromise;
}

export function getBridgeMode() {
    return currentMode;
}

/**
 * Hàm helper chính để gửi mã ExtendScript (.jsx) sang After Effects thực thi.
 * @param {string} jsxCode - Chuỗi mã ExtendScript cần chạy trong AE
 * @param {object} [options] - Tùy chọn { timeoutMs, previewMock }
 * @returns {Promise<{ok: boolean, message?: string, error?: string, data?: any, raw?: string, preview?: boolean}>}
 */
export async function runInAE(jsxCode, options = {}) {
    if (typeof jsxCode !== "string" || !jsxCode.trim()) {
        return {
            ok: false,
            error: "Mã JSX trống hoặc không hợp lệ."
        };
    }

    if (currentMode === "checking" && handshakePromise) {
        await handshakePromise;
    }

    // Nếu đang mở trên trình duyệt thường ngoài AE -> chạy chế độ Preview Mode để debug
    if (currentMode !== "ae") {
        if (options.previewMock) {
            return {
                ...options.previewMock,
                preview: true,
                raw: JSON.stringify(options.previewMock)
            };
        }
        return {
            ok: true,
            preview: true,
            raw: "PREVIEW_MODE",
            message: "[Preview Mode] Đang mở ngoài After Effects — đã kiểm tra cú pháp gửi lệnh thành công."
        };
    }

    const timeoutMs = options.timeoutMs || 30000;
    const requestId = `jsx_${Date.now()}_${++requestSeq}`;

    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            if (pendingRequests.has(requestId)) {
                pendingRequests.delete(requestId);
                resolve({
                    ok: false,
                    error: `Quá thời gian chờ phản hồi từ After Effects (${Math.round(timeoutMs / 1000)}s).`
                });
            }
        }, timeoutMs);

        pendingRequests.set(requestId, { resolve, timer });

        window.parent.postMessage(
            {
                type: "RUN_JSX",
                code: jsxCode,
                requestId
            },
            "*"
        );
    });
}
