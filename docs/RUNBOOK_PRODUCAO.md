# Runbook de produção

## Preparar o servidor

1. Use um host Linux com Docker Engine e Compose v2. Configure os registros DNS `A`/`AAAA` de `DOMAIN` para esse host e permita entrada nas portas 80 e 443.
2. Baixe o repositório e crie `.env.production` a partir de `.env.production.example`.
3. Gere valores independentes para `SECRET_KEY`, `DB_PASSWORD`, `REDIS_PASSWORD` e `ALERT_WEBHOOK_TOKEN_FILE`. Exemplo: `openssl rand -hex 64` para cada segredo. Senhas alfanuméricas em hexadecimal evitam problemas de codificação na URL do PostgreSQL/Redis.
4. Crie o arquivo indicado por `ALERT_WEBHOOK_TOKEN_FILE`, com um token hexadecimal aleatório, diretório `secrets/` com permissões `700` e arquivo com permissões `644`. Docker monta o arquivo dentro dos dois containers que precisam ler o token; o diretório privado protege o arquivo no host.
5. Troque o domínio de exemplo em `DOMAIN`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` e `CSRF_TRUSTED_ORIGINS`. Não ative `SECURE_HSTS_INCLUDE_SUBDOMAINS` nem `SECURE_HSTS_PRELOAD` enquanto todos os subdomínios HTTPS não estiverem prontos.
6. Configure o pacote GHCR como público ou autentique o Docker no servidor com um token somente de leitura de pacotes.

Antes de liberar tráfego, rode `docker compose ... exec backend python manage.py check --deploy`. Gere uma `SECRET_KEY` com pelo menos 50 caracteres aleatórios. Os avisos HSTS sobre subdomínios e preload só devem ser removidos quando a equipe confirmar que a política TLS se aplica a todos os subdomínios.

O arquivo `.env.production`, os tokens e os dumps do banco são ignorados pelo Git. Não os adicione ao repositório.

## Primeira subida e atualizações

```bash
docker compose --env-file .env.production -f docker-compose.production.yml pull
docker compose --env-file .env.production -f docker-compose.production.yml run --rm migrate
docker compose --env-file .env.production -f docker-compose.production.yml up -d --remove-orphans
```

O serviço `migrate` aplica migrations e coleta os arquivos estáticos do admin antes de iniciar o backend. Caddy solicita e renova certificados HTTPS; o mesmo proxy encaminha `/api/`, `/admin/` e `/ws/` para Django e serve o frontend nos demais caminhos. O backend, PostgreSQL, Redis e exporters não publicam portas na interface externa.

Para testar a stack com imagens locais, acrescente `--build` ao `up`. Para atualizar, publique uma tag `vX.Y.Z`, confira o workflow de publicação e repita os comandos de pull/migrate/up no servidor.

## Monitoramento e alertas

```bash
docker compose --profile monitoring --env-file .env.production \
  -f docker-compose.production.yml up -d
```

Prometheus coleta métricas HTTP do Django, PostgreSQL e Redis. As regras em `monitoring/alerts.yml` detectam dependências sem resposta e aumento de erros 5xx. Alertmanager envia alertas e resoluções para a API privada do Django; administradores recebem notificações persistentes no dashboard. Os painéis Prometheus e Alertmanager só escutam em `127.0.0.1`; acesse com um túnel SSH às portas 9090 e 9093. `/metrics`, `/health/` e `/internal/alerts/` não são encaminhados pelo proxy público.

Veja a saúde e os logs:

```bash
docker compose --env-file .env.production -f docker-compose.production.yml ps
docker compose --env-file .env.production -f docker-compose.production.yml logs --since=15m backend outbox-worker retention-worker proxy
```

Os logs da aplicação e do proxy são JSON em stdout. Health checks verificam PostgreSQL e Redis; investigue a saída dos exporters e as notificações críticas quando uma dependência falhar.

## Backup e restauração

Agende o backup fora do host de produção também, copiando o dump criptografado para armazenamento externo. Exemplo de execução diária às 02:00 UTC via cron:

```cron
0 2 * * * cd /srv/django-realtime-dashboard && scripts/backup_postgres.sh >> /var/log/dashboard-backup.log 2>&1
```

O script mantém os backups recentes no diretório `backups/` conforme `BACKUP_RETENTION_DAYS` (padrão de 14 dias). Faça cópia externa com controle de acesso e criptografia do armazenamento.

Para validar uma restauração, escolha um nome novo de banco vazio. O script cria esse banco e não apaga o banco atual:

```bash
RESTORE_DATABASE=realtime_restore_check scripts/restore_postgres.sh backups/dashboard-AAAAMMDDTHHMMSSZ.dump
```

Valide tabelas e dados no banco restaurado antes de promover o serviço. A promoção exige uma janela de manutenção: pare os workers, faça um backup final, atualize `POSTGRES_DB`/`DATABASE_URL`, execute migrations e suba os serviços. Nunca use o banco de restauração para substituir o banco ativo sem validar os dados e registrar o procedimento de retorno.

## Retenção

`retention-worker` executa `purge_expired_data` diariamente. `DATA_RETENTION_DAYS` (padrão 365) remove atividades e notificações já lidas mais antigas que o limite; notificações não lidas são preservadas. `OUTBOX_RETENTION_DAYS` (padrão 30) remove somente eventos entregues. Ajuste os limites à política de dados da organização antes da primeira subida.

## Retorno de versão e incidentes

- Para rollback de aplicação, defina `BACKEND_IMAGE` e `FRONTEND_IMAGE` para a última tag estável e repita pull/up. Migrations são compatíveis com rollback somente quando a migration anterior foi planejada para isso.
- Se o backend ficar indisponível, confira primeiro health checks, PostgreSQL, Redis e logs JSON; depois verifique alertas 5xx e a conectividade interna do Compose.
- Em falha do host, crie outro host com o mesmo domínio, recupere o `.env.production` do cofre de segredos, restaure o último dump validado e confira a resolução DNS/TLS antes de liberar tráfego.
- Registre horário, alerta, impacto, versão, ações e resultado da recuperação no sistema de incidentes da equipe.

## CI/CD

`.github/workflows/ci.yml` executa checks backend/frontend e builds das imagens em push/PR. `.github/workflows/release.yml` publica imagens no GHCR ao enviar tags `vX.Y.Z`. Para habilitar o deploy manual, configure o ambiente GitHub `production` com as variáveis `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH`, `DEPLOY_PORT`, `DEPLOY_KNOWN_HOSTS`, `GHCR_USERNAME` e os segredos `DEPLOY_SSH_KEY` e `GHCR_PULL_TOKEN`; depois execute `Deploy production` em Actions. O host público e as chaves pertencem à equipe e não são definidos neste repositório.
