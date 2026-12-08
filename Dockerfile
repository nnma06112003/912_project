# syntax=docker/dockerfile:1

# ---- Build Stage (Debian Bookworm) ----
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install dependencies first for optimal Docker layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source and build static bundle
COPY . .
RUN npm run build

# ---- Runtime Stage (Debian Bookworm) ----
FROM nginx:bookworm AS runner

# Configure Nginx for SPA routing, WASM/audio assets, and gzip compression
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy Vite production build output
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
