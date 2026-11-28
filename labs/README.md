# Lab kit

Run everything from the repository root. You need Docker (Compose 2.20+) and JDK 17+.
No local Maven, Postgres, Kafka or Redis install is needed.

## Quickstart

```bash
./labs/lab.sh doctor        # checks Docker, Java, ports and says how to fix
./labs/lab.sh up db         # start + wait until healthy (db | kafka | redis | obs)
./labs/lab.sh app db        # starter Spring Boot app on http://localhost:8080
./labs/lab.sh psql          # SQL shell (password is "lab")
./labs/lab.sh down          # stop; database data is kept
```

Windows (PowerShell): same verbs, `.\labs\lab.ps1 up db`; quote lists: `app "db,redis"`.
Without the helper: `docker compose -f labs/compose.yml --profile db up -d --wait`,
then in `labs/starter`: `./mvnw spring-boot:run -Dspring-boot.run.profiles=db`.
The first app start downloads Maven and dependencies (needs internet, a few minutes).

## Per week

| Week | Start | Run the app | Reset |
|---|---|---|---|
| 1, 4 DB | `up db` | not needed (`psql`) | `reset db` |
| 2, 3 DB | `up db` | `app db` | `reset db` |
| 5, 6 Java | nothing | `app` | restart the app |
| 7, 8 Spring | `up db` | `app db` | `reset db` |
| 9 Docker | `down` first (frees ports) | `./mvnw clean package -DskipTests` | your own compose |
| 9b-13 K8s | minikube (see the week) | image built from `labs/starter` | `minikube delete` |
| 14 Net | `up db` | not needed | - |
| 15 Net | nothing | `app` if a step calls localhost:8080 | - |
| 16 Cache | `up db redis` | `app db,redis` | `reset redis` |
| 17 Kafka | `up kafka` | not needed | `reset kafka` |
| 18 Kafka | `up kafka` | `app kafka` | `reset kafka` |
| 19 Reliability | `up db kafka` | `app db,kafka` | `reset db kafka` |
| 20 Observability | `up obs` (Grafana :3000, admin/admin) | `app obs` | `reset obs` |

Commands in the table are verbs of `./labs/lab.sh`, except Maven/minikube.

Tools without installing them: `lab.sh psql -d shop`, `lab.sh redis-cli ping`,
`lab.sh kafka-topics --list` (any `kafka-*` tool). JVM flags for weeks 5-6:
`LP_JVM_ARGS="-Xmx256m -Xlog:gc*" ./labs/lab.sh app`.

## Good to know

- `up db` seeds 10 000 accounts and 500 000 transactions on first start, plus a `shop`
  database for week 20. `reset db` re-seeds from scratch (`db` and `obs` share the data).
- Once your code uses a repository, the app no longer starts without the `db` profile.
  Run `app db`; for tests use `./mvnw test -Dspring.profiles.active=db`.
- Ports listen on 127.0.0.1 only. Change them in `labs/.env`, one per line, e.g.
  `LP_PG_PORT=15432`. Names: `LP_PG_PORT` 5432, `LP_KAFKA_PORT` 9092,
  `LP_REDIS_PORT` 6379, `LP_GRAFANA_PORT` 3000, `LP_OTLP_GRPC_PORT` 4317,
  `LP_OTLP_HTTP_PORT` 4318, `LP_LOKI_PORT` 3100, `LP_APP_PORT` 8080.
  The app started by `lab.sh app` follows them; adjust ports in lab commands too.
- Containers are named `pg-lab`, `kafka-lab`, `redis-lab`, `lgtm`, so commands such as
  `docker stop pg-lab` in the lessons keep working.

## Common problems

| Symptom | Fix |
|---|---|
| `port is already allocated` | `lab.sh doctor`; stop the other process or set `LP_*_PORT` |
| `container name ... already in use` | old manual container: `docker rm -f pg-lab` (its data is lost) |
| `Cannot connect to the Docker daemon` | start Docker Desktop (`open -a Docker`) |
| Apple Silicon | nothing to do: all images used here have arm64 builds |
| `JAVA_HOME` / "release version 17 not supported" | `export JAVA_HOME=$(/usr/libexec/java_home -v 17+)` |
| Tables missing or edited by experiments | `lab.sh reset db` |
| Linux: `permission denied` on `docker` | add your user to the `docker` group, log in again |

---

## Tiếng Việt

Chạy mọi lệnh từ thư mục gốc của repo. Chỉ cần Docker và JDK 17+.

```bash
./labs/lab.sh doctor     # kiểm tra môi trường, chỉ cách sửa
./labs/lab.sh up db      # bật hạ tầng: db | kafka | redis | obs
./labs/lab.sh app db     # chạy app Spring Boot mẫu (cổng 8080)
./labs/lab.sh reset db   # xoá dữ liệu và seed lại từ đầu
./labs/lab.sh down       # tắt, vẫn giữ dữ liệu database
```

- Windows: dùng `.\labs\lab.ps1` với cùng các lệnh.
- Tuần nào cần bật gì: xem bảng "Per week" ở trên.
- Trùng cổng: thêm ví dụ `LP_PG_PORT=15432` vào `labs/.env`.
- Báo "container name already in use": bạn còn container tạo tay từ trước,
  xoá bằng `docker rm -f pg-lab` (dữ liệu trong đó sẽ mất).
- Khi code của bạn đã dùng repository, luôn chạy app với profile `db`.
