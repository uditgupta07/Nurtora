# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS client
WORKDIR /build/web
ENV NEXT_TELEMETRY_DISABLED=1
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
COPY server/recipes.json /build/server/recipes.json
RUN --network=none npm test && npm run build && test -s out/index.html

FROM python:3.12-slim-bookworm AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    NURTORA_DB=/data/nurtora.sqlite \
    NURTORA_MAIL=local \
    NORA_PROVIDER=local
COPY requirements.txt ./
RUN python -m pip install --disable-pip-version-check --no-cache-dir -r requirements.txt \
    && python -m pip check \
    && groupadd --gid 10001 nurtora \
    && useradd --uid 10001 --gid nurtora --no-create-home --shell /usr/sbin/nologin nurtora \
    && install -d -m 0700 -o nurtora -g nurtora /data
COPY server/ ./server/
COPY --from=client /build/web/out/ ./web/out/
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=4s --start-period=10s --retries=3 \
    CMD ["python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/health',timeout=3).close()"]
CMD ["python", "-m", "uvicorn", "server.app:app", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers", "--no-access-log"]
