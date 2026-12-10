# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS app

ENV NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

# Dependency layer (termasuk devDependencies untuk build + worker tsx)
COPY package.json package-lock.json ./
RUN npm ci --include=dev

# Source
COPY . .

# Next.js build (image dibangun lokal, bukan di server)
RUN npm run build

# Chromium untuk worker Slidev
RUN npx playwright install --with-deps chromium

ENV NODE_ENV=production

EXPOSE 3000

# Default: web. Worker memakai command `npm run worker`.
CMD ["npm", "start"]
