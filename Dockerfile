# Multi-stage production Dockerfile for AWS App Runner / ECS Fargate / EC2 Docker
FROM node:22-slim AS builder

WORKDIR /app

# Install root, server, and client dependencies
COPY package.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/

RUN npm --prefix server ci && npm --prefix client ci

# Copy source code & datasets
COPY server ./server
COPY client ./client
COPY data ./data

# Build TypeScript server & Vite client bundle
RUN npm --prefix server run build && npm --prefix client run build

# Production runtime image
FROM node:22-slim AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5050
ENV SERVE_CLIENT=true

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/data ./data

EXPOSE 5050

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5050/api/v1/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/dist/cluster.js"]
