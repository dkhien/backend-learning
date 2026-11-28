#!/usr/bin/env bash
# Lab kit helper (macOS / Linux). Run ./labs/lab.sh help
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# labs/.env holds port overrides; export them so the app sees them too.
# Variables already set in your shell win, as they do for docker compose.
if [ -f "$DIR/.env" ]; then
  while IFS='=' read -r key value; do
    value="${value%$'\r'}"
    if [[ "$key" =~ ^LP_[A-Z0-9_]+$ ]] && [ -z "${!key:-}" ]; then
      export "$key=$value"
    fi
  done < "$DIR/.env"
fi

compose() { docker compose -f "$DIR/compose.yml" "$@"; }
ALL=(--profile db --profile kafka --profile redis --profile obs)

die() { echo "error: $*" >&2; exit 1; }

services() {
  case "$1" in
    db)    echo postgres ;;
    kafka) echo kafka ;;
    redis) echo redis ;;
    obs)   echo "postgres lgtm" ;;
    *)     die "unknown profile '$1' (use db, kafka, redis, obs)" ;;
  esac
}

up() {
  [ $# -gt 0 ] || die "usage: lab.sh up db|kafka|redis|obs [...]"
  local flags=() p
  for p in "$@"; do services "$p" >/dev/null; flags+=(--profile "$p"); done
  if ! compose "${flags[@]}" up -d --wait; then
    echo >&2
    echo "Start failed. Run ./labs/lab.sh doctor for the likely cause." >&2
    exit 1
  fi
  for p in "$@"; do
    case "$p" in
      db)    echo "Postgres: localhost:${LP_PG_PORT:-5432} user=postgres password=lab" ;;
      kafka) echo "Kafka:    localhost:${LP_KAFKA_PORT:-9092}" ;;
      redis) echo "Redis:    localhost:${LP_REDIS_PORT:-6379}" ;;
      obs)   echo "Grafana:  http://localhost:${LP_GRAFANA_PORT:-3000} (admin/admin)" ;;
    esac
  done
}

