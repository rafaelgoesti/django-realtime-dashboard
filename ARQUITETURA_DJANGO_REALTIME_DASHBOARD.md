# Django Real-Time Dashboard

## Documento de arquitetura e plano de implementação

**Projeto:** `django-realtime-dashboard`\
**Arquitetura:** Monólito modular (Modular Monolith)\
**Backend:** Django 5.2 LTS + Django REST Framework + Django Channels\
**Frontend:** React + TypeScript + Vite\
**Tempo real:** WebSockets + Redis Channel Layer\
**Banco de dados:** PostgreSQL\
**Infraestrutura local:** Docker Compose\
**Idioma do produto:** Português (Brasil)\
**Fuso horário:** `America/Belem`

> Este documento é a referência técnica inicial do projeto. Ele define a
> arquitetura, responsabilidades, estrutura de diretórios, dependências,
> configurações, contratos de comunicação, segurança, testes e sequência
> de implementação. Ajustes devem ser registrados neste documento ou em
> ADRs (Architecture Decision Records).

## Acompanhamento do desenvolvimento

**Atualizado em:** 06/12/2026

Este acompanhamento registra o que já foi implementado no repositório. Uma etapa só é considerada validada quando a infraestrutura necessária também está disponível.

**Legenda:** ✅ concluído · 🟡 em andamento · ⏳ pendente

- ✅ **Fase 1 — Fundação:** Django, settings por ambiente, apps, Ruff/Pytest, README e PostgreSQL via Compose estão configurados. `manage.py check` e as migrations passaram no PostgreSQL do Compose.
- 🟡 **Fase 2 — Infraestrutura real-time:** ASGI, Channels, Redis Channel Layer e consumers/rotas estão configurados. PostgreSQL e Redis estão saudáveis no Compose; ainda falta validar handshake e entrega de mensagens WebSocket.
- 🟡 **Fase 3 — Indicadores:** consulta, API, evento `metrics.updated` e autorização para administradores estão implementados. A validação autenticada do endpoint e do fluxo WebSocket ainda está pendente.
- 🟡 **Fase 4 — Notificações:** modelo, migration aplicada, API de listagem/leitura e publicação pós-commit implementados. Histórico de atividades, deduplicação e Outbox seguem pendentes.
- ⏳ **Fases 5 a 8:** ainda não iniciadas.

**Commits recentes:** ✅ `026b4e9` fundação · ✅ `fa1ff5e` WebSocket do dashboard · ✅ `eccadb3` métricas · ✅ `07d25dd` notificações · ✅ `f1af269` acompanhamento da arquitetura · ✅ `24bd5a1` ambiente local com Docker Compose.

------------------------------------------------------------------------

# 1. Visão do produto

Construir um dashboard administrativo que apresente indicadores,
notificações e atividades atualizados em tempo real, sem recarregar a
página.

O sistema deve demonstrar uma arquitetura backend moderna, com separação
de responsabilidades, comunicação assíncrona, persistência consistente e
capacidade de escalar horizontalmente.

## 1.1 Objetivos funcionais

-   Exibir indicadores agregados em cards e gráficos.
-   Consultar dados históricos por API REST.
-   Atualizar indicadores em tempo real por WebSocket.
-   Exibir notificações instantâneas e persistentes.
-   Apresentar um feed de atividades recentes.
-   Autenticar usuários e controlar o acesso aos dados.
-   Recuperar o estado correto após perda de conexão.
-   Registrar eventos relevantes para auditoria.

## 1.2 Objetivos não funcionais

-   Código legível, testável e de fácil manutenção.
-   Separação entre domínio, aplicação e infraestrutura, sem abstrações
    desnecessárias.
-   Isolamento de dados por usuário e, se necessário no futuro, por
    organização.
-   Persistência confiável no PostgreSQL.
-   Distribuição de mensagens entre processos por Redis.
-   Observabilidade de erros, conexões e tarefas.
-   Testes automatizados de regras, API e WebSockets.

## 1.3 Fora do escopo inicial

-   Microservices.
-   Kubernetes.
-   Event Sourcing completo.
-   CQRS com bancos ou modelos de leitura separados.
-   Kafka ou infraestrutura de streaming dedicada.
-   Processamento distribuído complexo.
-   Multi-tenancy avançado.

Esses recursos só devem ser introduzidos quando houver requisitos
concretos que justifiquem seu custo operacional.

------------------------------------------------------------------------

# 2. Decisões arquiteturais

  Área                   Decisão
  ---------------------- ------------------------------------
  Arquitetura            Monólito modular
  Backend                Django 5.2 LTS
  API                    Django REST Framework
  Interface assíncrona   ASGI
  Tempo real             Django Channels
  Protocolo              WebSockets
  Channel Layer          `channels_redis`
  Banco de dados         PostgreSQL
  Cache                  Redis, quando necessário
  Frontend               React + TypeScript
  Build frontend         Vite
  Estado remoto          TanStack Query
  Estado local           Zustand, somente quando necessário
  HTTP client            Axios
  Gráficos               Recharts
  Estilização            Tailwind CSS
  Testes backend         pytest + pytest-django
  Testes frontend        Vitest + Testing Library
  Testes E2E             Playwright
  Lint Python            Ruff
  Containers             Docker + Docker Compose

