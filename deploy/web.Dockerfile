FROM node:24.22.1-slim AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Cùng origin với backend (Caddy chuyển tiếp), nên cookie SameSite=Strict và WebSocket chạy được không cần CORS.
ENV VITE_API_BASE_URL=/api
# URL công khai của kho Supabase của môi trường (cùng giá trị ASSET_STORAGE_PUBLIC_URL của backend): âm thanh/nhạc phát từ đó. Trống = phát từ file đi kèm.
ARG VITE_ASSET_STORAGE_PUBLIC_URL=
ENV VITE_ASSET_STORAGE_PUBLIC_URL=$VITE_ASSET_STORAGE_PUBLIC_URL
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
