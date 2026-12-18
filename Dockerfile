FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PORT=7860
COPY requirements*.txt ./
RUN pip install --no-cache-dir --only-binary=:all: -r requirements-lock.txt -r requirements-api.txt && pip check
COPY siliconflow/ siliconflow/
COPY config/ config/
COPY api.py production.py ./
COPY --from=web /web/dist frontend/dist/
USER 10001:10001
EXPOSE 7860
CMD ["sh", "-c", "exec uvicorn production:app --host 0.0.0.0 --port \"$PORT\" --limit-concurrency 8 --no-access-log"]
