import sanitizeHtml from "sanitize-html";
import { ApiError } from "./apierror.js";

const ADAPTION_BASE_URL = "https://api.prod.adaptionlabs.ai/api/v1";

const getApiKey = () => {
    const key = process.env.ADAPTION_API_KEY;
    if (!key) {
        throw new ApiError(500, "ADAPTION_API_KEY is not configured");
    }
    return key;
};

export const htmlToPlainText = (html = "") => {
    const stripped = sanitizeHtml(html, {
        allowedTags: [],
        allowedAttributes: {},
    });
    return stripped.replace(/\s+/g, " ").trim();
};

export const parseModelJson = (rawText) => {
    if (!rawText || typeof rawText !== "string") return null;

    const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

    try {
        return JSON.parse(cleaned);
    } catch {
        const firstBrace = cleaned.indexOf("{");
        const lastBrace = cleaned.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            try {
                return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
            } catch {
                return null;
            }
        }
        return null;
    }
};

export const callAdaptionChat = async ({
    model,
    messages,
    reasoningEffort = "none",
    maxCompletionTokens = 4096,
    temperature = 0.5,
    timeoutMs = 55000,
}) => {
    const apiKey = getApiKey();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const payload = {
            model,
            messages,
            max_completion_tokens: maxCompletionTokens,
            temperature,
        };

        if (reasoningEffort) {
            payload.reasoning_effort = reasoningEffort;
        }

        const response = await fetch(`${ADAPTION_BASE_URL}/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const upstreamMessage =
                data?.error?.message ||
                data?.detail ||
                `Adaption API request failed (${response.status})`;
            console.error("Adaption Chat Error:", response.status, JSON.stringify(data));
            throw new ApiError(
                response.status >= 400 && response.status < 500 ? response.status : 502,
                upstreamMessage
            );
        }

        const choice = data?.choices?.[0];
        const msg = choice?.message;
        const text = Array.isArray(msg?.content)
            ? msg.content
                  .map((part) => (typeof part === "string" ? part : part?.text || ""))
                  .join("\n")
                  .trim()
            : typeof msg?.content === "string"
              ? msg.content.trim()
              : "";

        return {
            text,
            finishReason: choice?.finish_reason || null,
            modelUsed: data?.model || model,
            usage: data?.usage || null,
            raw: data,
        };
    } catch (error) {
        if (error instanceof ApiError) throw error;
        if (error?.name === "AbortError") {
            throw new ApiError(504, "AI request timed out");
        }
        throw new ApiError(502, "Failed to reach Adaption AI");
    } finally {
        clearTimeout(timeoutId);
    }
};

export const extractResponsesTextAndCitations = (data) => {
    let text = typeof data?.output_text === "string" ? data.output_text.trim() : "";
    const citationMap = new Map();

    if (Array.isArray(data?.output)) {
        const textChunks = [];

        for (const item of data.output) {
            if (item?.type === "web_search_call" && Array.isArray(item?.results)) {
                for (const res of item.results) {
                    if (res?.url && !citationMap.has(res.url)) {
                        citationMap.set(res.url, {
                            title: res.title || res.url,
                            url: res.url,
                        });
                    }
                }
            }

            if (Array.isArray(item?.content)) {
                for (const part of item.content) {
                    if (part?.type === "output_text" && typeof part?.text === "string") {
                        textChunks.push(part.text);
                    }
                    if (Array.isArray(part?.annotations)) {
                        for (const ann of part.annotations) {
                            if (ann?.type === "url_citation" && ann?.url) {
                                citationMap.set(ann.url, {
                                    title: ann.title || ann.url,
                                    url: ann.url,
                                });
                            }
                        }
                    }
                }
            }
        }

        if (!text && textChunks.length > 0) {
            text = textChunks.join("\n").trim();
        }
    }

    return {
        text,
        citations: Array.from(citationMap.values()),
    };
};

export const callAdaptionResponses = async ({
    model,
    instructions,
    input,
    tools = [],
    maxToolCalls = 6,
    maxOutputTokens = 6000,
    temperature = 0.2,
    timeoutMs = 58000,
}) => {
    const apiKey = getApiKey();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const body = {
            model,
            instructions,
            input,
            max_output_tokens: maxOutputTokens,
            temperature,
            store: false,
        };

        if (tools.length > 0) {
            body.tools = tools;
            body.max_tool_calls = maxToolCalls;
        }

        const response = await fetch(`${ADAPTION_BASE_URL}/responses`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(body),
            signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const upstreamMessage =
                data?.error?.message ||
                data?.detail ||
                `Adaption Responses API failed (${response.status})`;
            console.error("Adaption Responses Error:", response.status, JSON.stringify(data));
            throw new ApiError(
                response.status >= 400 && response.status < 500 ? response.status : 502,
                upstreamMessage
            );
        }

        const { text, citations } = extractResponsesTextAndCitations(data);

        return {
            text,
            citations,
            modelUsed: data?.model || model,
            usage: data?.usage || null,
            raw: data,
        };
    } catch (error) {
        if (error instanceof ApiError) throw error;
        if (error?.name === "AbortError") {
            throw new ApiError(504, "AI verification request timed out");
        }
        throw new ApiError(502, "Failed to reach Adaption AI");
    } finally {
        clearTimeout(timeoutId);
    }
};
