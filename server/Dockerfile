# FastAPI backend: game WebSocket + membership/auth/admin REST API.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MEMBERSHIP_DB=/data/app.db

WORKDIR /app/server

# Install dependencies first for better layer caching.
COPY server/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Application code.
COPY server/ /app/server/

# SQLite lives on a mounted volume so data survives container restarts.
RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
