# Scheme Saathi FastAPI backend. The Expo mobile app runs separately (see README).
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install dependencies first for better layer caching.
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# Curated scheme directory is loaded relative to the package (parents[3]/data/schemes.json).
COPY data /app/data
COPY backend /app/backend

RUN chmod +x /app/backend/entrypoint.sh

WORKDIR /app/backend
EXPOSE 8000

# Applies `alembic upgrade head`, then starts uvicorn (see backend/entrypoint.sh).
CMD ["./entrypoint.sh"]
