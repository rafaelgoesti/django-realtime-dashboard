# Django Real-Time Dashboard

Dashboard administrativo com Django, Django REST Framework, Channels, PostgreSQL e Redis.

## Backend

Crie o ambiente virtual, instale as dependências e configure o arquivo local `.env` a partir do exemplo:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements/development.txt
cp .env.example .env
```

Com PostgreSQL e Redis disponíveis conforme as URLs em `.env`, inicialize o banco e suba o servidor ASGI:

```bash
cd backend
python manage.py migrate
python -m daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

As configurações são selecionadas por `DJANGO_SETTINGS_MODULE` (`config.settings.development` por padrão no `manage.py`). Em produção, use `config.settings.production` e configure segredos, hosts e HTTPS.

## Dashboard

`GET /api/dashboard/metrics/` retorna as contagens de usuários e usuários ativos para administradores autenticados. A conexão autenticada em `ws://localhost:8000/ws/dashboard/` entrega o snapshot inicial e recebe o evento `metrics.updated` após alterações relevantes nos usuários.

Notificações ficam persistidas por usuário. `GET /api/notifications/` lista as notificações do usuário autenticado e `POST /api/notifications/<id>/read/` marca uma delas como lida. O serviço `create_notification()` cria e publica o evento `notification.created` em `ws://localhost:8000/ws/notifications/` após a confirmação da transação.
