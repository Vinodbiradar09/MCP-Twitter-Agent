import assert from "node:assert/strict";
import test from "node:test";
import { buildXquikHeaders, createPost, getXquikConfig } from "./mcp.tool.js";

test("buildXquikHeaders uses x-api-key for Xquik keys", () => {
    assert.deepEqual(buildXquikHeaders("xq_test"), {
        "content-type": "application/json",
        "x-api-key": "xq_test"
    });
});

test("buildXquikHeaders uses bearer auth for non-Xquik keys", () => {
    assert.deepEqual(buildXquikHeaders("token_test"), {
        authorization: "Bearer token_test",
        "content-type": "application/json"
    });
});

test("getXquikConfig accepts Hermes Tweet aliases", () => {
    assert.deepEqual(getXquikConfig({
        HERMES_TWEET_ACCOUNT: "@agent",
        HERMES_TWEET_API_KEY: "token_test",
        XQUIK_BASE_URL: "https://example.test/"
    }), {
        account: "@agent",
        apiKey: "token_test",
        baseUrl: "https://example.test",
        enabled: true
    });
});

test("createPost sends Hermes Tweet requests when an API key is configured", async () => {
    const calls = [];
    const result = await createPost("Ship the update", {
        env: {
            XQUIK_ACCOUNT: "@agent",
            XQUIK_API_KEY: "xq_test",
            XQUIK_BASE_URL: "https://api.example.test"
        },
        fetch: async (url, options) => {
            calls.push({ url, options });

            return {
                ok: true,
                json: async () => ({ data: { id: "tweet_123" } })
            };
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.example.test/api/v1/x/tweets");
    assert.equal(calls[0].options.method, "POST");
    assert.deepEqual(calls[0].options.headers, {
        "content-type": "application/json",
        "x-api-key": "xq_test"
    });
    assert.deepEqual(JSON.parse(calls[0].options.body), {
        account: "@agent",
        text: "Ship the update"
    });
    assert.equal(
        result.content[0].text,
        'Successfully tweeted with Hermes Tweet: "Ship the update" - Tweet ID: tweet_123'
    );
});

test("createPost reports missing Hermes Tweet account configuration", async () => {
    const result = await createPost("Ship the update", {
        env: {
            XQUIK_API_KEY: "xq_test"
        },
        fetch: async () => {
            throw new Error("fetch should not be called");
        }
    });

    assert.equal(
        result.content[0].text,
        "Failed to create tweet: XQUIK_ACCOUNT or HERMES_TWEET_ACCOUNT is required for Hermes Tweet posting."
    );
});

test("createPost keeps the existing Twitter API path without Hermes Tweet config", async () => {
    const result = await createPost("Keep the fallback", {
        env: {},
        twitterClient: {
            v2: {
                tweet: async (status) => {
                    assert.equal(status, "Keep the fallback");

                    return { data: { id: "tw_456" } };
                }
            }
        }
    });

    assert.equal(
        result.content[0].text,
        'Successfully tweeted with Twitter API: "Keep the fallback" - Tweet ID: tw_456'
    );
});
