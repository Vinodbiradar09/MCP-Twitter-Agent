import assert from "node:assert/strict";
import test from "node:test";
import { buildGetxapiHeaders, createPost, getGetxapiConfig } from "./mcp.tool.js";

test("buildGetxapiHeaders uses bearer auth", () => {
    assert.deepEqual(buildGetxapiHeaders("token_test"), {
        authorization: "Bearer token_test",
        "content-type": "application/json"
    });
});

test("getGetxapiConfig requires actions opt-in for writes", () => {
    assert.deepEqual(getGetxapiConfig({
        GETXAPI_ACCOUNT: "@agent",
        GETXAPI_API_KEY: "token_test",
        GETXAPI_BASE_URL: "https://example.test/"
    }), {
        account: "@agent",
        actionsEnabled: false,
        apiKey: "token_test",
        baseUrl: "https://example.test",
        enabled: false
    });
});

test("getGetxapiConfig enables when GETXAPI_ENABLE_ACTIONS=true", () => {
    const config = getGetxapiConfig({
        GETXAPI_ACCOUNT: "@agent",
        GETXAPI_API_KEY: "token_test",
        GETXAPI_ENABLE_ACTIONS: "true"
    });
    assert.equal(config.enabled, true);
    assert.equal(config.actionsEnabled, true);
});

test("createPost sends GetXAPI requests when an API key is configured and actions enabled", async () => {
    const calls = [];
    const result = await createPost("Ship the update", {
        env: {
            GETXAPI_ACCOUNT: "@agent",
            GETXAPI_API_KEY: "token_test",
            GETXAPI_ENABLE_ACTIONS: "true",
            GETXAPI_BASE_URL: "https://api.example.test"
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
    assert.equal(calls[0].url, "https://api.example.test/twitter/tweet");
    assert.equal(calls[0].options.method, "POST");
    assert.deepEqual(calls[0].options.headers, {
        authorization: "Bearer token_test",
        "content-type": "application/json"
    });
    assert.deepEqual(JSON.parse(calls[0].options.body), {
        account: "@agent",
        text: "Ship the update"
    });
    assert.equal(
        result.content[0].text,
        'Successfully tweeted with GetXAPI: "Ship the update" - Tweet ID: tweet_123'
    );
});

test("createPost reports missing GetXAPI account when actions enabled", async () => {
    const result = await createPost("Ship the update", {
        env: {
            GETXAPI_API_KEY: "token_test",
            GETXAPI_ENABLE_ACTIONS: "true"
        },
        fetch: async () => {
            throw new Error("fetch should not be called");
        }
    });

    assert.equal(
        result.content[0].text,
        "Failed to create tweet: GETXAPI_ACCOUNT is required for GetXAPI posting."
    );
});

test("createPost keeps the existing Twitter API path without GetXAPI config", async () => {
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

test("createPost keeps existing Twitter path when GetXAPI key set but actions not enabled", async () => {
    const result = await createPost("Read-default", {
        env: {
            GETXAPI_API_KEY: "token_test",
            GETXAPI_ACCOUNT: "@agent"
        },
        twitterClient: {
            v2: {
                tweet: async () => ({ data: { id: "tw_789" } })
            }
        }
    });

    assert.match(result.content[0].text, /Twitter API/);
});
