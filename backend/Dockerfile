# Backend API image (also serves the built frontend). Build from the repo root
# so db/migrations and frontend/ are included:
#   docker compose build backend

# --- Stage 1: build the React frontend ---
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Same-origin deploy: the frontend calls /api on the host that served it.
RUN npm run build

# --- Stage 2: API runtime ---
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app/backend

# Install dependencies first so this layer is cached between code changes.
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY backend/src ./src
# migrate.js reads ../../db/migrations relative to src/, i.e. /app/db/migrations.
COPY db/migrations /app/db/migrations
# Built frontend, served by Express when STATIC_DIR is set.
COPY --from=frontend /app/frontend/dist /app/public
ENV STATIC_DIR=/app/public

# Uploaded resumes live on a volume (see docker-compose.yml).
ENV UPLOAD_DIR=/app/uploads
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node

EXPOSE 3000
# Apply any pending migrations, then start the API. `exec` makes node PID 1 so
# `docker stop` (SIGTERM) reaches it and it can shut down gracefully.
CMD ["sh", "-c", "node src/migrate.js && exec node src/index.js"]
