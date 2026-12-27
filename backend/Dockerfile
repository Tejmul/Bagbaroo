# The API as one image: the built code, its dependencies, and Chromium for the quotation PDFs.
# Build from backend/:  docker build -t bagbaroo-api .
# The image holds no setting and no secret; those come from the environment where it runs.

FROM node:26-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@11.5.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:26-bookworm-slim
# Chromium prints the quotations. The Noto fonts cover the rupee sign and anything the two embedded faces lack.
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-noto-core ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV CHROMIUM_PATH=/usr/bin/chromium
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
# For `prisma migrate deploy`, which runs from this image before a new version starts.
COPY --chown=node:node package.json prisma.config.ts ./
COPY --chown=node:node prisma ./prisma
# The seed's sample catalogue, which exists outside production and on a test server.
COPY --chown=node:node sample-photos ./sample-photos
RUN mkdir .data && chown node:node .data
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
