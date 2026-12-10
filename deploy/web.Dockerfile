FROM node:24.22.1-slim AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Cùng origin với backend (Caddy chuyển tiếp), nên cookie SameSite=Strict và WebSocket chạy được không cần CORS.
ENV VITE_API_BASE_URL=/api
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