## 2.1 Princípios

1.  PostgreSQL é a fonte de verdade dos dados de negócio.
2.  Redis é infraestrutura de comunicação/cache, não banco primário de
    negócio.
3.  REST é usado para consultas e comandos convencionais.
4.  WebSockets são usados para comunicação bidirecional e atualizações
    em tempo real.
5.  Consumers não devem concentrar regras de negócio.
6.  Services executam casos de uso e regras de aplicação.
7.  Selectors concentram consultas de leitura relevantes.
8.  Eventos devem ser publicados somente depois do commit da transação.
9.  O frontend deve recuperar dados via REST após reconexão.
10. A autorização deve ser validada no servidor, nunca confiada ao
    cliente.

------------------------------------------------------------------------

# 3. Arquitetura de alto nível

``` text
                         BROWSER
                   React + TypeScript
                           |
                +----------+----------+
                |                     |
                v                     v
             HTTPS                 WSS
                |                     |
                v                     v
          Django REST API       Django Channels
                |                     |
                v                     v
         Application Services    WebSocket Consumers
                |                     |
                v                     v
           PostgreSQL          Redis Channel Layer
                |                     |
                +----------+----------+
                           |
                    Eventos publicados
```

## 3.1 Fluxo de uma operação

``` text
1. Cliente envia comando pela REST API.
2. View valida entrada e permissões.
3. Service executa o caso de uso.
4. PostgreSQL persiste a alteração em uma transação.
5. A transação é confirmada.
6. Um evento é publicado no Channel Layer.
7. Redis distribui a mensagem aos processos interessados.
8. Consumer envia a mensagem aos clientes autorizados.
9. React atualiza a interface.
```

## 3.2 Fluxo de leitura inicial

``` text
React
  |
  v
GET /api/dashboard/metrics/
  |
  v
Django REST Framework
  |
  v
Dashboard Selector
  |
  v
PostgreSQL
  |
  v
JSON inicial
  |
  v
React renderiza o dashboard
```

O WebSocket complementa a leitura inicial. Ele não substitui a API nem
garante, sozinho, a recuperação de mensagens perdidas.

------------------------------------------------------------------------

# 4. Estrutura de diretórios

A proposta é um monorepo, com backend, frontend, infraestrutura e
documentação no mesmo repositório Git.

