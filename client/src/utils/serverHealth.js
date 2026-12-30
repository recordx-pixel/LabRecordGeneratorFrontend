const RAW_API_URL = (import.meta.env?.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");

// Root URL of the backend (e.g. "https://recordx-backend.onrender.com/").
export const BACKEND_ROOT_URL = `${RAW_API_URL.replace(/\/api$/i, "")}/`;

const WAKEUP_CONTENT_PATTERN =
    /service waking|waking up|application loading|starting up|please wait|bad gateway|service unavailable|gateway timeout|temporarily unavailable/i;

const EXPRESS_READY_PATTERN =
    /recordx backend is running|"status"\s*:\s*"ready"|<pre>\s*Cannot GET \/\s*<\/pre>/i;

/**
 * Inspect the HTTP response & webpage content returned by the backend root URL
 * to determine whether the Render free instance is awake or still waking up.
 *
 * Returns: "ready" | "slow"
 */
export function classifyBackendRootResponse(status, contentType, bodyText) {
    const text = String(bodyText || "");

    // Explicit RecordX JSON response or Express's default `Cannot GET /` means Node/Express is awake.
    if (EXPRESS_READY_PATTERN.test(text)) {
        return "ready";
    }

    // Typical Render cold-start / proxy wake-up HTML page or gateway statuses.
    if (status === 502 || status === 503 || status === 504 || status === 0) {
        return "slow";
    }
    if (WAKEUP_CONTENT_PATTERN.test(text)) {
        return "slow";
    }

    // Any other healthy 2xx JSON response from the backend counts as ready.
    if (status >= 200 && status < 300 && /json/i.test(contentType || "")) {
        return "ready";
    }

    // Unknown HTML page (e.g. Render interstitial) -> treat as still waking up.
    return "slow";
}

/**
 * Send a request to the backend root URL and determine status from its webpage content.
 */
export async function checkBackendRootStatus({ signal, timeoutMs = 15000 } = {}) {
    const controller = new AbortController();
    const onOuterAbort = () => controller.abort();
    if (signal) {
        if (signal.aborted) {
            return { status: "slow", httpStatus: 0 };
        }
        signal.addEventListener("abort", onOuterAbort, { once: true });
    }

    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(BACKEND_ROOT_URL, {
            method: "GET",
            cache: "no-store",
            signal: controller.signal
        });
        const contentType = response.headers.get("content-type") || "";
        const bodyText = await response.text();
        const status = classifyBackendRootResponse(response.status, contentType, bodyText);
        return {
            status,
            httpStatus: response.status,
            bodySnippet: bodyText.slice(0, 120)
        };
    } catch {
        return { status: "slow", httpStatus: 0, bodySnippet: "" };
    } finally {
        clearTimeout(timer);
        if (signal) {
            signal.removeEventListener("abort", onOuterAbort);
        }
    }
}

/**
 * Poll the backend root URL until its webpage content indicates the server is ready
 * (or until maxWaitMs elapses / signal is aborted).
 */
export async function waitForBackendReady({
    onStatusChange,
    signal,
    maxWaitMs = 50000,
    pollIntervalMs = 3000
} = {}) {
    const startedAt = Date.now();

    while (Date.now() - startedAt < maxWaitMs) {
        if (signal?.aborted) return false;

        const result = await checkBackendRootStatus({
            signal,
            timeoutMs: Math.min(12000, Math.max(3000, maxWaitMs - (Date.now() - startedAt)))
        });

        if (signal?.aborted) return false;

        if (result.status === "ready") {
            onStatusChange?.("ready");
            return true;
        }

        onStatusChange?.("slow");

        if (Date.now() - startedAt + pollIntervalMs >= maxWaitMs) {
            break;
        }
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }

    return false;
}
