const DEFAULT_GETXAPI_BASE_URL = "https://api.getxapi.com";
const GETXAPI_TWEET_PATH = "/twitter/tweet";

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

export function buildGetxapiHeaders(apiKey) {
    return {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
    };
}

export function getGetxapiConfig(env = process.env) {
    const apiKey = env.GETXAPI_API_KEY || "";
    const account = env.GETXAPI_ACCOUNT || "";
    const baseUrl = trimTrailingSlash(env.GETXAPI_BASE_URL || DEFAULT_GETXAPI_BASE_URL);
    const actionsEnabled = String(env.GETXAPI_ENABLE_ACTIONS || "").toLowerCase() === "true";

    return {
        account,
        actionsEnabled,
        apiKey,
        baseUrl,
        enabled: Boolean(apiKey) && actionsEnabled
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

export async function createGetxapiPost(status, options = {}) {
    const env = options.env || process.env;
    const config = getGetxapiConfig(env);

    if (!config.apiKey) {
        throw new Error("GETXAPI_API_KEY is required.");
    }

    if (!config.actionsEnabled) {
        throw new Error("GETXAPI_ENABLE_ACTIONS=true is required to allow write operations.");
    }

    if (!config.account) {
        throw new Error("GETXAPI_ACCOUNT is required for GetXAPI posting.");
    }

    const fetchImpl = options.fetch || globalThis.fetch;

    if (typeof fetchImpl !== "function") {
        throw new Error("A fetch implementation is required for GetXAPI posting.");
    }

    const response = await fetchImpl(`${config.baseUrl}${GETXAPI_TWEET_PATH}`, {
        method: "POST",
        headers: buildGetxapiHeaders(config.apiKey),
        body: JSON.stringify({
            account: config.account,
            text: status
        })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
        const detail = payload?.error || payload?.message || response.statusText || "GetXAPI request failed.";
        throw new Error(`GetXAPI request failed with ${response.status}: ${detail}`);
    }

    return {
        backend: "GetXAPI",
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
        const result = getGetxapiConfig(env).enabled
            ? await createGetxapiPost(status, { ...options, env })
            : await createTwitterPost(status, { ...options, env });

        return asToolResult(formatSuccess(status, result.tweetId, result.backend));
    } catch (error) {
        return asToolResult(formatFailure(error));
    }
}
