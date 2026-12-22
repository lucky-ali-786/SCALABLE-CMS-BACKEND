import mongoose from "mongoose";
import { asynchandler } from "../utils/asynchandler.js";
import { ApiError } from "../utils/apierror.js";
import { Apiresponse } from "../utils/Apiresponse.js";
import { Post } from "../models/posts.models.js";
import {
    callAdaptionChat,
    callAdaptionResponses,
    htmlToPlainText,
    parseModelJson,
} from "../utils/adaptionClient.js";

const SUPPORTED_LANGUAGES = new Set([
    "English",
    "Hindi",
    "Hinglish",
    "Bengali",
    "Marathi",
    "Telugu",
    "Tamil",
    "Gujarati",
    "Urdu",
    "Kannada",
    "Odia",
    "Malayalam",
    "Punjabi",
    "Assamese",
]);

const DEPTH_CONFIG = {
    low: {
        defaultModel: "qwen3.5-397b",
        reasoningEffort: "none",
        maxTokens: 2048,
        stylePrompt:
            "Provide a crisp, fast summary (120-180 words) covering only the core thesis and 3 short key takeaways.",
    },
    medium: {
        defaultModel: "qwen-SEA-LION-v5-397b-a17b-plus",
        reasoningEffort: "none",
        maxTokens: 4096,
        stylePrompt:
            "Provide a clear, balanced explanation (220-320 words) that simplifies jargon with natural phrasing, plus 4-5 actionable key takeaways.",
    },
    high: {
        defaultModel: "deepseek-v4.1-flash-1017",
        reasoningEffort: "high",
        maxTokens: 8192,
        stylePrompt:
            "Provide a thorough, high-reasoning deep-dive breakdown (350-500 words) explaining underlying mechanisms, trade-offs, and implications, plus 5-6 detailed key takeaways.",
    },
};

const ALLOWED_EXPLAIN_MODELS = new Set([
    "qwen3.5-397b",
    "qwen-SEA-LION-v5-397b-a17b-plus",
    "deepseek-v4.1-flash-1017",
    "glm-5.2",
]);

const VALID_VERDICTS = new Set(["verified", "partially_true", "disputed", "unverified"]);

const getReadablePost = async (postId, user) => {
    if (!postId?.trim() || !mongoose.isValidObjectId(postId)) {
        throw new ApiError(400, "Valid Post ID is required");
    }

    const post = await Post.findById(postId).lean();
    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    const isOwnerOrAdmin =
        user &&
        (user._id?.toString() === post.userId?.toString() || user.role === "admin");

    if (post.status !== "active" && !isOwnerOrAdmin) {
        throw new ApiError(403, "You are not allowed to access this post");
    }

    const plainText = htmlToPlainText(post.content);
    if (!plainText) {
        throw new ApiError(400, "Post has no text content to analyze");
    }

    return {
        title: post.title,
        plainText: plainText.slice(0, 18000),
    };
};

const explainPost = asynchandler(async (req, res) => {
    const { postId } = req.params;
    const rawLanguage = req.body?.language || "English";
    const rawDepth = (req.body?.depth || "low").toLowerCase();
    const rawModel = req.body?.model;

    const language = SUPPORTED_LANGUAGES.has(rawLanguage) ? rawLanguage : "English";
    const depth = DEPTH_CONFIG[rawDepth] ? rawDepth : "low";
    const config = DEPTH_CONFIG[depth];
    const selectedModel =
        rawModel && ALLOWED_EXPLAIN_MODELS.has(rawModel) ? rawModel : config.defaultModel;

    const { title, plainText } = await getReadablePost(postId, req.user);

    const languageInstruction =
        language === "Hinglish"
            ? "Write in natural conversational Hinglish (Hindi written in Latin/English script mixed with everyday English tech terms)."
            : `Write the entire response strictly in natural, fluent ${language} (using its native script where applicable).`;

    const systemPrompt = [
        "You are an expert editorial educator who explains blog posts accurately without inventing facts not present in the article.",
        languageInstruction,
        config.stylePrompt,
        'Return ONLY valid JSON with exactly two keys: "summary" (string, paragraphs separated by \\n\\n) and "keyTakeaways" (array of concise strings).',
        "Do not wrap the JSON in markdown code fences or include any text outside the JSON object.",
    ].join(" ");

    const messages = [
        { role: "system", content: systemPrompt },
        {
            role: "user",
            content: `Title: ${title}\n\nArticle:\n${plainText}`,
        },
    ];

    let result = await callAdaptionChat({
        model: selectedModel,
        reasoningEffort: config.reasoningEffort,
        maxCompletionTokens: config.maxTokens,
        temperature: 0.4,
        messages,
    });

    if (!result.text) {
        console.error(
            "Adaption Primary Explain Empty:",
            JSON.stringify({
                model: selectedModel,
                finishReason: result.finishReason,
                usage: result.usage,
            })
        );

        const fallbackModel =
            selectedModel === "qwen3.5-397b" ? "deepseek-v4.1-flash-1017" : "qwen3.5-397b";

        result = await callAdaptionChat({
            model: fallbackModel,
            reasoningEffort: "none",
            maxCompletionTokens: Math.max(config.maxTokens, 4096),
            temperature: 0.4,
            messages,
        });
    }

    if (!result.text) {
        console.error(
            "Adaption Fallback Explain Empty:",
            JSON.stringify({
                model: result.modelUsed,
                finishReason: result.finishReason,
                usage: result.usage,
                message: result.raw?.choices?.[0]?.message,
            })
        );
        throw new ApiError(502, "AI returned an empty explanation");
    }

    const parsed = parseModelJson(result.text);

    const summary =
        typeof parsed?.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : result.text;

    const keyTakeaways = Array.isArray(parsed?.keyTakeaways)
        ? parsed.keyTakeaways
              .filter((item) => typeof item === "string" && item.trim())
              .map((item) => item.trim())
        : [];

    return res.status(200).json(
        new Apiresponse(
            200,
            {
                summary,
                keyTakeaways,
                language,
                depth,
                modelUsed: result.modelUsed,
            },
            "Post explained successfully"
        )
    );
});

