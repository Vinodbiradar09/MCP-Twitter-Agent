const DEFAULT_XQUIK_BASE_URL = "https://xquik.com";
const XQUIK_TWEET_PATH = "/api/v1/x/tweets";

let dotenvLoadPromise;

function defaultImporter(specifier) {
    return import(specifier);
}

async function loadDotenv(importer = defaultImporter) {
    if (!dotenvLoadPromise) {
        dotenvLoadPromise = importer("dotenv")
            .then((module) => {
                module.config();
            })
            .catch(() => undefined);
    }

    await dotenvLoadPromise;
}

function trimTrailingSlash(value) {
    return value.replace(/\/+$/, "");
}

export function buildXquikHeaders(apiKey) {
    if (apiKey.startsWith("xq_")) {
        return {
            "content-type": "application/json",
            "x-api-key": apiKey
        };
    }

    return {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
    };
}

export function getXquikConfig(env = process.env) {
    const apiKey = env.XQUIK_API_KEY || env.HERMES_TWEET_API_KEY || "";
    const account = env.XQUIK_ACCOUNT || env.HERMES_TWEET_ACCOUNT || "";
    const baseUrl = trimTrailingSlash(env.XQUIK_BASE_URL || DEFAULT_XQUIK_BASE_URL);

    return {
        account,
        apiKey,
        baseUrl,
        enabled: Boolean(apiKey)
    };
}

function extractTweetId(payload) {
    return payload?.data?.id
        || payload?.tweet?.id
        || payload?.id
        || payload?.data?.tweetId
        || payload?.tweetId
        || "";
}

function formatSuccess(status, tweetId, backend) {
    const idSuffix = tweetId ? ` - Tweet ID: ${tweetId}` : "";

    return `Successfully tweeted with ${backend}: "${status}"${idSuffix}`;
}

function formatFailure(error) {
    const message = error?.message || String(error);

    return `Failed to create tweet: ${message}`;
}

function asToolResult(text) {
    return {
        content: [
            {
                type: "text",
                text
            }
        ]
    };
}

export async function createXquikPost(status, options = {}) {
    const env = options.env || process.env;
    const config = getXquikConfig(env);

    if (!config.apiKey) {
        throw new Error("XQUIK_API_KEY or HERMES_TWEET_API_KEY is required.");
    }

    if (!config.account) {
        throw new Error("XQUIK_ACCOUNT or HERMES_TWEET_ACCOUNT is required for Hermes Tweet posting.");
    }

    const fetchImpl = options.fetch || globalThis.fetch;

    if (typeof fetchImpl !== "function") {
        throw new Error("A fetch implementation is required for Hermes Tweet posting.");
    }

    const response = await fetchImpl(`${config.baseUrl}${XQUIK_TWEET_PATH}`, {
        method: "POST",
        headers: buildXquikHeaders(config.apiKey),
        body: JSON.stringify({
            account: config.account,
            text: status
        })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
        const detail = payload?.error || payload?.message || response.statusText || "Xquik request failed.";
        throw new Error(`Hermes Tweet request failed with ${response.status}: ${detail}`);
    }

    return {
        backend: "Hermes Tweet",
        tweetId: extractTweetId(payload)
    };
}

export async function createTwitterPost(status, options = {}) {
    const env = options.env || process.env;
    const twitterClient = options.twitterClient || await createTwitterClient(env, options.importer);
    const newPost = await twitterClient.v2.tweet(status);

    return {
        backend: "Twitter API",
        tweetId: newPost?.data?.id || ""
    };
}

async function createTwitterClient(env, importer = defaultImporter) {
    const { TwitterApi } = await importer("twitter-api-v2");

    return new TwitterApi({
        appKey: env.TWITTER_API_KEY,
        appSecret: env.TWITTER_API_SECRET,
        accessToken: env.TWITTER_ACCESS_TOKEN,
        accessSecret: env.TWITTER_ACCESS_TOKEN_SECRET
    });
}

export async function createPost(status, options = {}) {
    try {
        if (!options.env) {
            await loadDotenv(options.importer);
        }

        const env = options.env || process.env;
        const result = getXquikConfig(env).enabled
            ? await createXquikPost(status, { ...options, env })
            : await createTwitterPost(status, { ...options, env });

        return asToolResult(formatSuccess(status, result.tweetId, result.backend));
    } catch (error) {
        return asToolResult(formatFailure(error));
    }
}
