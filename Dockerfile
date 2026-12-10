# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS app

ENV NEXT_TELEMETRY_DISABLED=1 \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

WORKDIR /app

# Dependency layer (termasuk devDependencies untuk build + worker tsx)
COPY package.json package-lock.json ./
RUN npm ci --include=dev

# System Chromium untuk worker Slidev (lebih kecil & tidak bergantung CDN)
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV CHROMIUM_PATH=/usr/bin/chromium

# Source
COPY . .

# Next.js build (image dibangun lokal, bukan di server)
RUN npm run build

ENV NODE_ENV=production

EXPOSE 3000

# Default: web. Worker memakai command `npm run worker`.
CMD ["npm", "start"]
