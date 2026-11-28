# Lab setup snippets (lab kit)

For the content agent: put the block below at the top of each week (week-level `setup`
`desc` + `steps`; where a week already has `setup`, replace it). Keep the old manual
commands as the stated fallback. Where a lab has its own `setup`, apply the "In the labs"
edits. VI overlays need the same change. All commands run from the repository root.
Windows: `.\labs\lab.ps1` with the same verbs.

Common fallback sentence to append to `desc` ("Fallback" below names what to keep):
"No lab kit? Use the manual commands below."

Schema reminder: code blocks hold runnable code only; put explanations in `text` / `note`.

## db-w1
- desc: `Start the seeded lab database (10 000 accounts, 500 000 transactions). You reuse it for all four DB weeks.`
- steps:
  1. "Start Postgres and wait until it is seeded:" `./labs/lab.sh up db` (bash)
  2. "Open a SQL shell and check the data:" `./labs/lab.sh psql` then `SELECT COUNT(*) FROM transactions;`
- Fallback: keep the `docker run --name pg-lab ...` step and the full seed SQL. Remove nothing
  from the data file: `labs/initdb/01_week1_seed.sql` is an exact copy of that SQL block.
  If the SQL changes, regenerate the file.

## db-w2
- desc: `Uses the Week 1 database. The starter app in labs/starter already has Liquibase and the datasource configured.`
- steps: `./labs/lab.sh up db`; lab 3: `./labs/lab.sh app db`
- In the labs (lab 3): the pom, `application.yml` and `mkdir` steps are already done in the starter.
  Add new changeSets as files in `db/changelog/changes/` and include them from the master file.
  Replace `mvn liquibase:rollback ...` with, from `labs/starter`:
  `./mvnw liquibase:rollback -Dliquibase.rollbackCount=1` (plugin is configured; verified).

## db-w3
- desc: `Uses the Week 1 database and the starter app (labs/starter), which already has the entities, a 3-connection pool and the /slow endpoint.`
- steps: `./labs/lab.sh up db`; `./labs/lab.sh app db`
- In the labs: lab 2 setup (pom, yml, SlowController) and lab 3 setup (entities, repositories)
  become fallback only. Do not paste `SlowController`: `/slow` exists and a second mapping
  stops the app. For SQL logging, set `show-sql: true` and `org.hibernate.SQL: DEBUG` in the
  `db` section of `labs/starter/src/main/resources/application.yml`.
  `Account.transactions` is already mapped; `findAllWithTransactions()` stays the exercise.

## db-w4
- desc: `Uses the Week 1 database. Open two terminals, one psql session in each.`
- steps: `./labs/lab.sh up db`; "In each terminal:" `./labs/lab.sh psql`
- Fallback: `docker exec -it pg-lab psql -U postgres`. Lab-level reset SQL stays.

