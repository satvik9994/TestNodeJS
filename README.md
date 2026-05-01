# URL Shortener (Express + MongoDB)

Simple URL shortening service built with Express and MongoDB.

Quick start

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file (or set environment variables). You can copy from `.env.example`.

3. Start MongoDB (e.g., `mongod` or use a cloud URI) and run the server:

```bash
npm run dev
# or
npm start
```

API

- POST `/api/shorten` { "url": "https://example.com" } → returns shortened URL
- GET `/:code` → redirects to original URL
- GET `/api/stats/:code` → returns stats for a short code

Examples

Shorten a URL:

```bash
curl -X POST -H "Content-Type: application/json" -d '{"url":"https://example.com"}' http://localhost:3000/api/shorten
```

Follow a short URL:

```bash
curl -v http://localhost:3000/abc1234
```

Check stats:

```bash
curl http://localhost:3000/api/stats/abc1234
```