down() {
  if [ $# -eq 0 ]; then
    compose "${ALL[@]}" down
    return
  fi
  local p
  # validate first: an empty service list would remove every container
  for p in "$@"; do services "$p" >/dev/null; done
  for p in "$@"; do
    # shellcheck disable=SC2046
    compose "${ALL[@]}" rm -s -f -v $(services "$p")
  done
}

reset() {
  [ $# -gt 0 ] || die "usage: lab.sh reset db|kafka|redis|obs|all"
  if [ "$1" = all ]; then
    compose "${ALL[@]}" down -v
    return
  fi
  local p
  for p in "$@"; do services "$p" >/dev/null; done
  down "$@"
  for p in "$@"; do
    case "$p" in
      db|obs)
        # the database volume is shared by db and obs
        compose "${ALL[@]}" rm -s -f -v postgres
        docker volume rm -f "${COMPOSE_PROJECT_NAME:-lp-labs}_pgdata" >/dev/null ;;
    esac
  done
  up "$@"
}

tty_flag() { if [ -t 0 ] && [ -t 1 ]; then :; else echo -T; fi; }

in_service() {
  local svc="$1"; shift
  # shellcheck disable=SC2046
  compose "${ALL[@]}" exec $(tty_flag) "$svc" "$@"
}

java_major() {
  local bin=java
  [ -n "${JAVA_HOME:-}" ] && bin="$JAVA_HOME/bin/java"
  "$bin" -version 2>&1 | awk -F'"' '/version/ {split($2,v,"."); \
    print (v[1]=="1") ? v[2] : v[1]; exit}'
}

port_busy() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1 && return 0
  fi
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

doctor() {
  local bad=0 v j docker_ok=0
  ok()   { echo "  OK    $*"; }
  fail() { echo "  FAIL  $1"; echo "        fix: $2"; bad=1; }
  warn() { echo "  WARN  $1"; echo "        fix: $2"; }

  if ! command -v docker >/dev/null 2>&1; then
    fail "docker not found" "install Docker Desktop (or Docker Engine)"
  elif ! docker info >/dev/null 2>&1; then
    fail "Docker is not running" \
      "start Docker Desktop (macOS: open -a Docker; Linux: sudo systemctl start docker)"
  else
    ok "Docker is running"; docker_ok=1
  fi

  v="$(docker compose version --short 2>/dev/null || true)"
  v="${v#v}"
  if [ -z "$v" ]; then
    fail "docker compose (v2) not found" \
      "update Docker Desktop, or install the docker-compose-plugin package"
  elif [ "${v%%.*}" -lt 2 ] ||
       { [ "${v%%.*}" -eq 2 ] && [ "$(echo "$v" | cut -d. -f2)" -lt 20 ]; }; then
    fail "docker compose $v is too old" "update to 2.20 or newer"
  else
    ok "docker compose $v"
  fi

  j="$(java_major 2>/dev/null || true)"
  if [ -z "$j" ]; then
    fail "Java not found" \
      "install JDK 17+ (macOS: brew install --cask temurin@21)"
  elif [ "$j" -lt 17 ]; then
    fail "Java $j is too old" \
      "install JDK 17+ and: export JAVA_HOME=\$(/usr/libexec/java_home -v 17+)"
  else
    ok "Java $j"
  fi

  local mine=""
  if [ "$docker_ok" = 1 ]; then
    mine="$(compose "${ALL[@]}" ps --format '{{.Ports}}' 2>/dev/null || true)"
  fi
  local spec name var port
  for spec in "Postgres:LP_PG_PORT:5432" "Kafka:LP_KAFKA_PORT:9092" \
      "Redis:LP_REDIS_PORT:6379" "Grafana:LP_GRAFANA_PORT:3000" \
      "OTLP-gRPC:LP_OTLP_GRPC_PORT:4317" "OTLP-HTTP:LP_OTLP_HTTP_PORT:4318" \
      "Loki:LP_LOKI_PORT:3100" "App:LP_APP_PORT:8080"; do
    IFS=: read -r name var port <<<"$spec"
    port="${!var:-$port}"
    if ! port_busy "$port"; then
      ok "port $port free ($name)"
    elif echo "$mine" | grep -qF -- ":$port->"; then
      ok "port $port used by this lab kit ($name)"
    else
      warn "port $port is already in use ($name)" \
        "find it: lsof -nP -iTCP:$port -sTCP:LISTEN (or docker ps), stop it, or add $var=$((port + 10000)) to labs/.env"
    fi
  done

  if [ "$docker_ok" = 1 ]; then
    local c project
    for c in "${LP_PG_CONTAINER:-pg-lab}" "${LP_KAFKA_CONTAINER:-kafka-lab}" \
        "${LP_REDIS_CONTAINER:-redis-lab}" "${LP_LGTM_CONTAINER:-lgtm}"; do
      docker container inspect "$c" >/dev/null 2>&1 || continue
      project="$(docker container inspect -f \
        '{{ index .Config.Labels "com.docker.compose.project" }}' "$c")"
      if [ "$project" != "${COMPOSE_PROJECT_NAME:-lp-labs}" ]; then
        warn "a container named '$c' exists outside the lab kit" \
          "if it is an old manual lab container: docker rm -f $c (its data is lost)"
      fi
    done
  fi

  [ "$bad" = 0 ] && echo "Ready (check any WARN above)." || { echo "Fix the FAIL lines above."; return 1; }
}

usage() {
  cat <<'USAGE'
Usage: ./labs/lab.sh <verb>
  doctor                      check Docker, compose, Java, ports
  up db|kafka|redis|obs ...   start and wait until healthy
  down [profile ...]          stop (database data is kept); no arg = all
  reset profile...|all        wipe data and start fresh ('all' only wipes)
  status                      show lab containers
  logs [service]              follow logs
  app [profiles]              run the starter app, e.g. app db,redis
                              JVM flags: LP_JVM_ARGS="-Xmx256m" lab.sh app
  psql [args]                 psql inside Postgres (e.g. psql -d shop)
  redis-cli [args]            redis-cli inside Redis
  kafka-topics [args]         any Kafka tool: kafka-console-producer,
                              kafka-consumer-groups ... (--bootstrap-server added)
USAGE
}

cmd="${1:-help}"
[ $# -gt 0 ] && shift
case "$cmd" in
  up)        up "$@" ;;
  down)      down "$@" ;;
  reset)     reset "$@" ;;
  status)    compose "${ALL[@]}" ps -a ;;
  logs)      compose "${ALL[@]}" logs -f --tail=100 "$@" ;;
  doctor)    doctor ;;
  psql)      in_service postgres psql -U postgres "$@" ;;
  redis-cli) in_service redis redis-cli "$@" ;;
  kafka-*)
    tool="/opt/kafka/bin/${cmd%.sh}.sh"
    case " $* " in
      *" --bootstrap-server"*) in_service kafka "$tool" "$@" ;;
      *) in_service kafka "$tool" --bootstrap-server localhost:9092 "$@" ;;
    esac ;;
  app)
    cd "$DIR/starter"
    args=(spring-boot:run)
    [ $# -gt 0 ] && args+=("-Dspring-boot.run.profiles=$1")
    [ -n "${LP_JVM_ARGS:-}" ] &&
      args+=("-Dspring-boot.run.jvmArguments=$LP_JVM_ARGS")
    exec ./mvnw "${args[@]}" ;;
  help|-h|--help) usage ;;
  *) usage; exit 1 ;;
esac
