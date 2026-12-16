# Two stages: the first installs everything and builds the client, the second
# keeps only what the server needs at runtime.
FROM docker.io/library/node:24-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod

FROM docker.io/library/node:24-slim
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/data \
    PORT=8788

# A named volume copies this directory's ownership when first created, which
# is what lets the unprivileged `node` user write the database into it.
RUN mkdir /data && chown node:node /data

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY shared ./shared

USER node
VOLUME /data
EXPOSE 8788
CMD ["node", "server/main.ts"]