``` text
django-realtime-dashboard/
│
├── backend/
│   ├── config/
│   │   ├── __init__.py
│   │   ├── settings/
│   │   │   ├── __init__.py
│   │   │   ├── base.py
│   │   │   ├── development.py
│   │   │   ├── production.py
│   │   │   └── test.py
│   │   ├── asgi.py
│   │   ├── wsgi.py
│   │   ├── urls.py
│   │   └── routing.py
│   │
│   ├── apps/
│   │   ├── accounts/
│   │   │   ├── migrations/
│   │   │   ├── api/
│   │   │   │   ├── serializers.py
│   │   │   │   ├── views.py
│   │   │   │   └── urls.py
│   │   │   ├── tests/
│   │   │   ├── admin.py
│   │   │   ├── apps.py
│   │   │   └── models.py
│   │   │
│   │   ├── dashboard/
│   │   │   ├── migrations/
│   │   │   ├── api/
│   │   │   │   ├── serializers.py
│   │   │   │   ├── views.py
│   │   │   │   └── urls.py
│   │   │   ├── tests/
│   │   │   ├── admin.py
│   │   │   ├── apps.py
│   │   │   ├── models.py
│   │   │   ├── services.py
│   │   │   ├── selectors.py
│   │   │   ├── events.py
│   │   │   ├── consumers.py
│   │   │   └── routing.py
│   │   │
│   │   ├── notifications/
│   │   │   ├── migrations/
│   │   │   ├── api/
│   │   │   │   ├── serializers.py
│   │   │   │   ├── views.py
│   │   │   │   └── urls.py
│   │   │   ├── tests/
│   │   │   ├── admin.py
│   │   │   ├── apps.py
│   │   │   ├── models.py
│   │   │   ├── services.py
│   │   │   ├── events.py
│   │   │   ├── consumers.py
│   │   │   └── routing.py
│   │   │
│   │   └── activity_logs/
│   │       ├── migrations/
│   │       ├── tests/
│   │       ├── admin.py
│   │       ├── apps.py
│   │       ├── models.py
│   │       ├── services.py
│   │       └── selectors.py
│   │
│   ├── shared/
│   │   ├── exceptions/
│   │   ├── permissions/
│   │   ├── middleware/
│   │   └── utils/
│   │
│   ├── infrastructure/
│   │   ├── messaging/
│   │   ├── cache/
│   │   ├── websocket/
│   │   └── monitoring/
│   │
│   ├── requirements/
│   │   ├── base.txt
│   │   ├── development.txt
│   │   └── production.txt
│   ├── manage.py
│   └── pyproject.toml
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.tsx
│   │   │   ├── router.tsx
│   │   │   └── providers.tsx
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── layout/
│   │   │   └── charts/
│   │   ├── features/
│   │   │   ├── dashboard/
│   │   │   │   ├── components/
│   │   │   │   ├── hooks/
│   │   │   │   ├── services/
│   │   │   │   ├── types/
│   │   │   │   └── pages/
│   │   │   ├── notifications/
│   │   │   │   ├── components/
│   │   │   │   ├── hooks/
│   │   │   │   ├── services/
│   │   │   │   └── types/
│   │   │   └── activity/
│   │   │       ├── components/
│   │   │       ├── hooks/
│   │   │       └── services/
│   │   ├── hooks/
│   │   ├── lib/
│   │   │   ├── axios.ts
│   │   │   └── queryClient.ts
│   │   ├── services/
│   │   │   ├── api/
│   │   │   └── websocket/
│   │   │       ├── WebSocketManager.ts
│   │   │       └── websocket.types.ts
│   │   ├── stores/
│   │   ├── styles/
│   │   ├── types/
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
│
├── docker/
│   ├── backend/
│   │   └── Dockerfile
│   └── frontend/
│       └── Dockerfile
│
├── scripts/
├── tests/
│   ├── integration/
│   └── e2e/
│
├── docs/
│   └── adr/
│
├── .github/
│   └── workflows/
│
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

## 4.1 Responsabilidade dos módulos Django

  -----------------------------------------------------------------------
  Aplicação                           Responsabilidade
  ----------------------------------- -----------------------------------
  `accounts`                          Usuários, autenticação e perfis

  `dashboard`                         Indicadores, agregações e eventos
                                      de métricas

  `notifications`                     Notificações persistentes e entrega
                                      em tempo real

  `activity_logs`                     Histórico e auditoria de atividades

  `shared`                            Utilitários e componentes
                                      compartilhados

  `infrastructure`                    Adaptadores técnicos para Redis,
                                      mensagens e monitoramento

  `config`                            Inicialização, settings, URLs e
                                      ASGI
  -----------------------------------------------------------------------

### Regras de organização

-   `models.py`: entidades e persistência.
-   `services.py`: comandos e regras de negócio.
-   `selectors.py`: consultas e leitura de dados.
-   `events.py`: publicação de eventos de aplicação/domínio.
-   `consumers.py`: protocolo e ciclo de vida WebSocket.
-   `routing.py`: rotas WebSocket.
-   `api/`: camada HTTP REST.
-   `tests/`: testes do próprio módulo.

Não crie camadas sem necessidade. Uma aplicação pequena pode começar com
poucos arquivos e crescer conforme a complexidade real.

------------------------------------------------------------------------

# 5. Dependências do backend

## 5.1 Versões e compatibilidade

Base recomendada:

-   Python 3.13.
-   Django 5.2 LTS.
-   Django REST Framework.
-   Django Channels 4.x.
-   `channels_redis` 4.x.
-   PostgreSQL.
-   Redis 7.x.

As versões exatas devem ser resolvidas, testadas e fixadas em um arquivo
de lock/requirements compilado antes do deploy. Não trate faixas de
compatibilidade como lock de produção.

## 5.2 `backend/requirements/base.txt`

``` txt
Django>=5.2,<5.3
djangorestframework
channels[daphne]>=4.2,<5.0
channels-redis>=4.2,<5.0

psycopg[binary]
redis
django-environ
django-cors-headers
```

## 5.3 `backend/requirements/development.txt`

``` txt
-r base.txt

pytest
pytest-django
pytest-asyncio
pytest-cov

ruff
mypy
django-stubs
django-stubs-ext

ipython
```

## 5.4 `backend/requirements/production.txt`

``` txt
-r base.txt

gunicorn
uvicorn[standard]
```

O servidor ASGI deve ser escolhido e padronizado. Para esta arquitetura,
Daphne é uma opção direta e compatível com Channels. Não é necessário
adicionar Gunicorn/Uvicorn se o deployment usar somente Daphne.

------------------------------------------------------------------------

# 6. Configuração do Django

## 6.1 `backend/config/settings/base.py`

``` python
import environ
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]

env = environ.Env()
environ.Env.read_env(BASE_DIR.parent / ".env")

SECRET_KEY = env("SECRET_KEY")
DEBUG = env.bool("DEBUG", default=False)

ALLOWED_HOSTS = env.list(
    "ALLOWED_HOSTS",
    default=["localhost", "127.0.0.1"],
)

INSTALLED_APPS = [
    "daphne",

    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    "rest_framework",
    "channels",
    "corsheaders",

    "apps.accounts",
    "apps.dashboard",
    "apps.notifications",
    "apps.activity_logs",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
ASGI_APPLICATION = "config.asgi.application"
WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": env.db("DATABASE_URL"),
}

REDIS_URL = env(
    "REDIS_URL",
    default="redis://localhost:6382/0",
)

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {
            "hosts": [REDIS_URL],
            "capacity": 1500,
            "expiry": 10,
        },
    },
}

CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
}

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Belem"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
```

## 6.2 `backend/config/settings/development.py`

``` python
from .base import *

DEBUG = True

ALLOWED_HOSTS = [
    "localhost",
    "127.0.0.1",
]
```

## 6.3 `backend/config/settings/production.py`

``` python
from .base import *

DEBUG = False

SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
```

HSTS deve ser ativado somente depois de confirmar HTTPS em todo o
domínio e subdomínios abrangidos. Produção também exige configuração
explícita de `CSRF_TRUSTED_ORIGINS`, hosts, proxy confiável, cookies,
CORS e política de origem WebSocket.

## 6.4 `backend/config/settings/test.py`

``` python
from .base import *

