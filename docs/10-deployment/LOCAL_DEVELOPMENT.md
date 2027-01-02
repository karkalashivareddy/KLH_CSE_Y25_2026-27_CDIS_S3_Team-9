# Local development

**Purpose/scope:** repeatable local setup; cloud accounts/services are not used. Java 25 for the API build, Node 24/npm 11 and Docker Compose v2 are required. The current isolated release candidate is validated at schema V31 by the release wrapper; the default local `5173`/`8080` Compose setup remains separate.

## Start

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose config --quiet
docker compose up --build
# Optional second API instance shares PostgreSQL carts and Redis sessions
docker compose --profile two-api up --build
```

Open `http://localhost:5173`; catalog is `/catalog`, customer cart is `/cart`, orders are `/orders`, and the web container reverse-proxies the API. API A is loopback-accessible at `http://localhost:8080`; API B is at `http://localhost:8081` when enabled with `docker compose --profile two-api up --build`. Both share the `api` network alias, and Nginx resolves it dynamically. Readiness is available at port 8081 inside each API container at `/actuator/health/readiness`; `/actuator/health/messaging` reports outbox and broker state. PostgreSQL is loopback-published by default; Redis and RabbitMQ are private to the Compose data network, with RabbitMQ AMQP/management loopback-published for inspection. API instances require PostgreSQL, Redis and RabbitMQ. The repository contains Flyway migrations through V31. The isolated release wrapper applies and validates the V31 candidate migrations only in its project-scoped database; do not apply them to a primary/customer database without separate authorization. Spring Session uses Redis (`APP_SESSION_REDIS_NAMESPACE`, `APP_SESSION_TIMEOUT`). Order lifecycle changes write to the PostgreSQL outbox, and a scheduled publisher drains it to RabbitMQ; consumers persist in-app notifications and an activity projection. `.env.example` is local-only; `APP_SECURITY_COOKIE_SECURE=false` is for local HTTP and production must set it true behind HTTPS. `REDIS_PASSWORD` and `RABBITMQ_PASSWORD` are optional locally and must be protected deployment secrets. These are single local nodes, not HA. Stop with `docker compose down` to preserve PostgreSQL/Redis/RabbitMQ volumes. There is no default administrator account.

## Common tasks

```powershell
docker compose logs -f api
docker compose down             # preserve named database/cache volumes
cd apps/web; npm ci; npm run lint; npm run typecheck; npm test; npm run build
mvn -f apps/api/pom.xml clean verify
mvn -f apps/api/pom.xml verify -DrunIntegrationTests=true # requires Docker; PostgreSQL/Redis/RabbitMQ Testcontainers
```

Do not run `down -v` if PostgreSQL/cart/order/event data matters. Never use local passwords in hosted environments. There is no default admin user. Authentication uses same-origin Spring Session Redis sessions, HttpOnly cookies, session ID rotation, and CSRF tokens. Redis, RabbitMQ and PostgreSQL are private to Compose networks; only loopback ports are published. Configure datasource values, `REDIS_HOST`, `REDIS_PORT`, optional `REDIS_PASSWORD`, `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USERNAME`, `RABBITMQ_PASSWORD`, `APP_SESSION_TIMEOUT`, and `APP_SESSION_REDIS_NAMESPACE`; connect/read timeouts default to two seconds. Redis outage makes readiness fail and session-backed requests fail closed; there is no in-memory fallback. A RabbitMQ outage does not fail readiness: committed outbox rows remain `PENDING` and drain after recovery. `APP_MESSAGING_ENABLED=false` disables listeners for broker-free API tests; `APP_OUTBOX_PUBLISHER_ENABLED=false` disables the publisher. Compose/image/test results must be recorded in the phase report after actually run.

### Development catalog

After the API has applied Flyway migrations, load four development products into the local Compose database. Repeated runs preserve remaining stock and existing product edits. The seed records opening inventory movements and creates a disabled actor for the audit trail.

```powershell
Get-Content -Raw scripts/seed-development-catalog.sql | docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

### Rehearse the V30 to V31 migration (isolated only)

1. For a V31 migration rehearsal, use a synthetic V30 database snapshot or fixture, never the live demo/customer database. Record the source database name, Flyway version, backup checksum and timestamp; keep backups outside the repository.
2. Restore into a separate Compose project with distinct project name, volumes, ports and credentials. Verify the restored database identity and that `flyway_schema_history` ends at V30. Start the V31 API candidate and verify V31 applies once; restart it and confirm Flyway validation and application readiness.
3. Compare the preexisting catalog, memberships, users, carts, orders, payments, inventory and outbox rows against the isolated snapshot. For V31, verify only missing eligible collection memberships were backfilled and existing curated membership order was preserved. Use synthetic accounts for any account workflow.
4. Do not run a candidate migration against a primary/customer database without explicit owner authorization. Before any authorized production change, create and verify a fresh backup, pause writes as required by the approved plan, then check Flyway history and readiness before routing traffic.
5. Flyway migrations are forward-only; there is no automatic schema downgrade. A retained application image is a safe rollback only if it remains compatible with the migrated schema and the post-migration data. Otherwise stop writes and rehearse restoring the verified backup into an isolated target; reconcile writes made since the backup before any authorized cutover. Do not delete or rewrite migration history.

### Recovery email in a synthetic environment

Use an SMTP capture service such as Mailpit with synthetic email addresses on an isolated network. Configure the API process with `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `APP_RECOVERY_SENDER`, and `APP_RECOVERY_RESET_PAGE`. The reset page must be the trusted storefront URL ending in `/reset-password`, served over HTTPS or HTTP loopback. Keep the mail viewer bound to loopback. Real deployments should configure authenticated SMTP, use HTTPS, and restrict access to mail and application logs.
