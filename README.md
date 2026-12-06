# Realtime Dashboard

## Backend Django

O projeto Django fica em `backend/`, com configurações separadas em `config/settings/` e apps de domínio em `apps/`.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements/development.txt
python manage.py migrate
python manage.py runserver
```

O servidor usa `config.settings.development` por padrão. Para produção, defina `DJANGO_SETTINGS_MODULE=config.settings.production`, configure `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` e `REDIS_URL`.