DEBUG = False
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]
```

O ambiente de testes deve usar banco isolado e serviços de teste
apropriados. Não compartilhe dados de desenvolvimento ou produção.

------------------------------------------------------------------------

# 7. Configuração ASGI e Channels

## 7.1 `backend/config/asgi.py`

``` python
import os

from django.core.asgi import get_asgi_application

os.environ.setdefault(
    "DJANGO_SETTINGS_MODULE",
    "config.settings.development",
)

django_asgi_app = get_asgi_application()

from channels.auth import AuthMiddlewareStack
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import AllowedHostsOriginValidator

from config.routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": AllowedHostsOriginValidator(
        AuthMiddlewareStack(
            URLRouter(websocket_urlpatterns)
        )
    ),
})
```

A inicialização do Django deve acontecer antes de importar módulos que
possam acessar os Models.

## 7.2 `backend/config/routing.py`

``` python
from apps.dashboard.routing import (
    websocket_urlpatterns as dashboard_routes,
)
from apps.notifications.routing import (
    websocket_urlpatterns as notification_routes,
)

websocket_urlpatterns = [
    *dashboard_routes,
    *notification_routes,
]
```

## 7.3 `backend/config/urls.py`

``` python
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),

    path(
        "api/dashboard/",
        include("apps.dashboard.api.urls"),
    ),

    path(
        "api/notifications/",
        include("apps.notifications.api.urls"),
    ),
]
```

## 7.4 Rotas previstas

  Protocolo   Endpoint                     Objetivo
  ----------- ---------------------------- -------------------------
  HTTP        `/api/dashboard/metrics/`    Indicadores atuais
  HTTP        `/api/dashboard/activity/`   Histórico de atividades
  HTTP        `/api/notifications/`        Listar notificações
  WS          `/ws/dashboard/`             Eventos de indicadores
  WS          `/ws/notifications/`         Eventos de notificações

------------------------------------------------------------------------

# 8. Eventos e consistência transacional

A publicação de eventos deve respeitar o commit do banco de dados.

## 8.1 Fluxo recomendado

``` text
API / SERVICE
     |
     v
DATABASE TRANSACTION
     |
     v
TRANSACTION COMMIT
     |
     v
EVENT PUBLISHER
     |
     v
REDIS CHANNEL LAYER
     |
     v
CONSUMER
     |
     v
WEBSOCKET
     |
     v
REACT
```

## 8.2 Exemplo didático: `apps/dashboard/events.py`

``` python
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer


def publish_metrics_update(
    group_name: str,
    data: dict,
) -> None:
    channel_layer = get_channel_layer()

    async_to_sync(channel_layer.group_send)(
        group_name,
        {
            "type": "metrics.updated",
            "data": data,
        },
    )
```

O nome do grupo deve ser calculado e validado no servidor. Nunca aceite
um grupo arbitrário enviado pelo navegador.

## 8.3 Exemplo didático: `apps/dashboard/services.py`

``` python
from django.db import transaction

from apps.dashboard.events import publish_metrics_update


def update_dashboard_metrics(
    group_name: str,
    data: dict,
) -> None:
    with transaction.atomic():
        # Executar regras de negócio.
        # Persistir os dados no PostgreSQL.

        transaction.on_commit(
            lambda: publish_metrics_update(
                group_name,
                data,
            )
        )
```

O exemplo demonstra a ordem correta, mas `transaction.on_commit()`
sozinho não garante entrega durável: se o processo cair depois do commit
e antes da publicação, o evento pode ser perdido.

## 8.4 Evolução recomendada: Transactional Outbox

Para eventos críticos:

1.  Atualizar os dados de negócio.
2.  Inserir o evento em uma tabela `OutboxEvent`.
3.  Confirmar ambos na mesma transação PostgreSQL.
4.  Um dispatcher busca eventos pendentes.
5.  Publicar no Redis/Channels.
6.  Marcar o evento como entregue.
7.  Repetir em caso de falha, com backoff.
8.  Consumidores devem tolerar mensagens duplicadas.

O padrão Outbox oferece entrega recuperável, mas não transforma a
comunicação em exatamente uma vez. Projete consumidores idempotentes.

------------------------------------------------------------------------

# 9. Consumers e autorização WebSocket

## 9.1 `apps/dashboard/consumers.py`

``` python
from channels.generic.websocket import AsyncJsonWebsocketConsumer


class DashboardConsumer(AsyncJsonWebsocketConsumer):

    async def connect(self):
        user = self.scope["user"]

        if not user.is_authenticated:
            await self.close(code=4401)
            return

        # Exemplo inicial: grupo individual.
        self.group_name = f"dashboard_user_{user.pk}"

        # Em uma aplicação com organizações,
        # validar também a associação e permissão do usuário.
        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name,
        )

        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name,
            )

    async def metrics_updated(self, event):
        await self.send_json({
            "event": "metrics.updated",
            "data": event["data"],
        })
```

## 9.2 `apps/dashboard/routing.py`

``` python
from django.urls import path

from apps.dashboard.consumers import DashboardConsumer

