FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 BUILDWISE_DB=/app/data/buildwise.sqlite3
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -u 10001 -m buildwise && mkdir -p /app/data && chown buildwise:buildwise /app/data
COPY backend/ backend/
COPY frontend/ frontend/
COPY manage.py .
USER buildwise
EXPOSE 8793
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD python -c "from urllib.request import urlopen; urlopen('http://127.0.0.1:8793/api/health',timeout=3)"
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","8793","--no-access-log"]
