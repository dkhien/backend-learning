export default {
  id: "infra",
  title: "Cloud & Kubernetes",
  color: "#952020",
  tagClass: "tag-infra",
  icon: "☁",
  desc: "Containerise your Spring Boot app, deploy to Kubernetes, configure health probes correctly, write Helm charts. This is how Backbase upgrades and deployments actually work.",
  weeks: [
    {
      id: "infra-w9",
      num: "Week 9",
      module: "infra",
      title: "Docker & Containerisation",
      subtitle: "Build a lean production image and avoid the JVM memory trap",
      hours: 11,
      tagClasses: ["tag-infra", "tag-time"],
      tagLabels: ["Cloud/K8s", "~11 hours"],
      ddia: null,
      objectives: [
        "Explain image layers and why order matters",
        "Write a multi-stage Dockerfile with layertools",
        "Set JVM memory flags for containers",
        "Build a Compose stack with health checks"
      ],
      story: "A one-line fix takes nine minutes to ship because every build re-uploads a 100 MB jar. Then production kills the container at a 512 MB limit. Try the cache below.",
      intuition: {
        analogy: "An image is a stack of transparent sheets. Rebuilds reuse sheets from the bottom up until one changed. Put rarely changed things at the bottom.",
        breaks: "After the first changed layer, every later one rebuilds. Deleted files stay hidden in lower layers. A fresh CI runner has an empty cache."
      },
      viz: ["docker-cache"],
      setup: {
        desc: "Package the starter app. Stop the lab kit first to free the ports.",
        steps: [
          {
            text: "Stop the lab kit and build the jar. Run this week's Docker commands from labs/starter:",
            os_tabs: [
              {
                os: "macOS / Linux",
                lang: "bash",
                code: `./labs/lab.sh down
cd labs/starter
./mvnw clean package -DskipTests`
              },
              {
                os: "Windows (PowerShell)",
                lang: "bash",
                code: `.\\labs\\lab.ps1 down
cd labs\\starter
.\\mvnw.cmd clean package -DskipTests`
              }
            ]
          }
        ]
      },
      qa: [
        {
          q: "Why does the order of Dockerfile instructions matter?",
          a: "The build reuses cached layers until the first changed instruction, then rebuilds everything after it. Put stable things first, volatile last. Cost: a longer Dockerfile tied to the build layout."
        },
        {
          q: "What does a multi-stage build give you?",
          a: "Build tools stay in one stage; the final stage copies only results onto a slim JRE. Smaller and safer. Cost: tools you expect may be missing when debugging."
        },
        {
          q: "Why not set MaxRAMPercentage to 100?",
          a: "The limit covers the whole process, not just the heap. Metaspace, thread stacks and direct buffers need room, or the kernel OOM-kills you. 75 is a starting point; measure."
        },
        {
          q: "depends_on service_healthy or app retry logic?",
          a: "The health condition only orders startup in Compose; it does not help if the database restarts later, and Kubernetes ignores it. Use it locally; rely on app retries in production."
        },
        {
          q: "Layered jar or fat jar?",
          a: "Layered: a code change pushes only the small application layer. Fat jar: simpler, but every change replaces all dependencies. Layered pays off for frequent deploys."
        }
      ],
      labs: [
        {
          num: 1,
          title: "Write a production Dockerfile",
          goal: "Start naive, measure the problems, then improve the Dockerfile step by step.",
          setup: {
            desc: "Use the jar from the week setup. Write your Dockerfile in labs/starter.",
            steps: [
              {
                text: "No lab kit? Build your Week 3 banking-app (Dockerfile expects target/myapp.jar):",
                code: "mvn clean package -DskipTests",
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Write a naive Dockerfile that copies the fat jar. Build it and note image size and build time.",
              code: `docker build -t my-app:naive .
docker image ls my-app:naive`,
              lang: "bash",
              note: "This is your baseline, typically 300-500 MB."
            },
            {
              predict: {
                ask: "You change one line of Java with a whole-jar COPY. What is rebuilt and pushed?",
                answer: "The whole jar layer, dependencies included. Docker caches per instruction, not per file inside the jar."
              },
              text: "Change one source file and rebuild. Which layers rebuilt, and how long did it take?",
              note: "Goal: code changes rebuild only a tiny application layer."
            },
            {
              text: "Run layertools to see how Spring Boot splits the fat jar:",
              code: "java -Djarmode=layertools -jar target/myapp.jar list",
              lang: "bash",
              note: "Newer versions prefer -Djarmode=tools. 'dependencies' rarely changes; 'application' changes every build."
            },
            {
              text: "With no -Xmx in a 512 MB container, what limits the heap? Which flag fixes it? Why not 100%?",
              note: "Metaspace, thread stacks and direct buffers also need memory. 100% invites OOMKill."
            },
            {
              text: "Write the multi-stage Dockerfile: temurin 21-jre-alpine base, ordered layers, JVM flags."
            }
          ],
          hints: [
            {
              label: "Multi-stage structure and JVM flags",
              body: "Builder stage: eclipse-temurin:21-jdk-alpine, run layertools extract. Runtime: 21-jre-alpine, non-root user, layers in order. ENTRYPOINT: java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseZGC org.springframework.boot.loader.launch.JarLauncher"
            }
          ],
          solution: {
            lang: "dockerfile",
            content: `# Stage 1: extract layers from the fat jar
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /application
COPY target/myapp.jar application.jar
RUN java -Djarmode=layertools -jar application.jar extract

# Stage 2: production runtime image
FROM eclipse-temurin:21-jre-alpine
WORKDIR /application

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# Copy layers: least-changed first (cache-optimal)
COPY --from=builder /application/dependencies/ ./
COPY --from=builder /application/spring-boot-loader/ ./
COPY --from=builder /application/snapshot-dependencies/ ./
COPY --from=builder /application/application/ ./

ENTRYPOINT ["java", \\
  "-XX:+UseContainerSupport", \\
  "-XX:MaxRAMPercentage=75.0", \\
  "-XX:+UseZGC", \\
  "-Djava.security.egd=file:/dev/./urandom", \\
  "org.springframework.boot.loader.launch.JarLauncher"]`
          }
        },
        {
          num: 2,
          title: "Compose stack with health checks",
          goal: "Hit the startup race on purpose, then fix it with health checks.",
          setup: {
            desc: "Build your Lab 1 image as my-banking-app:latest. With labs/starter, the app needs SPRING_PROFILES_ACTIVE=db,redis and SPRING_LIQUIBASE_ENABLED=false.",
            steps: [
              {
                text: "From labs/starter, build the image and check it exists:",
                code: `docker build -t my-banking-app:latest .
docker images | grep my-banking-app`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              predict: {
                ask: "postgres is listed before app, with no health check. Is the database ready when the app connects?",
                answer: "Not necessarily. Compose orders container start, not readiness. A first-time database init is slow enough to lose the race."
              },
              text: "Write docker-compose.yml with your app, Postgres and Redis. Start it. What race appears?",
              note: "The app connects before Postgres is ready and exits with 'Connection refused'."
            },
            {
              text: "Find the healthcheck and depends_on condition: service_healthy syntax. Write one for Postgres, one for Redis.",
              note: "Postgres: pg_isready. Redis: redis-cli ping."
            },
            {
              text: "Add the health checks and restart. Is the race gone? Time 'docker compose up' to first request."
            }
          ],
          hints: [],
          solution: {
            lang: "yaml",
            content: `version: '3.9'
services:
  app:
    image: my-banking-app:latest
    ports: ["8080:8080"]
    environment:
      SPRING_PROFILES_ACTIVE: db,redis
      SPRING_LIQUIBASE_ENABLED: "false"
      SPRING_DATASOURCE_URL: jdbc:postgresql://postgres:5432/bankdb
      SPRING_DATASOURCE_USERNAME: bank
      SPRING_DATASOURCE_PASSWORD: secret
      SPRING_DATA_REDIS_HOST: redis
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: bankdb
      POSTGRES_USER: bank
      POSTGRES_PASSWORD: secret
    volumes: [postgres-data:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U bank -d bankdb"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      retries: 5

volumes:
  postgres-data:`
          }
        }
      ],
      refs: [
        {
          type: "Docker docs",
          name: "Dockerfile Best Practices",
          url: "https://docs.docker.com/develop/develop-images/dockerfile_best-practices/",
          desc: "Layer caching, multi-stage builds, image size."
        },
        {
          type: "Spring docs",
          name: "Container Images",
          url: "https://docs.spring.io/spring-boot/docs/current/reference/html/container-images.html",
          desc: "Spring Boot layertools and Buildpacks."
        }
      ],
      checklist: [
        "Wrote a multi-stage Dockerfile before peeking",
        "Measured naive vs optimised image size",
        "Confirmed a layer cache hit on code-only change",
        "Verified heap size inside the container",
        "Reproduced and fixed the startup race"
      ]
    },
    {
      id: "infra-w9b",
      num: "Week 9b",
      module: "infra",
      title: "Kubernetes: the big picture",
      subtitle: "What each Kubernetes object is for and how labels tie them",
      hours: 8,
      tagClasses: ["tag-infra", "tag-time"],
      tagLabels: ["Cloud/K8s", "~8 hours"],
      ddia: null,
      objectives: [
        "Explain the Kubernetes control loop in plain words",
        "Show why a bare Pod stays deleted but owned Pods return",
        "Roll out, break and roll back a Deployment",
        "Expose Pods with a Service and an Ingress"
      ],
      story: "At 02:00 a VM reboots and two payment containers vanish. Nobody restarts them until a customer complains. Try the cluster simulation below.",
      intuition: {
        analogy: "A thermostat: you set 21 °C once and control loops keep closing the gap. Pods are replaceable radiators.",
        breaks: "Correction is not instant, and two controllers can fight over one field."
      },
      viz: ["k8s-cluster", "k8s-request"],
      terms: [
        {
          term: "Controller",
          def: "A loop that compares desired state with reality and closes the gap."
        },
        {
          term: "Pod",
          def: "Smallest runnable unit: containers sharing one IP. Disposable; replacements get new IPs."
        },
        {
          term: "ReplicaSet",
          def: "Keeps N Pods matching its selector running. It counts; it never updates Pods."
        },
        {
          term: "Deployment",
          def: "Owns ReplicaSets and rolls Pods from old to new. Rollback scales the old one up."
        },
        {
          term: "Labels & selectors",
          def: "Key/value tags and selector queries. ReplicaSets and Services find Pods this way."
        },
        {
          term: "Service",
          def: "A stable IP and DNS name that load-balances to Ready Pods matching its selector."
        },
        {
          term: "Ingress + controller",
          def: "HTTP routing rules, plus a separate controller that runs the real proxy."
        },
        {
          term: "ConfigMap & Secret",
          def: "Injected settings. Secrets are only base64-encoded, not encrypted."
        }
      ],
      setup: {
        desc: "Labs run on minikube with kubectl. You need no app of your own.",
        steps: [
          {
            text: "Install minikube and kubectl. Docker must be running.",
            os_tabs: [
              {
                os: "macOS",
                lang: "bash",
                code: "brew install minikube kubectl"
              },
              {
                os: "Linux",
                lang: "bash",
                code: `curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube
K8S=$(curl -Ls https://dl.k8s.io/release/stable.txt)
curl -LO "https://dl.k8s.io/release/$K8S/bin/linux/amd64/kubectl"
sudo install -m 0755 kubectl /usr/local/bin/kubectl`
              },
              {
                os: "Windows",
                lang: "bash",
                code: `winget install Kubernetes.minikube
winget install Kubernetes.kubectl`
              }
            ]
          },
          {
            text: "Start a cluster and check that the node is Ready:",
            code: `minikube start
kubectl get nodes`,
            lang: "bash"
          },
          {
            text: "Keep two terminals: watch in one, act in the other."
          }
        ]
      },
      labs: [
        {
          num: 1,
          title: "Bare Pod vs ReplicaSet",
          goal: "Delete a bare Pod and an owned Pod. See who brings Pods back.",
          explore: [
            {
              text: "Create a bare Pod (no owner) and wait until it is Running.",
              code: `kubectl run bare --image=nginx:1.27
kubectl get pods -w`,
              lang: "bash",
              note: "Press Ctrl+C once STATUS is Running."
            },
            {
              text: "Delete it, then list Pods again.",
              predict: {
                ask: "Will Kubernetes start a replacement for <code>bare</code>?",
                answer: "No. Nothing owns it, so no controller has a desired count to restore."
              },
              code: `kubectl delete pod bare
kubectl get pods`,
              lang: "bash"
            },
            {
              text: "Save this ReplicaSet as <code>rs.yaml</code>. Selector and template labels match: that is how it finds its Pods.",
              code: `apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: rs-demo
spec:
  replicas: 3
  selector:
    matchLabels:
      app: rs-demo
  template:
    metadata:
      labels:
        app: rs-demo
    spec:
      containers:
      - name: nginx
        image: nginx:1.27`,
              lang: "yaml"
            },
            {
              text: "Apply it and check who owns the Pods.",
              code: `kubectl apply -f rs.yaml
kubectl get rs,pods -l app=rs-demo
kubectl get pods -l app=rs-demo \\
  -o 'custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].name'`,
              lang: "bash",
              note: "Each Pod has an ownerReference to rs-demo."
            },
            {
              text: "In terminal 2 start the watch; in terminal 1 delete one of the three Pods.",
              predict: {
                ask: "How many Pods does the watch show seconds later? What differs?",
                answer: "Still three. The ReplicaSet created a new Pod with a new name and IP."
              },
              code: `kubectl get pods -l app=rs-demo -w
kubectl delete pod <one-rs-demo-pod>`,
              lang: "bash"
            },
            {
              text: "Change the image in rs.yaml to nginx:1.26 and apply. Check each Pod's image.",
              predict: {
                ask: "Do the running Pods switch to nginx:1.26?",
                answer: "No. A ReplicaSet only keeps the count. A Deployment adds safe updates (Lab 2)."
              },
              code: `kubectl apply -f rs.yaml
kubectl get pods -l app=rs-demo \\
  -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image'`,
              lang: "bash"
            },
            {
              text: "Clean up.",
              code: "kubectl delete rs rs-demo",
              lang: "bash",
              note: "The Pods go too: the ReplicaSet owns them."
            }
          ],
          hints: [
            {
              label: "Pod stuck in Pending or ImagePullBackOff",
              body: "Run <code>kubectl describe pod NAME</code> and read Events. ImagePullBackOff: image typo or no internet. Pending: not enough CPU or memory (try <code>minikube start --memory=4096</code>)."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Deployment: rollout, bad release, rollback",
          goal: "Roll a Deployment forward, ship a broken image, and undo it.",
          explore: [
            {
              text: "Create a Deployment with three replicas and look at what it created.",
              code: `kubectl create deployment web --image=nginx:1.26 --replicas=3
kubectl rollout status deployment/web
kubectl get deploy,rs,pods -l app=web`,
              lang: "bash",
              note: "One ReplicaSet web-HASH and three Pods. The hash identifies the Pod template version."
            },
            {
              text: "In terminal 2, watch the ReplicaSets.",
              code: "kubectl get rs -l app=web -w",
              lang: "bash"
            },
            {
              text: "In terminal 1, change the image.",
              predict: {
                ask: "How many ReplicaSets exist after the rollout, with how many Pods each?",
                answer: "Two: the new one has 3, the old has 0. The old one is the rollback target."
              },
              code: `kubectl set image deployment/web nginx=nginx:1.27
kubectl rollout status deployment/web`,
              lang: "bash"
            },
            {
              text: "Look at the revision history and the update strategy.",
              code: `kubectl rollout history deployment/web
kubectl describe deployment web | grep RollingUpdateStrategy`,
              lang: "bash",
              note: "Defaults: 25% surge, 25% unavailable. With 3 replicas: 1 extra Pod, 0 missing."
            },
            {
              text: "Ship a broken release: an image tag that does not exist.",
              predict: {
                ask: "Will users see errors during this broken rollout?",
                answer: "No. The new Pod never becomes Ready, so no old Pod is removed. Old Pods keep serving."
              },
              code: `kubectl set image deployment/web nginx=nginx:1.27-typo
kubectl rollout status deployment/web --timeout=60s
kubectl get pods -l app=web`,
              lang: "bash"
            },
            {
              text: "Roll back and confirm which ReplicaSet is active again.",
              code: `kubectl rollout undo deployment/web
kubectl rollout status deployment/web
kubectl get rs -l app=web`,
              lang: "bash",
              note: "undo restores the previous Pod template. Keep this Deployment for Lab 3."
            }
          ],
          hints: [
            {
              label: "set image says it cannot find the container",
              body: "The part before = is the container name, not the Deployment name. List it with <code>kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[*].name}'</code>."
            },
            {
              label: "Make rollout history readable",
              body: "Annotate each change so history has a reason: <code>kubectl annotate deployment/web kubernetes.io/change-cause='nginx 1.27'</code>."
            }
          ],
          solution: null
        },
        {
          num: 3,
          title: "Service and labels",
          goal: "Keep a stable address; break selector and port, find faults with endpoints.",
          explore: [
            {
              text: "Expose the Deployment and compare the Service with its Pods.",
              code: `kubectl expose deployment web --port=80 --target-port=80
kubectl get svc web
kubectl get endpoints web
kubectl get pods -l app=web -o wide`,
              lang: "bash",
              note: "The ClusterIP never changes. Endpoints list exactly the Ready Pod IPs."
            },
            {
              text: "Call the Service by name from a throwaway Pod inside the cluster.",
              code: `kubectl run client --rm -it --restart=Never \\
  --image=busybox:1.36 -- wget -qO- -T 3 http://web`,
              lang: "bash",
              note: "Cluster DNS resolves <code>web</code> to the ClusterIP. You see the nginx welcome page."
            },
            {
              text: "Delete one Pod, wait for its replacement, then compare again.",
              predict: {
                ask: "What changed: Pod IPs, Service ClusterIP, endpoints list?",
                answer: "Pod IP and endpoints changed. The ClusterIP and DNS name did not."
              },
              code: `kubectl delete pod <one-web-pod>
kubectl get pods -l app=web -o wide
kubectl get svc web
kubectl get endpoints web`,
              lang: "bash"
            },
            {
              text: "Break the selector with a one-letter typo and call the Service again.",
              predict: {
                ask: "The Pods are healthy. What does the request do now?",
                answer: "It fails: endpoints show &lt;none&gt;. Check <code>kubectl get endpoints</code> first."
              },
              code: `kubectl patch svc web -p '{"spec":{"selector":{"app":"wbe"}}}'
kubectl get endpoints web
kubectl run client --rm -it --restart=Never \\
  --image=busybox:1.36 -- wget -qO- -T 3 http://web`,
              lang: "bash"
            },
            {
              text: "Fix the selector, then break the port instead and call again.",
              predict: {
                ask: "Endpoints are back, now with port 8081. Does the request work?",
                answer: "No, connection refused. The selector matches but nothing listens on 8081."
              },
              code: `kubectl patch svc web -p '{"spec":{"selector":{"app":"web"}}}'
kubectl patch svc web \\
  -p '{"spec":{"ports":[{"port":80,"targetPort":8081}]}}'
kubectl get endpoints web`,
              lang: "bash",
              note: "Repair it with targetPort 80 before the next step."
            },
            {
              text: "Take one Pod out of the app by changing its label.",
              predict: {
                ask: "What happens to the relabelled Pod, and how many app=web Pods exist?",
                answer: "It keeps running but leaves the Service; a replacement is created. Three app=web Pods plus one orphan."
              },
              code: `kubectl label pod <one-web-pod> app=debug --overwrite
kubectl get pods -L app
kubectl get endpoints web`,
              lang: "bash"
            }
          ],
          hints: [
            {
              label: "Endpoints are empty but the labels look identical",
              body: "Compare <code>kubectl get svc web -o jsonpath='{.spec.selector}'</code> with <code>kubectl get pods --show-labels</code>. All pairs must match. If they do, check readiness in <code>kubectl describe pod</code>."
            },
            {
              label: "port vs targetPort vs containerPort",
              body: "<code>port</code> is what clients use; <code>targetPort</code> is where the Pod listens; <code>containerPort</code> is mostly informational."
            }
          ],
          solution: null
        },
        {
          num: 4,
          title: "Ingress: two paths, two Services",
          goal: "Route two paths to two Services and reproduce 404, 503 and 502.",
          setup: {
            desc: "minikube ships ingress-nginx as an addon. This installs it and waits.",
            steps: [
              {
                code: `minikube addons enable ingress
kubectl -n ingress-nginx rollout status \\
  deployment/ingress-nginx-controller --timeout=180s`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "Create two small apps that answer with their Pod name, each behind a Service on port 80.",
              code: `kubectl create deployment foo --image=registry.k8s.io/serve_hostname
kubectl create deployment bar --image=registry.k8s.io/serve_hostname
kubectl expose deployment foo --port=80 --target-port=9376
kubectl expose deployment bar --port=80 --target-port=9376
kubectl get endpoints foo bar`,
              lang: "bash",
              note: "Each response names the Service that handled it."
            },
            {
              text: "Save this Ingress as <code>ingress.yaml</code>: host demo.local, /foo goes to foo, /bar goes to bar.",
              code: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: demo
spec:
  ingressClassName: nginx
  rules:
  - host: demo.local
    http:
      paths:
      - path: /foo
        pathType: Prefix
        backend:
          service:
            name: foo
            port:
              number: 80
      - path: /bar
        pathType: Prefix
        backend:
          service:
            name: bar
            port:
              number: 80`,
              lang: "yaml"
            },
            {
              text: "Apply it and port-forward to the controller. Keep it running; use terminal 2 from here.",
              code: `kubectl apply -f ingress.yaml
kubectl get ingress demo
kubectl -n ingress-nginx port-forward \\
  svc/ingress-nginx-controller 8080:80`,
              lang: "bash",
              note: "<code>minikube tunnel</code> is the alternative."
            },
            {
              text: "Send four requests.",
              predict: {
                ask: "What does each of the four requests return?",
                answer: "/foo and /bar return Pod names. /baz and the wrong Host both get 404 from the controller."
              },
              code: `curl -H "Host: demo.local" http://localhost:8080/foo
curl -H "Host: demo.local" http://localhost:8080/bar
curl -i -H "Host: demo.local" http://localhost:8080/baz
curl -i http://localhost:8080/foo`,
              lang: "bash"
            },
            {
              text: "Break the foo Service's selector and call /foo again.",
              predict: {
                ask: "The Ingress rule is unchanged. What status comes back?",
                answer: "503. The rule matches, but the Service has no endpoints."
              },
              code: `kubectl patch svc foo -p '{"spec":{"selector":{"app":"nope"}}}'
curl -i -H "Host: demo.local" http://localhost:8080/foo`,
              lang: "bash"
            },
            {
              text: "Restore the selector, point targetPort at port 9999, and call /foo again.",
              predict: {
                ask: "Endpoints exist but point at port 9999. What status?",
                answer: "502 Bad Gateway: upstream refused. 404 no rule, 503 no endpoints, 502 refused, 504 slow."
              },
              code: `kubectl patch svc foo -p '{"spec":{"selector":{"app":"foo"}}}'
kubectl patch svc foo \\
  -p '{"spec":{"ports":[{"port":80,"targetPort":9999}]}}'
curl -i -H "Host: demo.local" http://localhost:8080/foo`,
              lang: "bash"
            },
            {
              text: "Repair the port, then look at the controller's logs.",
              code: `kubectl patch svc foo \\
  -p '{"spec":{"ports":[{"port":80,"targetPort":9376}]}}'
kubectl -n ingress-nginx get pods,svc
kubectl -n ingress-nginx logs deploy/ingress-nginx-controller --tail=5`,
              lang: "bash",
              note: "The Ingress is only configuration; this Deployment is the proxy that reads it."
            }
          ],
          hints: [
            {
              label: "Requests always return 404",
              body: "Check <code>ingressClassName: nginx</code> is set and <code>kubectl get ingressclass</code> lists it. Send <code>-H \"Host: demo.local\"</code>; without it no rule matches."
            },
            {
              label: "'failed calling webhook' on apply",
              body: "The admission webhook was not ready. Wait for the setup's rollout status to finish, then apply again."
            },
            {
              label: "serve_hostname does not start on your machine",
              body: "Use agnhost instead: <code>kubectl create deployment foo --image=registry.k8s.io/e2e-test-images/agnhost:2.39 -- /agnhost serve-hostname</code>. It also answers on 9376."
            }
          ],
          solution: null
        },
        {
          num: 5,
          title: "ConfigMap, Secret and Namespace",
          goal: "Feed config to a Deployment, see why it needs a restart, decode a Secret.",
          explore: [
            {
              text: "Create a namespace with a ConfigMap and a Secret. Then read the ConfigMap without -n.",
              code: `kubectl create namespace team-a
kubectl -n team-a create configmap app-config \\
  --from-literal=GREETING=hello
kubectl -n team-a create secret generic db-cred \\
  --from-literal=password=s3cr3t
kubectl get configmap app-config`,
              lang: "bash",
              note: "NotFound: without -n you are in the default namespace."
            },
            {
              text: "Run an app that prints GREETING every 5 seconds, with the ConfigMap injected as env vars.",
              code: `kubectl -n team-a create deployment app --image=busybox:1.36 \\
  -- sh -c 'while true; do echo "GREETING=$GREETING"; sleep 5; done'
kubectl -n team-a set env deployment/app --from=configmap/app-config
kubectl -n team-a rollout status deployment/app
kubectl -n team-a logs deploy/app --tail=3`,
              lang: "bash",
              note: "set env changed the template, so new Pods read the ConfigMap."
            },
            {
              text: "Change the ConfigMap and read the logs again.",
              predict: {
                ask: "The ConfigMap now says bonjour. What does the running Pod print?",
                answer: "Still hello. Env vars are copied at container start; only new Pods see changes."
              },
              code: `kubectl -n team-a create configmap app-config \\
  --from-literal=GREETING=bonjour --dry-run=client -o yaml \\
  | kubectl apply -f -
kubectl -n team-a logs deploy/app --tail=3`,
              lang: "bash"
            },
            {
              text: "Restart the Deployment and check again.",
              code: `kubectl -n team-a rollout restart deployment/app
kubectl -n team-a rollout status deployment/app
kubectl -n team-a logs deploy/app --tail=3`,
              lang: "bash",
              note: "rollout restart changes the template, so new Pods print bonjour."
            },
            {
              text: "Read the Secret back.",
              predict: {
                ask: "Is the password stored encrypted?",
                answer: "No. It is only base64; anyone who can read Secrets can decode it."
              },
              code: `kubectl -n team-a get secret db-cred -o yaml
kubectl -n team-a get secret db-cred \\
  -o jsonpath='{.data.password}' | base64 -d`,
              lang: "bash"
            },
            {
              text: "Clean up everything at once.",
              code: "kubectl delete namespace team-a",
              lang: "bash",
              note: "Deleting a namespace deletes everything in it."
            }
          ],
          hints: [
            {
              label: "Secret as env var or as a file?",
              body: "Both work: <code>env.valueFrom.secretKeyRef</code> or a <code>secret</code> volume. Files rotate without a restart and leak less into logs."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "K8s docs",
          name: "Deployments",
          url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/",
          desc: "Rolling updates, maxSurge, history, rollback."
        },
        {
          type: "K8s docs",
          name: "Service",
          url: "https://kubernetes.io/docs/concepts/services-networking/service/",
          desc: "Service types, ports and DNS names."
        },
        {
          type: "K8s docs",
          name: "Debug Services",
          url: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/",
          desc: "Official checklist when a Service does not answer."
        },
        {
          type: "K8s docs",
          name: "Ingress",
          url: "https://kubernetes.io/docs/concepts/services-networking/ingress/",
          desc: "Ingress rules, classes and Gateway API."
        }
      ],
      qa: [
        {
          q: "What happens between kubectl apply of a Deployment and a running container?",
          a: "The API server stores it in etcd. Controllers create a ReplicaSet, then Pods. The scheduler picks a node; the kubelet pulls the image and starts containers."
        },
        {
          q: "Why not create Pods directly?",
          a: "A bare Pod has no owner: if it is deleted or its node dies, nothing recreates it. A Deployment adds self-healing, rolling updates and rollback for a few YAML lines."
        },
        {
          q: "How do maxSurge and maxUnavailable trade off?",
          a: "maxSurge allows extra Pods: faster rollout, more temporary capacity. maxUnavailable allows missing Pods: cheaper, but less serving capacity. Old Pods go only as new ones become Ready."
        },
        {
          q: "A Service refuses connections but Pods look healthy. How do you debug?",
          a: "Check endpoints. Empty: the selector matches no Ready Pod. Non-empty: a port mismatch (targetPort vs what the process listens on) or an app bound to 127.0.0.1."
        },
        {
          q: "Ingress vs ingress controller?",
          a: "The Ingress is a routing-rule object. The controller (ingress-nginx, Traefik) is a separate program that watches Ingresses and configures a real proxy. No controller, no routing."
        },
        {
          q: "Is a Kubernetes Secret secure?",
          a: "Not by itself: values are base64 and etcd stores them unencrypted unless configured. Add RBAC, encryption at rest and often an external secret store."
        }
      ],
      checklist: [
        "Explained the control loop unaided",
        "Contrasted a bare Pod and a ReplicaSet Pod",
        "Rolled out, broke and undid a Deployment",
        "Found selector and port faults via endpoints",
        "Reproduced Ingress 404, 503 and 502",
        "Decoded a Secret and named real protections"
      ]
    },
    {
      id: "infra-w10",
      num: "Week 10",
      module: "infra",
      title: "Kubernetes Fundamentals",
      subtitle: "Pods, Deployments, Services and health probes",
      hours: 10,
      tagClasses: ["tag-infra", "tag-time"],
      tagLabels: ["Cloud/K8s", "~10 hours"],
      ddia: null,
      objectives: [
        "Explain what Kubernetes solves that Compose cannot",
        "Relate Pod, ReplicaSet and Deployment",
        "Deploy, scale and expose a Spring Boot app",
        "Configure startup, readiness and liveness probes"
      ],
      story: "The server reboots for patching and the payment API is simply gone. Later, a health check that queries the database restarts every instance at once during a short blip.",
      intuition: {
        analogy: "A restaurant manager with a staffing plan: three waiters on the floor. One goes home, another is called in.",
        breaks: "Kubernetes runs only the checks you wrote. A liveness probe that depends on the database replaces every healthy waiter."
      },
      qa: [
        {
          q: "What does Kubernetes give you that Docker Compose does not?",
          a: "Continuous reconciliation across nodes: rescheduling, rolling updates, rollbacks, stable Service addresses. Compose is simpler and enough locally. Kubernetes costs operational complexity."
        },
        {
          q: "Pod, ReplicaSet, Deployment: how do they relate?",
          a: "A Pod runs containers, a ReplicaSet keeps N Pods alive, a Deployment manages ReplicaSets for rolling updates and rollback. Edit the Deployment. Bare Pods are not recreated."
        },
        {
          q: "Readiness versus liveness probe?",
          a: "Readiness failure removes the Pod from Service endpoints; liveness failure restarts the container. Use liveness only for states a restart can fix."
        },
        {
          q: "Why should liveness not check the database?",
          a: "A restart cannot repair an external dependency, so all replicas restart together and lose warm caches. Keep liveness about the process. Database in readiness has its own trade-off."
        },
        {
          q: "Why use a startup probe instead of a large initialDelaySeconds?",
          a: "A startup probe holds back liveness and readiness until it succeeds once. A long initialDelaySeconds is a fixed guess: too short loops, too long wastes time."
        }
      ],
      diagram: {
        type: "k8s-arch",
        caption: "Kubernetes architecture — control plane + worker nodes",
        intro: "Before deploying anything, you need a mental model of the cluster itself. Kubernetes is split into a control plane (the brain — decides what should run) and worker nodes (the muscle — actually run it). Every kubectl command you issue goes to the API Server on the control plane. The rest of the system responds by reconciling real cluster state to match what you declared. This declarative model is the fundamental difference from Docker Compose."
      },
      setup: {
        desc: "All K8s labs in Weeks 9b-13 run on minikube. Install the tools once.",
        steps: [
          {
            text: "Install minikube. Docker Desktop must be running.",
            os_tabs: [
              {
                os: "macOS",
                lang: "bash",
                code: "brew install minikube"
              },
              {
                os: "Linux",
                lang: "bash",
                code: `curl -Lo minikube https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
chmod +x minikube && sudo mv minikube /usr/local/bin/`
              },
              {
                os: "Windows",
                lang: "bash",
                code: `# PowerShell (run as Administrator)
winget install minikube
# Or: choco install minikube`
              }
            ]
          },
          {
            text: "Install kubectl.",
            os_tabs: [
              {
                os: "macOS",
                lang: "bash",
                code: "brew install kubectl"
              },
              {
                os: "Linux",
                lang: "bash",
                code: "sudo apt-get install -y kubectl"
              },
              {
                os: "Windows",
                lang: "bash",
                code: "winget install Kubernetes.kubectl"
              }
            ]
          },
          {
            text: "Install Apache Bench for Week 11 load generation.",
            os_tabs: [
              {
                os: "macOS",
                lang: "bash",
                code: `# Check if already available (macOS ships it with Apache):
which ab || brew install httpd`
              },
              {
                os: "Linux",
                lang: "bash",
                code: "sudo apt-get install -y apache2-utils"
              },
              {
                os: "Windows",
                lang: "bash",
                code: `# ab is not available natively on Windows.
# Install hey (a modern alternative) instead:
winget install hey
# Then replace all 'ab -n X -c Y URL' commands with:
# hey -n X -c Y URL`
              }
            ]
          },
          {
            text: "Start minikube and verify the cluster is up:",
            code: `minikube start --memory=4096 --cpus=4
kubectl cluster-info
kubectl get nodes
# Expected: one node in Ready state`,
            lang: "bash"
          },
          {
            text: "Package the starter app and build your Week 9 image in minikube's Docker. Start at the repository root; without the lab kit, run the docker commands in your own app.",
            os_tabs: [
              {
                os: "macOS / Linux",
                lang: "bash",
                code: `cd labs/starter
./mvnw clean package -DskipTests
eval $(minikube docker-env)
docker build -t my-banking-app:v1 .
docker images | grep my-banking-app`
              },
              {
                os: "Windows (PowerShell)",
                lang: "bash",
                code: `cd labs\\starter
.\\mvnw.cmd clean package -DskipTests
& minikube -p minikube docker-env | Invoke-Expression
docker build -t my-banking-app:v1 .
docker images | Select-String my-banking-app`
              }
            ]
          }
        ]
      },
      labs: [
        {
          num: 1,
          title: "Your first Deployment and self-healing",
          goal: "Write a Deployment, see what Kubernetes creates, and watch it self-heal.",
          explore: [
            {
              text: "Read the docs first: what is a Pod? Why ReplicaSet and Deployment? What does 'declarative' mean?",
              note: "Docs: kubernetes.io/docs/concepts/workloads/pods/ and .../controllers/deployment/. About 15 minutes."
            },
            {
              text: "Write a minimal Deployment with imagePullPolicy: Never (image is local). No probes or resources yet.",
              code: `# Save as deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: banking-app
spec:
  replicas: 1
  selector:
    matchLabels:
      app: banking-app
  template:
    metadata:
      labels:
        app: banking-app
    spec:
      containers:
      - name: banking-app
        image: my-banking-app:v1
        imagePullPolicy: Never
        ports:
        - containerPort: 8080`,
              lang: "yaml"
            },
            {
              text: "Apply the Deployment and watch the Pod start.",
              code: `kubectl apply -f deployment.yaml
# Watch pods appear (Ctrl+C to stop)
kubectl get pods -w`,
              lang: "bash",
              note: "Pending, then ContainerCreating, then Running. If stuck, run kubectl describe pod."
            },
            {
              text: "Look at what was created: a Deployment, a ReplicaSet and Pods.",
              code: `kubectl get deployment banking-app
kubectl get replicaset
kubectl describe deployment banking-app
# Look at Events at the bottom — K8s created a ReplicaSet, which created Pods`,
              lang: "bash",
              note: "You only touch the Deployment; the rest is automatic."
            },
            {
              predict: {
                ask: "You delete the only Pod. What comes back, and is it the same Pod?",
                answer: "A new Pod with a new name and IP. The old one is gone, with its memory and local files."
              },
              text: "Delete the Pod manually and watch Kubernetes replace it.",
              code: `# Get the pod name
kubectl get pods
# Delete it
kubectl delete pod <pod-name>
# Watch immediately — K8s starts a replacement
kubectl get pods -w`,
              lang: "bash",
              note: "The ReplicaSet sees 0 running but 1 desired, so it creates one."
            },
            {
              text: "Scale up and observe. Then scale back down.",
              code: `kubectl scale deployment banking-app --replicas=3
kubectl get pods -w
kubectl scale deployment banking-app --replicas=1`,
              lang: "bash"
            }
          ],
          hints: [
            {
              label: "Pod stuck in CrashLoopBackOff",
              body: "Run <code>kubectl logs POD</code>. Usually the app fails to start, such as missing DB variables. Quick fix: spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration. labs/starter does not need this."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "Services: a stable network identity",
          goal: "Write a ClusterIP Service and see how selectors bind it to Pods.",
          explore: [
            {
              text: "Write a Service. Its selector must match your Pod labels (app: banking-app).",
              code: `# Save as service.yaml
apiVersion: v1
kind: Service
metadata:
  name: banking-app-svc
spec:
  selector:
    app: banking-app
  ports:
  - port: 80
    targetPort: 8080`,
              lang: "yaml"
            },
            {
              text: "Apply it and check the Endpoints list your Pods.",
              code: `kubectl apply -f service.yaml
kubectl get service banking-app-svc
# Endpoints lists the Pod IPs behind this Service
kubectl get endpoints banking-app-svc`,
              lang: "bash",
              note: "Endpoints <none> means the selector matches no Pod. Compare --show-labels."
            },
            {
              text: "Use port-forwarding to reach the Service from your laptop.",
              code: `# Forward local port 8080 to Service port 80
kubectl port-forward service/banking-app-svc 8080:80 &
# Test it
curl http://localhost:8080/actuator/health`,
              lang: "bash"
            },
            {
              text: "Compare ClusterIP, NodePort and LoadBalancer. When would you use each? Try minikube tunnel.",
              note: "ClusterIP between services; LoadBalancer or Ingress for external traffic; NodePort is rarely used directly."
            }
          ],
          hints: [],
          solution: null
        },
        {
          num: 3,
          title: "Health probes: startup, readiness, liveness",
          goal: "Configure all three probes, then reproduce the cascading-restart failure.",
          explore: [
            {
              text: "Run Postgres in the cluster as postgres-svc. Add these environment variables to your container spec and apply.",
              code: `kubectl create deployment postgres --image=postgres:16-alpine
kubectl set env deployment/postgres POSTGRES_PASSWORD=lab
kubectl expose deployment postgres --name=postgres-svc --port=5432
kubectl rollout status deployment/postgres`,
              lang: "bash",
              note: "SPRING_PROFILES_ACTIVE=db, SPRING_LIQUIBASE_ENABLED=\"false\", SPRING_DATASOURCE_URL=jdbc:postgresql://postgres-svc:5432/postgres. User and password come from the starter's db profile. Full YAML is in the solution."
            },
            {
              text: "Add a startup probe. Spring Boot can take 30-60 seconds to start.",
              code: `# Add this to your container spec in deployment.yaml:
startupProbe:
  httpGet:
    path: /actuator/health
    port: 8080
  failureThreshold: 30   # 30 × 10s = 5 minutes max startup time
  periodSeconds: 10`,
              lang: "yaml",
              note: "Liveness is disabled until the first startup success."
            },
            {
              text: "Add a readiness probe. Stop the database and watch the Pod.",
              code: `readinessProbe:
  httpGet:
    path: /actuator/health
    port: 8080
  initialDelaySeconds: 10
  periodSeconds: 5`,
              lang: "yaml",
              note: "Apply, then scale postgres to 0. The Pod goes NotReady but does not restart. Restore with --replicas=1."
            },
            {
              text: "Add a liveness probe on /actuator/health/liveness. It checks the JVM only, not the DB.",
              code: `livenessProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080
  initialDelaySeconds: 60
  periodSeconds: 10
  timeoutSeconds: 5
  failureThreshold: 3`,
              lang: "yaml",
              note: "Actuator separates liveness from readiness. Enable both in application.yml."
            },
            {
              predict: {
                ask: "Liveness includes the DB check and the DB goes down. What happens to the replicas?",
                answer: "After failureThreshold failures all restart at about the same time. Restarting cannot help; they end in CrashLoopBackOff."
              },
              text: "Reproduce the cascade: point liveness at /actuator/health (includes DB). Stop the database.",
              code: `kubectl apply -f deployment.yaml
kubectl scale deployment postgres --replicas=0
kubectl get pods -w
kubectl describe pod <pod-name>`,
              lang: "bash",
              note: "Every replica restarts, fails again and loops. Afterwards run kubectl scale deployment postgres --replicas=1 and restore the liveness path."
            }
          ],
          hints: [
            {
              label: "Full Deployment YAML with all three probes",
              body: "Startup runs first; then liveness and readiness take over. Three liveness failures restart the container. A readiness failure removes the Pod from endpoints without a restart."
            }
          ],
          solution: {
            lang: "yaml",
            content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: banking-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: banking-app
  template:
    metadata:
      labels:
        app: banking-app
    spec:
      containers:
      - name: banking-app
        image: my-banking-app:v1
        imagePullPolicy: Never
        ports:
        - containerPort: 8080
        env:
        - name: SPRING_PROFILES_ACTIVE
          value: db
        - name: SPRING_LIQUIBASE_ENABLED
          value: "false"
        - name: SPRING_DATASOURCE_URL
          value: jdbc:postgresql://postgres-svc:5432/postgres
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        startupProbe:
          httpGet:
            path: /actuator/health
            port: 8080
          failureThreshold: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /actuator/health/readiness
            port: 8080
          initialDelaySeconds: 10
          periodSeconds: 5
        livenessProbe:
          httpGet:
            path: /actuator/health/liveness
            port: 8080
          initialDelaySeconds: 60
          periodSeconds: 10
          timeoutSeconds: 5
          failureThreshold: 3`
          }
        }
      ],
      refs: [
        {
          type: "K8s docs",
          name: "Deployments",
          url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/",
          desc: "Rollouts, scaling and rollback."
        },
        {
          type: "K8s docs",
          name: "Configure Liveness, Readiness and Startup Probes",
          url: "https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/",
          desc: "All probe types with examples."
        },
        {
          type: "Spring docs",
          name: "Kubernetes Probes with Actuator",
          url: "https://docs.spring.io/spring-boot/docs/current/reference/html/actuator.html#actuator.endpoints.kubernetes-probes",
          desc: "How Spring Boot separates liveness and readiness."
        }
      ],
      checklist: [
        "Explained Pod, ReplicaSet and Deployment from memory",
        "Applied a Deployment and found its ReplicaSet",
        "Deleted a Pod and saw a replacement",
        "Verified Service endpoints list the Pod IPs",
        "Configured all three probes",
        "Reproduced the liveness cascading restart"
      ]
    },
    {
      id: "infra-w11",
      num: "Week 11",
      module: "infra",
      title: "Resources, QoS & Autoscaling",
      subtitle: "Size services correctly, diagnose OOMKill, configure HPA",
      hours: 10,
      tagClasses: ["tag-infra", "tag-time"],
      tagLabels: ["Cloud/K8s", "~10 hours"],
      ddia: null,
      objectives: [
        "Diagnose OOMKill and budget JVM memory",
        "Explain requests, limits and QoS classes",
        "Configure HPA and watch it scale under load",
        "Explain why CPU-based HPA fails I/O-bound services"
      ],
      story: "A service restarts daily and its logs end mid-sentence. Later, traffic triples; the autoscaler sees 15% CPU while every request waits for a database connection, and adds nothing.",
      intuition: {
        analogy: "Requests are the reserved seat; limits are the luggage size. Autoscaling adds carriages when your chosen gauge says crowded.",
        breaks: "Over the memory limit the process is killed; over the CPU limit it is only throttled. More carriages don't fix a single track."
      },
      qa: [
        {
          q: "Requests versus limits?",
          a: "Requests are what the scheduler reserves; limits are the runtime ceiling. Over memory: OOM-killed. Over CPU: throttled. Low requests pack densely but risk eviction; high requests waste capacity."
        },
        {
          q: "Is Guaranteed QoS always right?",
          a: "Guaranteed (requests = limits) is most predictable and evicted last, but cannot burst and reserves more. Many teams set memory request = limit and loosen CPU, making the Pod Burstable."
        },
        {
          q: "How do you recognise an OOMKill?",
          a: "kubectl describe pod shows Last State Terminated, OOMKilled, exit code 137. The app log is usually silent because of SIGKILL. A Java OutOfMemoryError is different: the JVM reports it."
        },
        {
          q: "Why can CPU-based HPA fail for a Java service?",
          a: "An I/O-bound service saturates on connections or threads while CPU stays low. JIT at startup can also mislead. Custom metrics (queue depth, consumer lag) track load better but need a metrics pipeline."
        },
        {
          q: "Why does HPA scale down slowly?",
          a: "A 300 second stabilisation window takes the highest recommendation, avoiding flapping on spiky load. You pay for extra Pods for a few minutes."
        }
      ],
      diagram: {
        type: "k8s-probes",
        caption: "K8s probe types — the foundation configured in Week 10 that directly affects resource behaviour",
        intro: "The three probe types from Week 10 interact directly with resource configuration and autoscaling. A liveness probe with a timeout shorter than a GC pause restarts healthy pods. A slow readiness probe delays when newly scaled pods start serving traffic. The diagram below is a reference — make sure you understand each probe's failure action before continuing with resource sizing and HPA."
      },
      setup: {
        desc: "Start minikube with metrics-server (needed for HPA), then build v1 and v2 images.",
        steps: [
          {
            code: `minikube start --memory=4096 --cpus=4
minikube addons enable metrics-server
# Verify metrics-server is ready (takes ~60s)
kubectl top nodes`,
            lang: "bash"
          },
          {
            text: "Build v1 and v2 with your Week 9 Dockerfile, from the repository root. No lab kit? Run the same commands in your own app.",
            code: `cd labs/starter
./mvnw clean package -DskipTests
eval $(minikube docker-env)
docker build -t my-banking-app:v1 .`,
            lang: "bash"
          },
          {
            text: "Change something trivial, package again and build v2:",
            code: `./mvnw clean package -DskipTests
docker build -t my-banking-app:v2 .
docker images | grep my-banking-app`,
            lang: "bash"
          }
        ]
      },
      labs: [
        {
          num: 1,
          title: "OOMKill, requests vs limits, QoS",
          goal: "Reproduce an OOMKill, diagnose it, and set limits correctly.",
          explore: [
            {
              predict: {
                ask: "With a 128Mi limit, what does the application log show when the container dies?",
                answer: "Usually nothing: SIGKILL stops the log. The evidence is in the Pod status (OOMKilled, 137)."
              },
              text: "Take the Week 10 Lab 3 Deployment. Set an undersized memory limit and apply it.",
              code: `# Edit the resources block in your deployment.yaml:
resources:
  requests:
    memory: "128Mi"
    cpu: "250m"
  limits:
    memory: "128Mi"   # Too small for JVM — will cause OOMKill
    cpu: "500m"

# Apply it:
kubectl apply -f deployment.yaml`,
              lang: "yaml",
              note: "Exit code 137 means the Linux kernel killed the process, not Kubernetes."
            },
            {
              text: "Find the OOMKill evidence in the Pod description.",
              code: `kubectl describe pod <pod-name>

# Look for these lines:
#   Last State: Terminated
#     Reason: OOMKilled
#     Exit Code: 137
#
# Also check events at the bottom of the output`,
              lang: "bash",
              note: "Application logs are silent; kubectl describe is the only place."
            },
            {
              text: "Calculate a correct memory limit. The heap is not the only consumer.",
              note: "75% of 512 MB leaves 128 MB for Metaspace, threads and buffers: too tight. Try 768 MB, verify with kubectl top pod."
            },
            {
              text: "Set requests = limits and observe the QoS class.",
              code: `kubectl get pod <pod-name> -o jsonpath='{.status.qosClass}'
# Should print: Guaranteed

# If requests < limits:
# QoS class = Burstable
# K8s evicts Burstable pods first under node memory pressure`,
              lang: "bash",
              note: "Production: Guaranteed. Eviction order: BestEffort, Burstable, Guaranteed."
            },
            {
              text: "A Full GC pause freezes the HTTP server. If liveness timeoutSeconds is shorter, a healthy Pod dies. What is the fix?",
              note: "Set timeoutSeconds to 2x your worst GC pause (Week 5 logs), or switch to ZGC."
            }
          ],
          hints: [
            {
              label: "Memory limit formula for Spring Boot services",
              body: "limit = desired heap / 0.75. For a 512 MB heap: 682 MB, round to 768 MB. Verify with kubectl top pod under load. Avoid limits below 384 MB for Hibernate and pooling."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "HPA: horizontal pod autoscaling",
          goal: "Scale under load, then see why CPU is often the wrong metric.",
          explore: [
            {
              text: "Create an HPA at 50% CPU. Expose the service with minikube tunnel and generate load.",
              code: `# Create HPA
kubectl autoscale deployment banking-app   --cpu-percent=50   --min=2   --max=8

# Watch HPA in real time (leave this running)
kubectl get hpa -w`,
              lang: "bash",
              note: "Run the load generator in another terminal. Watch TARGETS; above 50% HPA adds Pods.",
              os_tabs: [
                {
                  os: "macOS / Linux",
                  lang: "bash",
                  code: `# Open a tunnel to the service (separate terminal, leave running):
kubectl port-forward service/banking-app-svc 8080:80 &

# Generate load:
ab -n 10000 -c 50 http://localhost:8080/actuator/health`
                },
                {
                  os: "Windows (PowerShell)",
                  lang: "bash",
                  code: `# Open a tunnel to the service (separate terminal, leave running):
kubectl port-forward service/banking-app-svc 8080:80

# Generate load with hey (install: winget install hey):
hey -n 10000 -c 50 http://localhost:8080/actuator/health`
                }
              ]
            },
            {
              predict: {
                ask: "The load stops. Do the extra Pods vanish within seconds?",
                answer: "No. Scale-down waits a 300 second stabilisation window. Scale-up is much faster by design."
              },
              text: "Stop the load. How long until Pods scale down?",
              code: `# Stop the load test (Ctrl+C), then watch
kubectl get hpa -w`,
              lang: "bash",
              note: "The window prevents thrashing after short spikes."
            },
            {
              text: "A service blocked on DB connections uses almost no CPU. Research KEDA: scaling on hikaricp_connections_pending or kafka_consumer_lag.",
              note: "For I/O-bound services scale on queue depth, pending connections or lag. Expose the right Micrometer metrics."
            },
            {
              text: "During a scale-up, check whether the new Pod gets requests before it is Ready.",
              code: "kubectl get endpoints banking-app-svc -w",
              lang: "bash",
              note: "It joins the Service only after readiness passes. A slow probe delays help."
            }
          ],
          hints: [
            {
              label: "HPA with JVM warm-up",
              body: "New JVM Pods run slower for 30-60 seconds (JIT, caches, pools). Add a preStop sleep of 3-5 s to drain connections, and set minReplicas to keep warm Pods."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "K8s docs",
          name: "Resource Management for Pods",
          url: "https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/",
          desc: "Requests, limits and QoS classes."
        },
        {
          type: "K8s docs",
          name: "Horizontal Pod Autoscaling",
          url: "https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/",
          desc: "HPA configuration, metrics and behaviour."
        },
        {
          type: "KEDA",
          name: "KEDA — Event-driven Autoscaling",
          url: "https://keda.sh/docs/latest/concepts/",
          desc: "Scale on Kafka lag or queue depth."
        }
      ],
      checklist: [
        "Reproduced OOMKill and found exit code 137",
        "Calculated a memory limit with heap plus overhead",
        "Explained why Guaranteed QoS suits production",
        "Explained the GC pause and liveness interaction",
        "Watched HPA scale up under load",
        "Explained why CPU misleads for DB-bound services"
      ]
    },
    {
      id: "infra-w12",
      num: "Week 12",
      module: "infra",
      title: "Deployment Strategies & DB Migrations",
      subtitle: "Rolling, blue-green, canary, and which migrations each allows",
      hours: 6,
      tagClasses: ["tag-infra", "tag-time"],
      tagLabels: ["Cloud/K8s", "~6 hours"],
      ddia: null,
      objectives: [
        "Compare rolling, blue-green and canary trade-offs",
        "Explain why rolling updates limit safe migrations",
        "Rename a column safely with expand-contract",
        "Switch blue-green traffic with a Service selector"
      ],
      story: "A release renames a column. Old Pods still serve during the rolling update, and every query they run fails. The team rolls back, but the migration already ran.",
      intuition: {
        analogy: "Replacing a bridge in use: rolling swaps planks, blue-green builds a second bridge, canary lets a few cars try it first.",
        breaks: "Both bridges share one river bank, the database. Moving the signpost back restores code, not the schema."
      },
      qa: [
        {
          q: "Rolling, blue-green, canary: how do you choose?",
          a: "Rolling is the cheap default but runs two versions at once. Blue-green switches all traffic with fast rollback, for double capacity. Canary limits blast radius but needs traffic splitting and good metrics."
        },
        {
          q: "Why do rolling deployments constrain migrations?",
          a: "Old and new code share one schema at once, so every change must work for both. Additive changes qualify; renames and drops do not until nothing uses the old shape."
        },
        {
          q: "What is expand-contract?",
          a: "Add the new structure, keep the old, move code and data across, remove the old only when no running or rollback version needs it. Safe, but takes several releases."
        },
        {
          q: "Does blue-green make destructive migrations safe?",
          a: "Not with a shared database: a drop or rename breaks the side still using the old shape, including your rollback. Use expand-contract or a maintenance window."
        },
        {
          q: "Should migrations run on application startup?",
          a: "Simple, and Liquibase's lock stops concurrent runs, but long migrations delay startup and trip probes. A separate job before rollout gives more control at the cost of a pipeline step."
        }
      ],
      labs: [
        {
          num: 1,
          title: "Strategies and DB migrations",
          goal: "See how your deployment strategy limits which migrations are safe.",
          explore: [
            {
              predict: {
                ask: "During a rolling update, can one user get a V1 response, then a V2 response?",
                answer: "Yes. Ready Pods of both versions share the Service, so APIs and schema must tolerate both."
              },
              text: "Deploy V1 (Week 10 Lab 3 YAML, image my-banking-app:v1), then roll to V2 and watch the overlap.",
              code: `# Apply with v1 image
kubectl apply -f deployment.yaml  # image: my-banking-app:v1
kubectl rollout status deployment/banking-app

# Update to v2 — K8s begins rolling update
kubectl set image deployment/banking-app   banking-app=my-banking-app:v2

# Watch both v1 and v2 pods running simultaneously
kubectl get pods -w`,
              lang: "bash",
              note: "V1 and V2 share one database. A V2 startup migration must not break V1's SQL."
            },
            {
              text: "Map the expand-contract phases for renaming column txn_status to status.",
              note: "Expand: add status, V2 writes both. Contract, once V1 is gone: migrate data, drop txn_status."
            },
            {
              predict: {
                ask: "You switch the selector from blue to green. What happens to the blue Pods?",
                answer: "Nothing: they keep running, just outside the Service endpoints. That makes switching back fast."
              },
              text: "Simulate blue-green: copy deployment.yaml twice as banking-app-blue (v1) and banking-app-green (v2). Add slot: blue or green to selector.matchLabels and template labels.",
              code: `kubectl apply -f deployment-blue.yaml
kubectl apply -f deployment-green.yaml

# Point Service at blue
kubectl patch service banking-app-svc   -p '{"spec":{"selector":{"app":"banking-app","slot":"blue"}}}'

kubectl get endpoints banking-app-svc

# Switch to green — instant, atomic, no overlap
kubectl patch service banking-app-svc   -p '{"spec":{"selector":{"app":"banking-app","slot":"green"}}}'`,
              lang: "bash",
              note: "Rollback is patching the selector back. Both slots share one database, so keep migrations expand-contract. Cost: double infrastructure."
            },
            {
              text: "Rolling or blue-green? (a) add nullable column, (b) rename column, (c) VARCHAR to TEXT, (d) CREATE INDEX CONCURRENTLY, (e) drop table.",
              note: "(a) Rolling. (b) Expand-contract. (c) Often safe in Postgres. (d) Rolling. (e) Contract step only, in a later release."
            }
          ],
          hints: [
            {
              label: "Liquibase and rolling deploys",
              body: "Liquibase takes a lock in DATABASECHANGELOCK. One Pod migrates while the others wait, then skip it. So the migration is live before the rollout finishes; design for that."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "Martin Fowler",
          name: "Parallel Change (expand-contract)",
          url: "https://martinfowler.com/bliki/ParallelChange.html",
          desc: "The canonical guide to safe live schema changes."
        },
        {
          type: "Martin Fowler",
          name: "BlueGreenDeployment",
          url: "https://martinfowler.com/bliki/BlueGreenDeployment.html",
          desc: "The original blue-green article, short and precise."
        },
        {
          type: "Kubernetes docs",
          name: "Deployments",
          url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/",
          desc: "Rolling updates, strategy and rollback."
        }
      ],
      checklist: [
        "Observed the rolling overlap with kubectl get pods -w",
        "Applied expand-contract to a column rename",
        "Simulated blue-green with a Service selector switch",
        "Classified five migration types correctly",
        "Explained why a shared database limits blue-green"
      ]
    },
    {
      id: "infra-w13",
      num: "Week 13",
      module: "infra",
      optional: true,
      title: "GitOps, CI/CD & GC in Production",
      subtitle: "Understand your deploy pipeline and tune GC for containers",
      hours: 6,
      tagClasses: ["tag-infra", "tag-time"],
      tagLabels: ["Cloud/K8s", "~6 hours · Optional"],
      ddia: null,
      objectives: [
        "Trace a deploy from code push to running Pod",
        "Explain why :latest tags break GitOps",
        "Observe Argo CD sync, drift and self-heal",
        "Roll back with git revert and place secrets safely"
      ],
      story: "A 23:00 hotfix goes out via helm upgrade from a laptop. Two weeks later the pipeline silently removes it, because Git never had it. Try the pipeline below.",
      intuition: {
        analogy: "Git is the blueprint; Argo CD is an inspector who visits every few minutes. Want a change? Change the blueprint, not the wall.",
        breaks: "Secrets cannot sit in Git as plain text. And Synced only means it matches the blueprint, not that it works."
      },
      viz: ["k8s-gitops"],
      terms: [
        {
          term: "GitOps",
          def: "Desired state lives in Git; an agent applies it. Git history is audit log and rollback."
        },
        {
          term: "Application (Argo CD)",
          def: "An Argo CD resource: keep path X of repo Y applied to cluster C."
        },
        {
          term: "Sync status vs health",
          def: "Sync: does live equal Git? Health: is it working? They are independent."
        },
        {
          term: "Drift / self-heal",
          def: "Drift is a live change not in Git. With selfHeal, Argo CD reverts it."
        },
        {
          term: "App-of-apps",
          def: "A root Application whose folder holds other Applications. Bootstrap with one apply."
        },
        {
          term: "Pull vs push CD",
          def: "Push: CI holds cluster credentials. Pull: an in-cluster agent fetches Git."
        },
        {
          term: "Sealed/External Secrets",
          def: "Keep secrets out of plain Git: encrypted values, or references to Vault."
        }
      ],
      diagram: null,
      labs: [
        {
          num: 1,
          title: "GitOps mental model: Jenkins, ArgoCD, Helm",
          goal: "Learn why a PR to a values file is a production deployment.",
          optional: true,
          explore: [
            {
              text: "Trace your bank's deployment pipeline. Map each step to its owner.",
              note: "You own code and tests. Your deployment artifact is a PR to a values file."
            },
            {
              text: "Explain why :latest is dangerous in a GitOps pipeline.",
              note: "You can't trace the running version, every push deploys blindly, and rollback is meaningless. Tag with commit SHA or version."
            },
            {
              text: "ArgoCD can revert to a previous image tag. What can it not undo?",
              note: "A Liquibase migration that already ran. V1 may break on a new NOT NULL column. Fix forward; expand-contract is your rollback plan."
            },
            {
              text: "Optional: open a non-production app in your bank's ArgoCD. Find its repo, values file, sync status and history. Read only.",
              note: "Optional, depends on access. It ties the model to a real system."
            }
          ],
          hints: [
            {
              label: "ArgoCD sync policies",
              body: "Auto-sync applies Git changes immediately (dev, staging). Manual sync needs human approval in the ArgoCD UI, common for production."
            }
          ],
          solution: null
        },
        {
          num: 2,
          title: "JVM and GC in Kubernetes",
          goal: "Know which JVM flags matter and how GC choice shapes probes.",
          optional: true,
          explore: [
            {
              text: "Review the standard JVM flags for containerised Spring Boot services. Understand each one.",
              code: `# In K8s Deployment env section:
env:
  - name: JAVA_OPTS
    value: >-
      -XX:+UseContainerSupport
      -XX:MaxRAMPercentage=75.0
      -XX:+UseZGC
      -XX:+ZGenerational
      -Xlog:gc*:file=/var/log/gc.log:time,uptime
      -XX:+HeapDumpOnOutOfMemoryError
      -XX:HeapDumpPath=/var/log/heapdump.hprof
      -Dnetworkaddress.cache.ttl=30`,
              lang: "yaml",
              note: "UseContainerSupport reads cgroup limits. MaxRAMPercentage=75 sizes the heap. ZGC gives low pauses. HeapDumpOnOutOfMemoryError captures OOM dumps. networkaddress.cache.ttl=30 avoids stale DNS."
            },
            {
              text: "G1 Full GC can pause for hundreds of milliseconds; ZGC under a millisecond. How does that change liveness timeoutSeconds?",
              note: "G1: at least 2 seconds. ZGC: 1 second is enough. That simplifies probes."
            },
            {
              text: "Research VPA. How does it differ from HPA? When would you use each?",
              note: "HPA adds Pods; VPA resizes requests. Start VPA in recommendation mode."
            }
          ],
          hints: [],
          solution: null
        },
        {
          num: 3,
          title: "Bootstrap Argo CD and watch it fight drift",
          goal: "Deploy via Git, cause drift by hand, see what self-heal changes.",
          optional: true,
          setup: {
            desc: "Needs minikube, git and a GitHub or GitLab account. Create a public repo gitops-lab and clone it.",
            steps: [
              {
                text: "Install Argo CD and wait for its API server:",
                code: `kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \\
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd rollout status deployment/argocd-server`,
                lang: "bash"
              },
              {
                text: "Optional UI: print the admin password, port-forward, open https://localhost:8443 (user admin).",
                code: `kubectl -n argocd get secret argocd-initial-admin-secret \\
  -o jsonpath='{.data.password}' | base64 -d; echo
kubectl -n argocd port-forward svc/argocd-server 8443:443`,
                lang: "bash"
              }
            ]
          },
          explore: [
            {
              text: "In your clone, create <code>k8s/deployment.yaml</code> with this content. Commit and push.",
              code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: nginx:1.27`,
              lang: "yaml"
            },
            {
              text: "Save this Application as <code>app.yaml</code> outside the repo, set your repo URL, and <code>kubectl apply</code> it. It is the last apply for this app.",
              code: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/<you>/gitops-lab.git
    targetRevision: HEAD
    path: k8s
  destination:
    server: https://kubernetes.default.svc
    namespace: web
  syncPolicy:
    automated:
      prune: true
      selfHeal: false
    syncOptions:
    - CreateNamespace=true`,
              lang: "yaml"
            },
            {
              text: "Check that Argo CD deployed it.",
              code: `kubectl -n argocd get applications
kubectl -n web get deploy,pods`,
              lang: "bash",
              note: "Expect Synced and Healthy within a minute."
            },
            {
              text: "Change <code>replicas: 2</code> to <code>3</code> in Git. Commit, push, watch the Deployment.",
              predict: {
                ask: "How long until 3 replicas run, and what triggers it?",
                answer: "Up to ~3 minutes: Argo CD polls Git. A webhook makes it instant. Force a check with <code>kubectl -n argocd annotate application web argocd.argoproj.io/refresh=normal</code>."
              },
              code: "kubectl -n web get deploy web -w",
              lang: "bash"
            },
            {
              text: "Scale the Deployment by hand while selfHeal is still false.",
              predict: {
                ask: "Does Argo CD put replicas back to 3?",
                answer: "No. The app turns OutOfSync, but automated sync acts only on new commits. Drift stays until synced."
              },
              code: `kubectl -n web scale deployment web --replicas=6
kubectl -n argocd get application web
kubectl -n web get deploy web`,
              lang: "bash"
            },
            {
              text: "Turn on selfHeal and cause the same drift again.",
              code: `kubectl -n argocd patch application web --type merge \\
  -p '{"spec":{"syncPolicy":{"automated":{"selfHeal":true}}}}'
kubectl -n web scale deployment web --replicas=6
kubectl -n web get deploy web -w`,
              lang: "bash",
              note: "Replicas snap back in seconds, which also reverts emergency fixes. With an HPA, remove replicas from the manifest."
            },
            {
              text: "Roll back the GitOps way: revert the replicas commit and push.",
              code: `git revert --no-edit HEAD
git push`,
              lang: "bash",
              note: "A new commit restores replicas: 2. History keeps the change and its revert. The UI Rollback button is refused under auto-sync."
            },
            {
              text: "Stretch: move app.yaml into the repo as <code>apps/web.yaml</code>, push, then apply this root Application.",
              code: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: root
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/<you>/gitops-lab.git
    targetRevision: HEAD
    path: apps
  destination:
    server: https://kubernetes.default.svc
    namespace: argocd
  syncPolicy:
    automated:
      prune: true
      selfHeal: true`,
              lang: "yaml",
              note: "Bootstrapping is now two commands: install Argo CD, apply root.yaml."
            }
          ],
          hints: [
            {
              label: "Application stuck in Unknown or ComparisonError",
              body: "Argo CD can't read the repo. Check repoURL spelling, that the repo is public, and that path matches the folder. <code>kubectl -n argocd describe application web</code> shows the error."
            },
            {
              label: "The install command looks different",
              body: "Argo CD's Getting Started page is the source of truth for your version's install command."
            }
          ],
          solution: null
        }
      ],
      refs: [
        {
          type: "ArgoCD docs",
          name: "ArgoCD Introduction",
          url: "https://argo-cd.readthedocs.io/en/stable/",
          desc: "Read Getting Started and Core Concepts."
        },
        {
          type: "K8s docs",
          name: "Vertical Pod Autoscaler",
          url: "https://github.com/kubernetes/autoscaler/tree/master/vertical-pod-autoscaler",
          desc: "Right-sizing resources over time."
        },
        {
          type: "ArgoCD docs",
          name: "Automated Sync Policy",
          url: "https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/",
          desc: "Auto-sync, prune, selfHeal, and why rollback is blocked."
        },
        {
          type: "ArgoCD docs",
          name: "Cluster Bootstrapping",
          url: "https://argo-cd.readthedocs.io/en/stable/operator-manual/cluster-bootstrapping/",
          desc: "App-of-apps and ApplicationSets."
        }
      ],
      qa: [
        {
          q: "What does GitOps give you over a pipeline running helm upgrade?",
          a: "Git is the audit log and rollback, CI holds no cluster credentials, and drift is detected after deploy. You pay with another system and the discipline that every change goes through Git."
        },
        {
          q: "Argo CD shows Synced but Degraded. What does that mean?",
          a: "Sync is whether live equals Git; health is whether it works. Git describes a broken state, such as ImagePullBackOff. Fix with a new commit, not another sync."
        },
        {
          q: "What is drift, and should self-heal be on in production?",
          a: "Drift is a live change not in Git. Self-heal guarantees Git is truth but reverts emergency fixes unless the Git path is fast. Many teams enable it and make hotfix PRs fast."
        },
        {
          q: "How do you roll back with GitOps, and what stays?",
          a: "git revert, then Argo CD syncs. The built-in rollback needs auto-sync off and diverges from Git. Neither undoes migrations or data, so migrations must be backward compatible."
        },
        {
          q: "How do you bootstrap a new cluster with Argo CD?",
          a: "Install Argo CD, then apply one root Application pointing at a folder of Applications: app-of-apps. An ApplicationSet can generate the children. After two commands, everything comes from Git."
        },
        {
          q: "Where do secrets live if everything is in Git?",
          a: "Never as plain Secret YAML. Use Sealed Secrets (encrypted values), External Secrets Operator (references to Vault), or SOPS. Trade-off: where the key lives and who rotates it."
        },
        {
          q: "An HPA and Git both set replicas. What goes wrong?",
          a: "The HPA scales to 8, Argo CD resets to 3, and they fight. Remove replicas from the manifest, or ignoreDifferences on /spec/replicas. Each field needs one owner."
        }
      ],
      checklist: [
        "Traced a deploy from code push to Pod",
        "Explained why :latest breaks GitOps",
        "Connected GC choice to liveness timeout",
        "Deployed an app with Argo CD from your repo",
        "Caused drift with selfHeal off and on",
        "Rolled back with git revert; named two secret options"
      ]
    }
  ]
}
