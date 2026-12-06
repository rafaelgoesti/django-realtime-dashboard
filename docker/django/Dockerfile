FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY backend/requirements/ /app/requirements/
RUN pip install -r /app/requirements/production.txt

COPY backend/ /app/

RUN useradd --system --create-home --shell /usr/sbin/nologin django \
    && mkdir -p /app/staticfiles \
    && chown -R django:django /app

USER django

EXPOSE 8000

CMD ["python", "-m", "daphne", "-b", "0.0.0.0", "-p", "8000", "config.asgi:application"]