websocket_urlpatterns = [
    path(
        "ws/dashboard/",
        DashboardConsumer.as_asgi(),
    ),
]
```

## 9.3 Regras de segurança

-   Rejeitar usuários não autenticados.
-   Validar autorização no handshake.
-   Validar associação do usuário à organização, se houver
    multi-tenancy.
-   Construir nomes de grupos no servidor.
-   Não expor dados sensíveis em grupos globais.
-   Limitar tamanho e frequência das mensagens recebidas.
-   Validar `Origin` e configurar HTTPS/WSS.
-   Tratar expiração de sessão e revogação de acesso.
-   Não confiar em IDs, grupos ou permissões informados pelo frontend.

O exemplo usa sessão Django. Se o frontend e backend forem publicados em
origens diferentes, configurar cookies, CSRF, CORS e autenticação
WebSocket exige atenção adicional. Não coloque tokens de autenticação em
query strings.

------------------------------------------------------------------------

# 10. Contrato de eventos

Defina um envelope consistente para mensagens WebSocket.

## 10.1 Evento de indicadores

``` json
{
  "event": "metrics.updated",
  "version": 1,
  "event_id": "uuid",
  "occurred_at": "2026-12-06T14:30:00Z",
  "data": {
    "total_users": 1250,
    "active_users": 842,
    "total_orders": 350,
    "revenue": 25800.5
  }
}
```

## 10.2 Evento de notificação

``` json
{
  "event": "notification.created",
  "version": 1,
  "event_id": "uuid",
  "occurred_at": "2026-12-06T14:30:00Z",
  "data": {
    "id": "notification-id",
    "title": "Nova atividade",
    "message": "Uma nova operação foi registrada.",
    "read": false
  }
}
```

## 10.3 Convenções

-   Nome de evento no formato `recurso.acao`.
-   Campo `version` para evolução do contrato.
-   `event_id` para rastreamento e deduplicação.
-   Timestamp ISO 8601 em UTC.
-   Payload mínimo necessário.
-   Não enviar objetos completos do banco sem necessidade.
-   Documentar mudanças incompatíveis no contrato.

Eventos de indicadores devem preferencialmente informar que determinado
conjunto de dados foi invalidado/alterado ou trazer um snapshot
versionado. Se eventos puderem chegar fora de ordem, o frontend deve
comparar versão/sequence ou buscar novamente o snapshot pela API.

------------------------------------------------------------------------

# 11. Frontend React

## 11.1 Estrutura de funcionalidades

O frontend segue Feature-Based Architecture.

  Diretório                   Responsabilidade
  --------------------------- ----------------------------------
  `app/`                      Inicialização, rotas e providers
  `components/ui/`            Componentes genéricos
  `components/layout/`        Shell e layout
  `features/dashboard/`       Indicadores e gráficos
  `features/notifications/`   Notificações
  `features/activity/`        Histórico
  `services/api/`             Cliente e integração HTTP
  `services/websocket/`       Gerenciamento WebSocket
  `stores/`                   Estado local compartilhado
  `types/`                    Tipos globais

## 11.2 Criar o frontend

Na raiz do repositório:

``` bash
npm create vite@latest frontend -- --template react-ts

cd frontend

npm install

npm install \
  @tanstack/react-query \
  zustand \
  axios \
  react-router-dom \
  recharts \
  lucide-react

npm install -D \
  tailwindcss \
  @tailwindcss/vite \
  vitest \
  @testing-library/react \
  @testing-library/jest-dom \
  @testing-library/user-event \
  jsdom
```

## 11.3 Estratégia de estado

-   TanStack Query: estado remoto obtido por REST.
-   Zustand: estado local de interface, quando necessário.
-   WebSocket Manager: conexão, reconexão, eventos e ciclo de vida.
-   Componentes: renderização dos dados.

Não mantenha cópias independentes e conflitantes dos mesmos indicadores
em Zustand e TanStack Query.

## 11.4 Exemplo de integração simplificada

``` tsx
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export function useDashboardRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = new WebSocket(
      `${import.meta.env.VITE_WS_URL}/ws/dashboard/`
    );

    socket.onmessage = (message) => {
      const event = JSON.parse(message.data);

      if (event.event === "metrics.updated") {
        queryClient.setQueryData(
          ["dashboard-metrics"],
          event.data
        );
      }
    };

    return () => socket.close();
  }, [queryClient]);
}
```

Este é apenas um exemplo de integração. A implementação final deve usar
um `WebSocketManager` compartilhado e incluir:

-   Reconexão com backoff exponencial e jitter.
-   Heartbeat e detecção de conexão interrompida.
-   Tratamento de `onerror` e `onclose`.
-   Prevenção de conexões duplicadas.
-   Validação dos payloads recebidos.
-   Reautenticação/reconexão quando a sessão expirar.
-   Refetch REST após reconexão.
-   Deduplicação e controle de versão dos eventos.

------------------------------------------------------------------------

# 12. Docker e infraestrutura local

## 12.1 Serviços

  Serviço       Responsabilidade        Porta local
  ------------- --------------------- -------------
  PostgreSQL    Persistência                   5436 (container: 5432)
  Redis         Channel Layer/cache            6382 (container: 6379)
  Django ASGI   REST e WebSockets              8000
  Vite          Frontend                       5173

## 12.2 `docker-compose.yml`

``` yaml
services:
  db:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_DB: realtime_db
      POSTGRES_USER: realtime_user
      POSTGRES_PASSWORD: ${DB_PASSWORD:-local-dev-password}
    ports:
      - "${DB_PORT:-5436}:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test:
        - CMD-SHELL
        - pg_isready -U realtime_user -d realtime_db
      interval: 5s
      timeout: 5s
      retries: 10

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --appendonly yes
    ports:
      - "${REDIS_PORT:-6382}:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 10

  backend:
    build:
      context: .
      dockerfile: docker/django/Dockerfile
    env_file:
      - .env
    environment:
      DATABASE_URL: postgresql://realtime_user:${DB_PASSWORD:-local-dev-password}@db:5432/realtime_db
      REDIS_URL: redis://redis:6379/0
      DJANGO_SETTINGS_MODULE: config.settings.development
    command: >
      sh -c "python manage.py migrate --noinput &&
      python -m daphne -b 0.0.0.0 -p 8000 config.asgi:application"
    ports:
      - "8000:8000"
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy

