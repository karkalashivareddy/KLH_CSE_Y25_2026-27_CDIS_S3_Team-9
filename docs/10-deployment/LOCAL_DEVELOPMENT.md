# Local development

**Purpose/scope:** repeatable local setup; cloud accounts/services are not used. Java 25, Node 24/npm 11 and Docker are required. Maven is required for API development unless using Compose's Maven build stage. Docker Compose v2 plugin required.

## Start

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose config --quiet
docker compose up --build
# Optional second API instance shares PostgreSQL carts and Redis sessions
docker compose --profile two-api up --build
```

Open `http://localhost:5173`; catalog is `/catalog`, customer cart is `/cart`, orders are `/orders`, and the web container reverse-proxies the API. API A is loopback-accessible at `http://localhost:8080`; API B is at `http://localhost:8081` when enabled with `docker compose --profile two-api up --build`. Both share the `api` network alias, and Nginx resolves it dynamically. Readiness is available at port 8081 inside each API container at `/actuator/health/readiness`; `/actuator/health/messaging` reports outbox and broker state. PostgreSQL is loopback-published by default; Redis and RabbitMQ are private to the Compose data network, with RabbitMQ AMQP/management loopback-published for inspection. API instances require PostgreSQL, Redis and RabbitMQ. Current source includes Flyway migrations through V15; the latest recorded isolated candidate verification is V14, so V15 must be applied and verified in an isolated candidate before describing it as a verified runtime. Spring Session uses Redis (`APP_SESSION_REDIS_NAMESPACE`, `APP_SESSION_TIMEOUT`). Order lifecycle changes write to the PostgreSQL outbox, and a scheduled publisher drains it to RabbitMQ; consumers persist in-app notifications and an activity projection. `.env.example` is local-only; `APP_SECURITY_COOKIE_SECURE=false` is for local HTTP and production must set it true behind HTTPS. `REDIS_PASSWORD` and `RABBITMQ_PASSWORD` are optional locally and must be protected deployment secrets. These are single local nodes, not HA. Stop with `docker compose down` to preserve PostgreSQL/Redis/RabbitMQ volumes. There is no default administrator account.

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

### Rehearse and release the V10 to V14 upgrade

1. Build and tag the candidate API separately. Retain the running V10 image. Take an authorized PostgreSQL custom-format backup and record its checksum, schema version and timestamp. Store it outside the repository with restricted access.
2. Restore the backup into a separate Compose project with distinct volumes, ports and credentials. Verify the destination database name and that Flyway history ends at V10. Start the candidate against the restored database and confirm V11 through V14 apply. Restart the candidate to verify Flyway validation.
3. Compare the preexisting catalog, user, cart, order, payment, inventory and outbox records against the backup. Exercise profile editing, address book ownership and wishlist persistence using synthetic accounts. Confirm that editing a saved address preserves the historical order address.
4. After the owner authorizes the primary upgrade, pause writes, create and validate a fresh backup, then start one candidate API against the primary database. Check Flyway history and readiness before switching the frontend and releasing traffic.
5. If rollback is needed before accepting writes, stop the candidate and redeploy the retained image with the matching frontend. If customer traffic used the candidate, assess credential revocations and guest carts before rolling back application behavior. Leave the migrations intact and rehearse any backup restoration in a separate database. Account for writes made since the backup before a database cutover.

### Recovery email in a synthetic environment

Use an SMTP capture service such as Mailpit with synthetic email addresses on an isolated network. Configure the API process with `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `APP_RECOVERY_SENDER`, and `APP_RECOVERY_RESET_PAGE`. The reset page must be the trusted storefront URL ending in `/reset-password`, served over HTTPS or HTTP loopback. Keep the mail viewer bound to loopback. Real deployments should configure authenticated SMTP, use HTTPS, and restrict access to mail and application logs.
