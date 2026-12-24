# Placement Institute: one container serving the website and the API (Google Cloud Run)
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi && npm cache clean --force

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.js ./
COPY src ./src
COPY public ./public
USER node
# Cloud Run sets PORT (default 8080); the server reads it
EXPOSE 8080
CMD ["node", "server.js"]
