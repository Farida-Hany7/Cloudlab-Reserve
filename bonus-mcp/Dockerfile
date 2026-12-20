# Build from the repository root, using the existing CloudLab REST API.
FROM node:22-slim
WORKDIR /app/backend
COPY app/backend/package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY app/backend/ ./
WORKDIR /app/bonus-mcp
COPY bonus-mcp/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY bonus-mcp/server.mjs ./
COPY bonus-mcp/public/ public/
ENV NODE_ENV=production PORT=10000 BACKEND_DIR=/app/backend
USER node
EXPOSE 10000
CMD ["node","server.mjs"]