volumes:
  postgres_data:
  redis_data:
```

Este Compose é uma base local. Em produção, não exponha PostgreSQL/Redis
publicamente, utilize segredos gerenciados, TLS, backups, políticas de
rede e imagens fixadas por digest.

## 12.3 `docker/django/Dockerfile`

``` dockerfile
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements/ /app/requirements/

RUN pip install --no-cache-dir \
    -r /app/requirements/base.txt

COPY backend/ /app/

EXPOSE 8000

CMD ["python", "-m", "daphne", "-b", "0.0.0.0", "-p", "8000", "config.asgi:application"]
```

O contexto do build deve ser a raiz do monorepo, pois o Dockerfile copia
`backend/`.

## 12.4 `.env.example`

``` env
SECRET_KEY=replace-with-a-long-random-secret
DEBUG=True

ALLOWED_HOSTS=localhost,127.0.0.1

DB_PASSWORD=local-dev-password
DB_PORT=5436
REDIS_PORT=6382

DATABASE_URL=postgresql://realtime_user:local-dev-password@localhost:5436/realtime_db

REDIS_URL=redis://localhost:6382/0

VITE_API_URL=http://localhost:8000/api
VITE_WS_URL=ws://localhost:8000
```

No Docker Compose, o backend utiliza os hostnames internos `db` e
`redis`. Para executar Django diretamente no host, use `localhost` e
certifique-se de que as portas `5436` e `6382` estejam publicadas. A senha
`local-dev-password` é apenas para desenvolvimento local.

Variáveis `VITE_*` são incorporadas ao bundle do navegador. Nunca
coloque segredos nelas.

------------------------------------------------------------------------

# 13. Testes e qualidade

## 13.1 Pirâmide de testes

  Tipo         Ferramentas             Cobertura
  ------------ ----------------------- ---------------------------------
  Unitário     pytest                  Regras e funções
  API          pytest-django           Views, serializers e permissões
  Integração   pytest-django           Banco e services
  WebSocket    WebsocketCommunicator   Consumers e eventos
  Frontend     Vitest                  Hooks e componentes
  E2E          Playwright              Fluxos completos
  Carga        Locust ou k6            Concorrência e capacidade

## 13.2 Cenário principal de integração

``` text
CENÁRIO: atualização de indicadores em tempo real

