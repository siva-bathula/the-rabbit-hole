# ── Stage 1: build the React client ────────────────────────────────────────
FROM node:26-alpine AS builder
WORKDIR /app

# Install client dependencies
COPY client/package*.json ./client/
RUN npm ci --prefix client

# Copy source and build (vite outDir is '../server/public')
COPY client/ ./client/
COPY server/ ./server/
RUN rm -rf ./server/public && npm run build --prefix client
RUN node --input-type=module -e "\
  import fs from 'fs';\
  const html = fs.readFileSync('server/public/index.html','utf8');\
  const js = html.match(/\\/assets\\/(index-[^\\\"']+\\.js)/)?.[1];\
  const css = html.match(/\\/assets\\/(index-[^\\\"']+\\.css)/)?.[1];\
  if (!js || !css || !fs.existsSync('server/public/assets/'+js) || !fs.existsSync('server/public/assets/'+css)) {\
    console.error('[build] index.html asset mismatch', { js, css });\
    process.exit(1);\
  }\
"

# ── Stage 2: production server ──────────────────────────────────────────────
FROM node:26-alpine
WORKDIR /app

# Install only server production dependencies
COPY server/package*.json ./server/
RUN npm ci --prefix server --omit=dev

# Copy server source and the client build from stage 1
COPY server/ ./server/
COPY --from=builder /app/server/public ./server/public

ARG RH_BUILD_ID=unknown
ENV RH_BUILD_ID=$RH_BUILD_ID
ENV NODE_ENV=production
# Cloud Run injects PORT=8080; the server falls back to 4000 locally
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server/index.js"]
