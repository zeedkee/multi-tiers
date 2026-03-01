# ============================================================
# Stage 1 – Builder
# ============================================================
FROM python:3.12-slim AS builder

WORKDIR /build

# Upgrade pip & install build tools
RUN pip install --upgrade pip

# Copy requirements first to leverage Docker cache
COPY requirements.txt .

# Install deps into a local prefix so we can copy them cleanly
RUN pip install --prefix=/install --no-cache-dir -r requirements.txt

# Copy application source
COPY main.py .

# ============================================================
# Stage 2 – Production
# ============================================================
FROM python:3.12-alpine AS production

LABEL maintainer="devops@example.com"
LABEL description="Contacts API – FastAPI + PostgreSQL"

# ── Environment variables ─────────────────────────────────
ENV PORT=8000 \
    DB_HOST=database \
    DB_PORT=5432 \
    DB_NAME=contacts_db \
    DB_USER=contacts_user \
    DB_PASSWORD=changeme \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install runtime OS deps (psycopg2 needs libpq)
RUN apk add --no-cache libpq curl

# Copy installed Python packages from builder
COPY --from=builder /install /usr/local

# Copy application
COPY --from=builder /build/main.py .

# ── Non-root user ─────────────────────────────────────────
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE ${PORT}

# ── Health check ──────────────────────────────────────────
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=40s \
    CMD curl -f http://localhost:${PORT}/health || exit 1

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT}"]
