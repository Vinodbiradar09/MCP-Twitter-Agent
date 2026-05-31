# MCP Twitter Agent

An AI Twitter agent that drafts a post with Gemini and sends it through an MCP
tool.

The server exposes a `createPost` tool. By default it uses `twitter-api-v2` and
Twitter developer credentials. It can also use GetXAPI when an API key is
configured and write actions are explicitly enabled.

## Server Setup

```bash
cd server
npm install
cp .env.example .env
npm start
```

The original Twitter API path uses these variables:

```bash
TWITTER_API_KEY=...
TWITTER_API_SECRET=...
TWITTER_ACCESS_TOKEN=...
TWITTER_ACCESS_TOKEN_SECRET=...
```

## Optional GetXAPI Backend

GetXAPI users can use the same API key instead of configuring a Twitter
developer app. When `GETXAPI_API_KEY` is set AND `GETXAPI_ENABLE_ACTIONS=true`,
`createPost` sends the tweet through GetXAPI's `/twitter/tweet` endpoint.

```bash
GETXAPI_API_KEY=your_getxapi_api_key
GETXAPI_ACCOUNT=@your_connected_account
GETXAPI_BASE_URL=https://api.getxapi.com
GETXAPI_ENABLE_ACTIONS=true
```

`GETXAPI_BASE_URL` is optional and defaults to `https://api.getxapi.com`. The
key is sent as a bearer token. `GETXAPI_ENABLE_ACTIONS` defaults to `false`;
write operations require an explicit opt-in.

## Client Setup

```bash
cd client
npm install
cp .env.example .env
node index.js
```

The client needs a Gemini key:

```bash
GEMINI_API_KEY=...
```

## Tests

```bash
cd server
npm test
```
