# Django Real-Time Dashboard

Dashboard administrativo com Django, Django REST Framework, Channels, PostgreSQL e Redis.

## Ambiente local com Docker

```bash
cp -n .env.example .env
docker compose up --build
```

O Compose sobe PostgreSQL, Redis e Django ASGI. As migrations são aplicadas na inicialização. A API e os WebSockets ficam disponíveis na porta `8000`; PostgreSQL e Redis usam as portas locais `5436` e `6382` para evitar conflito com serviços já instalados.

## Backend sem Docker

Crie um ambiente virtual e instale as dependências:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements/development.txt
```

Com PostgreSQL e Redis disponíveis conforme as URLs locais em `.env`, rode `python manage.py migrate` e `python -m daphne -b 0.0.0.0 -p 8000 config.asgi:application` a partir de `backend/`. As configurações são selecionadas por `DJANGO_SETTINGS_MODULE` (`config.settings.development` por padrão no `manage.py`). Em produção, use `config.settings.production` e configure segredos, hosts e HTTPS.

## Frontend

Em outro terminal, instale as dependências e inicie o Vite:

```bash
cd frontend
npm install
npm run dev
```

O frontend usa `http://localhost:8000/api` por padrão. A autenticação usa a sessão Django e cookies CSRF.

Em desenvolvimento, a documentação Swagger fica em `http://localhost:8000/api/docs/` e o schema OpenAPI em `http://localhost:8000/api/schema/`. A interface envia CSRF automaticamente; use `POST /api/accounts/session/` para iniciar sessão, recarregue a página Swagger para obter o token CSRF renovado pelo login e depois use `POST /api/notifications/` para disparar uma notificação. Os endpoints de documentação ficam desativados em produção.

## Produção

A stack de produção usa imagens separadas, Caddy para HTTPS/WSS e Nginx para servir os assets do frontend. O PostgreSQL e o Redis ficam na rede interna do Compose. Preparação do domínio, secrets, publicação GHCR, monitoramento, backups e restauração estão no [runbook de produção](docs/RUNBOOK_PRODUCAO.md).

Para criar um usuário administrador, rode `docker compose exec backend python manage.py createsuperuser`. O frontend oferece login em `http://localhost:5173`; a API de sessão está em `/api/accounts/session/` e o endpoint `/api/accounts/csrf/` inicializa o cookie CSRF.

## Dashboard

`GET /api/dashboard/metrics/` retorna as contagens de usuários e usuários ativos para administradores autenticados. A conexão autenticada em `ws://localhost:8000/ws/dashboard/` entrega o snapshot inicial e recebe o evento `metrics.updated` após alterações relevantes nos usuários.

O frontend mantém conexões autenticadas em `/ws/dashboard/` (administradores) e `/ws/notifications/` (usuários autenticados). Eventos `metrics.updated` atualizam o cache do dashboard; `notification.created` atualiza a lista via API. Ao reconectar, o cliente sincroniza indicadores, atividades e notificações pela REST API.

## Verificações

Os testes backend usam SQLite em memória e Redis em memória, sem depender do Compose:

```bash
source .venv/bin/activate
pytest
```

No frontend, rode `npm test`, `npm run build`, `npm run lint` e `npm run test:e2e` dentro de `frontend/`. O E2E usa respostas simuladas da API; o smoke test de carga usa a API real.

Para executar o cenário k6 (requer Docker e um usuário administrador temporário):

```bash
export K6_USERNAME=seu_usuario_admin
export K6_PASSWORD=sua_senha
docker run --rm --network host -v "$PWD/tests/load:/scripts:ro" \
  -e K6_USERNAME -e K6_PASSWORD grafana/k6 run /scripts/dashboard.js
```

O histórico do usuário autenticado está em `GET /api/dashboard/activity/`. O serviço `record_activity()` registra ações e metadados; a API retorna somente os registros do próprio usuário.

Notificações ficam persistidas por usuário. `GET /api/notifications/` lista as notificações do usuário autenticado e `POST /api/notifications/<id>/read/` marca uma delas como lida. Administradores podem enviar uma notificação para sua própria conta com `POST /api/notifications/` e JSON `{"title":"Teste","message":"Mensagem em tempo real"}`. A requisição usa a sessão Django e CSRF; o endpoint `/api/accounts/csrf/` fornece o cookie e o token. O serviço `create_notification()` publica `notification.created` em `ws://localhost:8000/ws/notifications/` após a confirmação da transação. Passe `idempotency_key` para impedir notificações duplicadas para o mesmo usuário; o Outbox mantém eventos pendentes e o serviço `outbox-worker` tenta enviá-los novamente com backoff quando o Redis falha.
