# Backend build and Testcontainers verification

**Executed:** 2026-11-30 on `feat/mongodb-premium-redesign` @ `398a4b3` (Maven wrapper commit).
**Working directory:** `apps/api`.
**Scope:** real local execution only. No hosted CI result is claimed. No application code, `pom.xml`, Compose, Terraform, route, guard or API contract was changed by this verification.

## Toolchain actually used

| Check | Command | Result |
| --- | --- | --- |
| System Maven | `Get-Command mvn` | `mvn NOT FOUND` before the wrapper was added |
| Java | `java -version` | `Java version: 25` (Oracle JDK 25) |
| Docker daemon | `docker info --format '{{.ServerVersion}}'` | exit `0`, server `29.7.2` |
| Wrapper version | `.\\mvnw.cmd -version` | exit `0`; `Apache Maven 3.9.11`, Java 25 |
| Wrapper pin | `.mvn/wrapper/maven-wrapper.properties` | `distributionUrl=.../apache-maven/3.9.11/apache-maven-3.9.11-bin.zip`, matching `apps/api/Dockerfile:1` |

## Commands and real results

| Command | Exit | Result | Status |
| --- | ---: | --- | --- |
| `.\\mvnw.cmd -B -ntp clean verify` | `0` | `BUILD SUCCESS`; `Tests run: 66, Failures: 0, Errors: 0, Skipped: 36`; repackaged `cloudresilience-api-0.1.0-SNAPSHOT.jar` | **PASS** |
| `.\\mvnw.cmd -B -ntp -DrunIntegrationTests=true test` | `0` | `BUILD SUCCESS`; `Tests run: 66, Failures: 0, Errors: 0, Skipped: 0` in 19 test classes | **PASS** |

The default `clean verify` run deliberately skips 36 Testcontainers-gated tests because `CartIntegrationTest`, `EventDrivenIntegrationTest`, `IdentityIntegrationTest`, `RedisOutageIntegrationTest`, `SharedSessionIntegrationTest`, `InventoryConcurrencyIntegrationTest`, `OrderIntegrationTest` and `OutboxLeaseIntegrationTest` require `@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")`. Since Docker was available, the second command activated them. The second run overwrote `target/surefire-reports` with 19 XML reports totalling 66 tests, 0 failures, 0 errors and 0 skips.

## Testcontainers scope observed in the second run

The run used disposable Testcontainers PostgreSQL 17.7 and Redis containers (for example the `OrderIntegrationTest` log shows `jdbc:postgresql://localhost:60073/test` and Flyway applying all five migrations). It also covered event-driven/outbox, cart, identity/session and inventory concurrency flows. These are local container results, not a claim of cloud deployment, real payments or measured RTO/RPO.

## Honesty note

- The earlier `docs/qa/evidence/gate1/README.md` and `docs/migration/03-security-findings.md` rows saying backend tests were `BLOCKED` described the state before the approved wrapper existed. They are historical records and were not rewritten; this document supersedes that status for commit `398a4b3`.
- The wrapper commit contains only `mvnw`, `mvnw.cmd` and `.mvn/wrapper/maven-wrapper.properties`. No dependency, Dockerfile, `pom.xml`, application code or persistence behaviour was changed.
- `docs/09-testing/FINAL_VALIDATION_MATRIX.md` has a pre-existing uncommitted user edit and remains untouched/uncommitted.
