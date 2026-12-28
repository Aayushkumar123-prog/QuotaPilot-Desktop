FROM node:24-alpine AS ui
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend .
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m pilot && mkdir /data && chown pilot /data
COPY backend backend
COPY --from=ui /build/dist frontend/dist
ENV QP_DB=/data/quota.sqlite
USER pilot
EXPOSE 8000
CMD ["python","-m","uvicorn","backend.main:create_app","--factory","--host","0.0.0.0","--port","8000","--workers","1","--no-access-log"]