## java-w5
- desc: `No infrastructure needed. The starter app already has /gc-stress.`
- steps:
  1. "Run with the GC flags (stop with Ctrl+C):"
     `LP_JVM_ARGS="-Xms256m -Xmx512m -XX:+UseG1GC -Xlog:gc*:file=/tmp/gc.log" \`
     `  ./labs/lab.sh app`
- In the labs: skip "Add this endpoint". The IntelliJ VM Options text stays as the fallback.
  For lab 2 change only the value of `LP_JVM_ARGS` (`-XX:+UseZGC`, other log file).
  Windows: `$env:LP_JVM_ARGS="..."` then `.\labs\lab.ps1 app`, with a Windows log path.

## java-w6
- desc: `No infrastructure needed. The starter has /hold; /leak is a stub you implement in LabController.`
- steps: `LP_JVM_ARGS="-Xmx256m -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/" \`
  `  ./labs/lab.sh app`
- In the labs: lab 2 skip the `/hold` code. `your-endpoint` is `leak`. `jps -l` shows
  `com.banking.app.BankingAppApplication`.
- If the app no longer starts (because of Week 3 code that needs JPA): `up db`, then `app db`.

## spring-w7
- desc: `Uses the starter app with the db profile, so DataSource autoconfiguration is active for lab 2. Actuator endpoints are already exposed.`
- steps: `./labs/lab.sh up db`; `./labs/lab.sh app db`
- Fallback: the existing pom and `application.yml` steps.
  Without the `db` profile, `DataSourceAutoConfiguration` shows as excluded.

## spring-w8
- desc: `Uses the starter app with the db profile; spring-boot-starter-aop and JPA are already there.`
- steps:
  1. `./labs/lab.sh up db`
  2. "Let Hibernate create your lab tables for this week:"
     `SPRING_JPA_HIBERNATE_DDLAUTO=update ./labs/lab.sh app db`
- Not verified with a Payment entity (none ships in the starter).

## infra-w9
- desc: `Package the starter app. Stop the lab kit first so ports 5432, 6379 and 8080 are free for your own Compose stack.`
- steps: `./labs/lab.sh down`; `cd labs/starter`; `./mvnw clean package -DskipTests`
  (produces `target/myapp.jar`, the name the Dockerfile uses)
- In the labs: replace `mvn clean package`. The Compose app service (exercise and solution)
  needs `SPRING_PROFILES_ACTIVE: db,redis` and `SPRING_LIQUIBASE_ENABLED: "false"` (the
  Liquibase precondition halts on an empty database).
- CONTENT BUG to fix: for Spring Boot 3.2+ the launcher class in the solution Dockerfile and
  hint is `org.springframework.boot.loader.launch.JarLauncher`.

## infra-w9b
No change. minikube with public images; the lab kit is not involved.

## infra-w10
Keep the existing minikube setup. Only change:
- Build from `labs/starter`: `cd labs/starter`, `./mvnw clean package -DskipTests`, then
  `eval $(minikube docker-env)` and `docker build -t my-banking-app:v1 .` (learner's Dockerfile).
- Deployment env: without `SPRING_PROFILES_ACTIVE` the app runs with no database, which is
  fine for the first deployment/service labs. For the probe lab add `SPRING_PROFILES_ACTIVE=db`
  and `SPRING_LIQUIBASE_ENABLED=false`.
- Pre-existing inconsistency: lab 3 stops the host container `pg-lab` while the solution points
  at an in-cluster `postgres-svc` that no step creates. Needs a content decision.

## infra-w11
Keep the existing setup; same "build from labs/starter" change as infra-w10.

## infra-w12, infra-w13
No change.

## net-w14
- Lab 1 setup: replace `docker start pg-lab` with `./labs/lab.sh up db` (fallback: the old line).

## net-w15
No change. If a step calls `localhost:8080`: `./labs/lab.sh app`.

## design-w16
- desc: `Starts Redis and the lab database; the starter already has the Redis and cache dependencies and a 30 s TTL.`
- steps:
  1. `./labs/lab.sh up db redis`
  2. `./labs/lab.sh app db,redis`
  3. "Make redis-cli work without installing it:"
     `redis-cli() { docker exec -i redis-lab redis-cli "$@"; }`
- In the labs: skip the `docker run`, pom and yml steps (fallback). Lab 2 needs a 10 s TTL:
  `SPRING_CACHE_REDIS_TIMETOLIVE=10s ./labs/lab.sh app db,redis`.
  `docker stop redis-lab` works unchanged; restart with `./labs/lab.sh up redis`.

## kafka-w17
- desc: `Single-node Kafka in KRaft mode. The helpers run the console tools inside the container.`
- steps:
  1. `./labs/lab.sh up kafka`
  2. "Define in every terminal you open:"
     `kbin() { docker exec -i kafka-lab /opt/kafka/bin/"$@"; }`
     `kit()  { docker exec -it kafka-lab /opt/kafka/bin/"$@"; }`
- IMPORTANT: the container is `kafka-lab` (week 19 uses that name), not `kafka`. Update the
  helper definitions and any other `docker ... kafka` command in weeks 17-18.
- Fallback: `docker run -d --name kafka-lab -p 9092:9092 apache/kafka:3.9.0`.
- The kit runs `apache/kafka:4.0.0` (override: `LP_KAFKA_IMAGE=apache/kafka:3.9.0`). The week's
  commands were not run against 4.0.0; verify them or pin one version everywhere.

## kafka-w18
- desc: `Same Kafka and helpers as week 17. Use the starter app; spring-kafka is already a dependency.`
- steps:
  1. `./labs/lab.sh up kafka`
  2. "Put each lab's YAML in `labs/starter/src/main/resources/application-lab.yml`, then:"
     `./labs/lab.sh app kafka,lab`
- Java classes go under `com.banking.app` (replace `com.example.lab`, including in the YAML).
  Remove the previous lab's listener before the next one.

## rel-w19
- desc: `Uses the starter app with Postgres and Kafka.`
- steps:
  1. `./labs/lab.sh up db kafka`
  2. `./labs/lab.sh app db,kafka`
- In the labs: lab 1 replace `docker start pg-lab` + `./mvnw spring-boot:run`. Lab 1 still adds
  the Resilience4j dependency (`spring-boot-starter-aop` is already there). Lab 2:
  `docker exec -it pg-lab psql -U postgres` works unchanged. Lab 3: skip the `docker run`,
  dependency and YAML steps (fallback).

## obs-w20
- desc: `One command starts Grafana/Loki/Tempo/Prometheus and Postgres (database "shop" with pg_stat_statements). The starter's obs profile already holds the dependencies, application.yml and logback config.`
- steps:
  1. `./labs/lab.sh up obs`
  2. `./labs/lab.sh app obs`
- In the labs: lab 1 skip the two `docker run`, pom, yml and logback steps (fallback); add only
  the domain classes and controller, under `com.banking.app`. Lab 3: replace
  `docker exec pg psql -U postgres -d shop -c` with `./labs/lab.sh psql -d shop -c`
  (the extension already exists). The kit's Postgres password is `lab`, not `postgres`.
  `docker stop lgtm` works unchanged.

## Weeks needing no change
infra-w9b, infra-w12, infra-w13, net-w15.
