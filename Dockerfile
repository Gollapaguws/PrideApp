# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
COPY prisma ./prisma
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# The build must not need a live database. Pages are rendered on demand.
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public"
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
# Policy source texts. Read at runtime by /policies/* only when POLICY_PUBLISHED=1.
COPY --from=builder /app/docs/popia ./docs/popia
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/docker-entrypoint.sh ./docker-entrypoint.sh
# Private media folder for identity and age check photos. It is a Docker volume,
# not public/, and only an admin-only route may read from it.
ENV AGE_CHECK_MEDIA_DIR=/app/private/age-checks
ENV CONNECT_MEDIA_DIR=/app/private/connect
RUN chmod +x ./docker-entrypoint.sh && mkdir -p /app/private/age-checks /app/private/connect && chmod 700 /app/private
EXPOSE 3000
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["npm", "run", "start"]