const factCheckPost = asynchandler(async (req, res) => {
    const { postId } = req.params;
    const { title, plainText } = await getReadablePost(postId, req.user);

    const factCheckModel = process.env.ADAPTION_FACT_CHECK_MODEL || "glm-5.2";

    const instructions = [
        "You are an objective fact-checker with live web search access.",
        "Read the blog post and extract up to 5 concrete, verifiable factual claims (statistics, dates, technical specs, historical facts, or named attributions). Ignore subjective opinions.",
        "Use web_search to verify each claim against authoritative, up-to-date sources.",
        "Return ONLY a valid JSON object matching this exact schema:",
        '{ "overallVerdict": "Mostly Accurate" | "Mixed" | "Needs Review" | "No Verifiable Claims", "summary": "1-2 sentence overall assessment", "claims": [ { "claim": "short quote or paraphrase of the claim", "verdict": "verified" | "partially_true" | "disputed" | "unverified", "explanation": "concise evidence-based reason", "sources": [ { "title": "source title", "url": "https://..." } ] } ] }',
        'If the article contains no verifiable factual claims, return an empty claims array and overallVerdict "No Verifiable Claims".',
        "Output raw JSON only with no markdown fences.",
    ].join(" ");

    const result = await callAdaptionResponses({
        model: factCheckModel,
        instructions,
        input: `Title: ${title}\n\nArticle:\n${plainText}`,
        tools: [{ type: "web_search", search_context_size: "medium" }],
        maxToolCalls: 6,
        maxOutputTokens: 6000,
        temperature: 0.2,
        timeoutMs: 58000,
    });

    if (!result.text) {
        console.error("Adaption Empty FactCheck Payload:", JSON.stringify(result.raw));
        throw new ApiError(502, "AI returned an empty fact-check response");
    }

    const parsed = parseModelJson(result.text);

    if (!parsed || typeof parsed !== "object") {
        throw new ApiError(502, "Failed to parse structured fact-check output");
    }

    const normalizedClaims = Array.isArray(parsed.claims)
        ? parsed.claims
              .filter((c) => c && typeof c.claim === "string" && c.claim.trim())
              .map((c) => {
                  const rawVerdict = String(c.verdict || "unverified").toLowerCase().trim();
                  const verdict =
                      rawVerdict === "false"
                          ? "disputed"
                          : VALID_VERDICTS.has(rawVerdict)
                            ? rawVerdict
                            : "unverified";

                  const claimSources = Array.isArray(c.sources)
                      ? c.sources
                            .filter((s) => s && typeof s.url === "string" && /^https?:\/\//i.test(s.url))
                            .map((s) => ({
                                title: (s.title || s.url).trim(),
                                url: s.url.trim(),
                            }))
                      : [];

                  return {
                      claim: c.claim.trim(),
                      verdict,
                      explanation: typeof c.explanation === "string" ? c.explanation.trim() : "",
                      sources: claimSources.length > 0 ? claimSources : result.citations.slice(0, 2),
                  };
              })
        : [];

    const overallVerdict =
        typeof parsed.overallVerdict === "string" && parsed.overallVerdict.trim()
            ? parsed.overallVerdict.trim()
            : normalizedClaims.length === 0
              ? "No Verifiable Claims"
              : "Mixed";

    const summary =
        typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : "Fact-check completed using live web sources.";

    return res.status(200).json(
        new Apiresponse(
            200,
            {
                overallVerdict,
                summary,
                claims: normalizedClaims,
                modelUsed: result.modelUsed,
            },
            "Post fact-checked successfully"
        )
    );
});

export { explainPost, factCheckPost };
