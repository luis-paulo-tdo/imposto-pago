# syntax=docker/dockerfile:1

# ---- Base ----
FROM node:24-alpine AS base
WORKDIR /app
ENV CI=true

# ---- Dependências (com dev, para build) ----
FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci

# ---- Build do monorepo ----
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared/ packages/shared/
COPY apps/api/ apps/api/
COPY apps/web/ apps/web/
RUN npm run build -w @imposto-pago/shared \
  && npm run build -w @imposto-pago/web \
  && npm run build -w @imposto-pago/api

# ---- Dependências de produção apenas ----
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev

# ---- Runtime ----
FROM base AS runtime
ENV NODE_ENV=production
# node_modules de produção na raiz (npm workspaces faz hoisting; os pacotes do
# monorepo entram como symlinks aqui para packages/* e apps/*).
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./package.json
# shared compilado (alvo do symlink @imposto-pago/shared)
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json
# api compilada + migrações
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/drizzle ./apps/api/drizzle
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
# frontend compilado servido pela api em ../web (relativo a apps/api/dist)
COPY --from=build /app/apps/web/dist ./apps/api/web

WORKDIR /app/apps/api
EXPOSE 8080
CMD ["node", "dist/server.js"]