1. Usuário autenticado abre o dashboard.
2. Frontend consulta os indicadores pela REST API.
3. Frontend conecta ao WebSocket.
4. Backend registra uma operação.
5. PostgreSQL confirma a transação.
6. Evento é publicado no Redis.
7. Consumer recebe o evento.
8. WebSocket envia a mensagem ao usuário autorizado.
9. React atualiza os indicadores.
10. A página permanece carregada, sem reload.
```

## 13.3 Casos obrigatórios

-   Usuário não autenticado tentando conectar.
-   Usuário sem permissão tentando acessar um grupo.
-   Redis indisponível.
-   Queda e recuperação do WebSocket.
-   Evento duplicado.
-   Evento fora de ordem.
-   Múltiplas conexões simultâneas.
-   Falha durante uma transação.
-   Recuperação de estado após reconexão.
-   Mensagem malformada ou acima do limite.
-   Sessão expirada/revogada.
-   Usuários de organizações diferentes.

## 13.4 Definition of Done

Uma funcionalidade só deve ser considerada concluída quando:

-   [ ] Regras de negócio estão fora das Views e Consumers.
-   [ ] Permissões são verificadas no backend.
-   [ ] Testes relevantes foram criados.
-   [ ] Erros são tratados.
-   [ ] Logs permitem diagnosticar falhas.
-   [ ] Contratos de API/eventos estão documentados.
-   [ ] Não há segredos no código.
-   [ ] Lint e testes passam no CI.

------------------------------------------------------------------------

# 14. Segurança e confiabilidade

  -----------------------------------------------------------------------
  Área                                Estratégia
  ----------------------------------- -----------------------------------
  Autenticação HTTP                   Sessão Django ou estratégia
                                      formalmente escolhida

  Autenticação WS                     Middleware de autenticação

  Autorização                         Permissions e validação no servidor

  Origem WS                           AllowedHostsOriginValidator ou
                                      OriginValidator

  Isolamento                          Grupos calculados no servidor

  Banco                               Transações atômicas

  Eventos críticos                    Transactional Outbox

  Reconexão                           Backoff exponencial com jitter

  Sobrecarga                          Rate limiting e limites de payload

  Segredos                            Variáveis de ambiente/secret
                                      manager

  Auditoria                           Activity Logs

  Observabilidade                     Logs estruturados e métricas
  -----------------------------------------------------------------------

Não utilizar `InMemoryChannelLayer` em produção: ele não distribui
eventos entre processos. Redis é o Channel Layer indicado para execução
distribuída.

------------------------------------------------------------------------

# 15. Observabilidade e performance

Acompanhar desde o início:

-   Quantidade de conexões WebSocket ativas.
-   Taxa de conexão e desconexão.
-   Mensagens publicadas e entregues.
-   Falhas de publicação.
-   Latência de atualização.
-   Tamanho e atraso da fila Outbox.
-   Uso de CPU e memória.
-   Pool de conexões PostgreSQL.
-   Latência e memória do Redis.
-   Erros HTTP e WebSocket.

Evolução recomendada:

-   Logs estruturados.
-   Sentry ou ferramenta equivalente para erros.
-   Prometheus para métricas.
-   Grafana para dashboards operacionais.
-   OpenTelemetry para tracing distribuído, quando necessário.

Evitar otimização prematura. Primeiro medir, depois otimizar consultas,
agregações, índices, cache e distribuição de conexões.

------------------------------------------------------------------------

# 16. Plano de implementação

Desenvolver em etapas verticais, mantendo o projeto executável ao final
de cada fase.

## Fase 1 --- Fundação

-   ✅ Criar monorepo.
-   ✅ Criar ambiente virtual Python.
-   ✅ Inicializar Django.
-   ✅ Separar settings por ambiente.
-   ✅ Configurar PostgreSQL.
-   ✅ Criar aplicações Django.
-   ✅ Configurar Ruff e Pytest.
-   ✅ Criar README inicial.

**Entrega:** backend Django inicializado; PostgreSQL via Compose saudável, migrations aplicadas e `manage.py check` ✅ passou. Testes de integração ainda pendentes.

## Fase 2 --- Infraestrutura real-time

-   ✅ Configurar ASGI.
-   ✅ Instalar Django Channels.
-   ✅ Configurar Redis.
-   ✅ Configurar Channel Layer.
-   ✅ Criar consumers para dashboard e notificações.
-   ✅ Configurar WebSocket Routing.
-   [ ] Testar conexão e envio de mensagem.

**Entrega:** infraestrutura e consumers estão ativos; falta validar handshake e envio/recebimento WebSocket.

## Fase 3 --- Backend de indicadores

-   [ ] Definir modelos.
-   [ ] Criar Services.
-   ✅ Criar Selectors.
-   ✅ Criar endpoints REST.
-   ✅ Implementar transações.
-   ✅ Criar eventos.
-   ✅ Implementar autorização por usuário.

**Entrega:** endpoints e eventos implementados; validação autenticada e WebSocket pendentes.

## Fase 4 --- Eventos e notificações

-   ✅ Definir contrato de eventos.
-   ✅ Publicar após commit.
-   ✅ Criar notificações persistentes.
-   [ ] Criar histórico de atividades.
-   [ ] Implementar deduplicação.
-   [ ] Implementar Outbox para eventos críticos.

**Entrega:** notificações persistentes e publicação pós-commit implementadas; histórico, deduplicação e Outbox pendentes.

## Fase 5 --- Frontend

-   [ ] Inicializar React + TypeScript.
-   [ ] Configurar Tailwind.
-   [ ] Configurar roteamento.
-   [ ] Criar layout administrativo.
-   [ ] Criar cards de indicadores.
-   [ ] Criar gráficos.
-   [ ] Criar feed de atividades.
-   [ ] Criar área de notificações.

**Entrega:** dashboard consumindo a REST API.

## Fase 6 --- Integração real-time

-   [ ] Criar WebSocket Manager.
-   [ ] Integrar React com Channels.
-   [ ] Implementar reconexão.
-   [ ] Atualizar TanStack Query.
-   [ ] Implementar sincronização após reconexão.
-   [ ] Tratar erros e sessão expirada.
-   [ ] Testar eventos simultâneos.

**Entrega:** dashboard atualizado sem reload.

## Fase 7 --- Qualidade e performance

-   [ ] Testes unitários.
-   [ ] Testes de integração.
-   [ ] Testes WebSocket.
-   [ ] Testes E2E.
-   [ ] Testes de carga.
-   [ ] Profiling SQL.
-   [ ] Revisão de segurança.
-   [ ] Verificação de isolamento de dados.

**Entrega:** aplicação validada tecnicamente.

## Fase 8 --- Produção

-   [ ] Dockerfiles definitivos.
-   [ ] Configuração de produção.
-   [ ] CI/CD.
-   [ ] HTTPS/WSS.
-   [ ] Logs estruturados.
-   [ ] Monitoramento e alertas.
-   [ ] Backups e restauração testada.
-   [ ] Política de retenção de dados.
-   [ ] Runbook de operação.

**Entrega:** aplicação preparada para implantação.

------------------------------------------------------------------------

# 17. Comandos para iniciar o desenvolvimento

## 17.1 Criar o repositório local

``` bash
mkdir django-realtime-dashboard
cd django-realtime-dashboard

