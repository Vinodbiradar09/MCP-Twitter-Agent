# MCP Twitter Agent

An AI Twitter agent that drafts a post with Gemini and sends it through an MCP
tool.

The server exposes a `createPost` tool. By default it uses `twitter-api-v2` and
Twitter developer credentials. It can also use Hermes Tweet through Xquik when
an Xquik API key is configured.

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

## Optional Hermes Tweet Backend

Hermes Tweet users can reuse the same Xquik API key instead of configuring a
Twitter developer app. When `XQUIK_API_KEY` or `HERMES_TWEET_API_KEY` is set,
`createPost` sends the tweet through Xquik's `/api/v1/x/tweets` endpoint.

```bash
XQUIK_API_KEY=xq_example
XQUIK_ACCOUNT=@your_connected_account
XQUIK_BASE_URL=https://xquik.com
```

Aliases are also supported:

```bash
HERMES_TWEET_API_KEY=xq_example
HERMES_TWEET_ACCOUNT=@your_connected_account
```

`XQUIK_BASE_URL` is optional and defaults to `https://xquik.com`.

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
