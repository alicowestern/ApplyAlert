# Build from the repository root: docker build -f apps/api/Dockerfile .
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@9.15.9
WORKDIR /app

FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/config/package.json packages/config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/validation/package.json packages/validation/
COPY apps/api/package.json apps/api/
COPY apps/mobile/package.json apps/mobile/

FROM manifests AS build
RUN pnpm install --frozen-lockfile --filter "@applyalert/api..."
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter @applyalert/api prisma:generate && pnpm --filter @applyalert/api build

FROM manifests AS runtime
ENV NODE_ENV=production UPLOAD_DIR=/data/uploads
COPY apps/api/prisma apps/api/prisma
RUN pnpm install --prod --frozen-lockfile --filter "@applyalert/api..." \
  && pnpm --filter @applyalert/api prisma:generate
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/packages/validation/dist packages/validation/dist
COPY --from=build /app/apps/api/dist apps/api/dist
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD node -e "fetch('http://localhost:3000/api/v1/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["sh", "-c", "node ../../node_modules/prisma/build/index.js migrate deploy && exec node dist/main.js"]