git init

mkdir -p backend/config/settings
mkdir -p backend/apps
mkdir -p backend/shared
mkdir -p backend/infrastructure
mkdir -p backend/requirements

mkdir -p frontend
mkdir -p docker/backend
mkdir -p docker/frontend
mkdir -p scripts
mkdir -p tests/integration
mkdir -p tests/e2e
mkdir -p docs/adr
mkdir -p .github/workflows
```

## 17.2 Criar ambiente Python

``` bash
python3.13 -m venv .venv
source .venv/bin/activate
```

Criar `backend/requirements/base.txt` e
`backend/requirements/development.txt` conforme as seções anteriores.

Instalar dependências:

``` bash
pip install -r backend/requirements/development.txt
```

## 17.3 Inicializar Django

``` bash
cd backend

django-admin startproject config .

python manage.py check
```

Antes de executar comandos que carregam o projeto, criar `.env` e
configurar `DJANGO_SETTINGS_MODULE` adequadamente.

## 17.4 Criar frontend

Na raiz do repositório:

``` bash
npm create vite@latest frontend -- --template react-ts

cd frontend
npm install
```

## 17.5 Inicializar Git

Na raiz:

``` bash
git add .
git commit -m "chore: initialize Django real-time dashboard architecture"
```

------------------------------------------------------------------------

# 18. Estratégia de desenvolvimento com IA

Ferramentas como Claude Code, GitHub Copilot e ChatGPT devem apoiar
análise, implementação, revisão e testes.

Não delegar a arquitetura inteira para um agente sem revisão. Trabalhar
por tarefas pequenas e verificáveis.

## Fluxo recomendado para cada tarefa

1.  Entender o requisito.
2.  Identificar o módulo responsável.
3.  Definir contratos e critérios de aceite.
4.  Planejar a alteração.
5.  Implementar.
6.  Criar ou atualizar testes.
7.  Executar lint e testes.
8.  Revisar segurança e impacto arquitetural.
9.  Atualizar documentação.
10. Criar commit pequeno e descritivo.

## Instruções para agentes de código

-   Respeitar a arquitetura modular.
-   Não colocar regra de negócio em Views ou Consumers.
-   Não introduzir dependências sem justificar.
-   Não alterar contratos de eventos sem atualizar documentação e
    testes.
-   Não ignorar erros de tipagem ou lint.
-   Não armazenar segredos no repositório.
-   Não criar abstrações genéricas sem caso de uso.
-   Não considerar mensagens Redis como fonte de verdade.
-   Criar testes para fluxos críticos.
-   Explicar trade-offs das decisões relevantes.

------------------------------------------------------------------------

# 19. Referências oficiais

-   Django 5.2: https://docs.djangoproject.com/en/5.2/
-   Django Channels: https://channels.readthedocs.io/en/stable/
-   Channels Redis: https://github.com/django/channels_redis
-   Django REST Framework: https://www.django-rest-framework.org/
-   Python asyncio: https://docs.python.org/3/library/asyncio.html
-   PostgreSQL: https://www.postgresql.org/docs/
-   Redis: https://redis.io/docs/latest/
-   React: https://react.dev/
-   Vite: https://vite.dev/
-   TanStack Query: https://tanstack.com/query/latest
-   Zustand: https://zustand.docs.pmnd.rs/
-   Pytest: https://docs.pytest.org/
-   Playwright: https://playwright.dev/

------------------------------------------------------------------------

# 20. Critérios finais de conclusão

O projeto estará tecnicamente funcional quando:

-   [ ] A API REST fornecer o estado inicial do dashboard.
-   [ ] Uma operação persistida atualizar os indicadores sem reload.
-   [ ] Notificações forem entregues em tempo real.
-   [ ] Cada usuário receber somente eventos autorizados.
-   [ ] Redis distribuir mensagens entre processos ASGI.
-   [ ] A aplicação recuperar o estado após desconexões.
-   [ ] Eventos críticos puderem ser recuperados após falhas.
-   [ ] Testes automatizados cobrirem os fluxos essenciais.
-   [ ] Logs e métricas permitirem diagnosticar problemas.
-   [ ] O deploy funcionar com configurações seguras.

## Primeiro marco de desenvolvimento

**Implementar um fluxo vertical completo:**

``` text
Django Service
      |
      v
PostgreSQL
      |
      v
Redis Channel Layer
      |
      v
Django Channels
      |
      v
WebSocket
      |
      v
React Dashboard atualizado
```

Começar com um único indicador, um evento e um cliente conectado.
Validar o fluxo completo antes de adicionar notificações, múltiplos
grupos, gráficos complexos ou otimizações.

**Decisão final:** manter o monólito modular, com Django como núcleo de
negócio, PostgreSQL como fonte de verdade, Redis como infraestrutura de
mensagens e React como camada de apresentação. Essa base permite evoluir
o projeto sem assumir prematuramente a complexidade de microservices.
