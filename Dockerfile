FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/__init__.py backend/engine.py backend/main.py backend/review.py backend/limits.py backend/redis_limits.py backend/production.py backend/security.py backend/
COPY --from=web /app/frontend/dist frontend/dist
RUN useradd --create-home appuser && mkdir -p /app/var && chown appuser:appuser /app/var
USER appuser
ENV PORT=8000
ENV APP_ENV=production ALLOW_LOCAL_MODE=false USAGE_DB_PATH=/app/var/usage.sqlite3
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.getenv('PORT','8000')+'/api/ready',timeout=3)"
CMD ["sh", "-c", "exec python -m uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --no-access-log"]
