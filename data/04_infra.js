// ================================================================
// MODULE 4 — CLOUD / K8S
// ================================================================
export default {
  id: "infra", title: "Cloud & Kubernetes", color: "#952020",
  tagClass: "tag-infra", icon: "☁",
  desc: "Containerise your Spring Boot app, deploy to Kubernetes, configure health probes correctly, write Helm charts. This is how Backbase upgrades and deployments actually work.",
  weeks: [

  {
    id: "infra-w9", num: "Week 9", module: "infra",
    title: "Docker & Containerisation",
    subtitle: "Write a production Dockerfile, understand layers, avoid the JVM memory trap",
    hours: 11, tagClasses: ["tag-infra","tag-time"], tagLabels: ["Cloud/K8s","~11 hours"],
    ddia: null,
    objectives: [
      "Explain how Docker image layers work and why order determines cache efficiency",
      "Write a multi-stage production Dockerfile using Spring Boot's layertools",
      "Configure correct JVM memory flags for containerised deployment",
      "Build a Docker Compose stack (app + Postgres + Redis) with proper health checks",
      "Understand the JVM + container memory limit interaction that causes OOMKill"
    ],
    story: "A one-line typo fix takes nine minutes to ship because every build re-uploads a 100 MB jar, dependencies included. On Friday the same image starts in production with a 512 MB limit and default JVM settings, and the container is killed under load with nothing in the application log. Both problems come from not knowing what is inside the image and how the JVM sees its container.",
    intuition: {
      analogy: "An image is a stack of transparent sheets. Each Dockerfile instruction draws on a new sheet, and a rebuild reuses every sheet from the bottom up until it reaches the first one that changed. So put the drawing you rarely touch (dependencies) at the bottom and the one you redraw all day (your classes) on top.",
      breaks: "Sheets can be swapped one at a time; cache layers cannot. After the first changed instruction, every later one is rebuilt even if its own files are identical. A file deleted in a later layer is only hidden, so it still takes space and a copied secret can still be extracted. And the cache lives on a builder: a fresh CI runner starts empty unless you export or import the cache."
    },
    viz: ["docker-cache"],
    setup: {
      desc: "Package the starter app. Stop the lab kit first so ports 5432, 6379 and 8080 are free for your own Compose stack. All commands start at the repository root. No lab kit? Use the manual command in Lab 1.",
      steps: [
        {
          text: "Stop the lab kit and build the jar. It produces target/myapp.jar, the name the Dockerfile uses; run the Docker commands of this week from labs/starter.",
          os_tabs: [
            { os: "macOS / Linux", lang: "bash", code:
`./labs/lab.sh down
cd labs/starter
./mvnw clean package -DskipTests` },
            { os: "Windows (PowerShell)", lang: "bash", code:
`.\\labs\\lab.ps1 down
cd labs\\starter
.\\mvnw.cmd clean package -DskipTests` }
          ]
        }
      ]
    },
    qa: [
      { q: "Why does the order of Dockerfile instructions matter?", a: "The build reuses cached layers until the first instruction whose inputs changed, then rebuilds everything after it. Putting stable things first (base image, dependencies) and volatile things last (your classes) keeps rebuilds, pushes and pulls small. The price is a longer Dockerfile that has to follow the build tool's layout." },
      { q: "What does a multi-stage build give you?", a: "One stage has the tools (JDK, build or extract step) and the final stage copies only the results onto a slim JRE image. The runtime image is smaller and has less to attack. You pay with a harder debugging story: tools you expect may be missing from the final image." },
      { q: "Why not set MaxRAMPercentage to 100?", a: "The container limit covers the whole process, and the heap is only part of it: Metaspace, thread stacks, code cache and direct buffers also need memory. With no headroom the kernel OOM-kills the container. A lower percentage wastes some memory but buys stability; 75 is a starting point to verify by measuring." },
      { q: "depends_on with service_healthy versus retry logic in the app: which do you need?", a: "The health condition only orders startup in Compose; it does nothing when the database restarts later and it does not exist in Kubernetes. Retries and reconnecting pools handle runtime failures but add code and configuration. Use the condition for a pleasant local stack and rely on app resilience in production." },
      { q: "Layered jar versus copying the fat jar?", a: "Layered: a code change rebuilds and pushes only the small application layer. Fat jar: simpler Dockerfile, but every change replaces the whole jar layer including all dependencies. For a frequently deployed service the extra build stage pays off." }
    ],
        labs: [
      {
        num: 1, title: "Write your own production Dockerfile",
        goal: "Start with a naive Dockerfile, measure its problems, then improve it step by step. The complete solution is hidden — try to reach it yourself using the exploration steps and the docs.",
        setup: {
          desc: "Use the jar built in the week setup (labs/starter/target/myapp.jar) and write your Dockerfile in labs/starter.",
          steps: [
            {
              text: "No lab kit? Build your banking-app from Week 3 instead, from its project root (the Dockerfile expects target/myapp.jar):",
              code: "mvn clean package -DskipTests",
              lang: "bash"
            }
          ]
        },
        explore: [
          {
            text: "Write your first attempt — a naive Dockerfile that just copies the fat jar and runs it. Build it and measure the image size.",
            code:
`docker build -t my-app:naive .
docker image ls my-app:naive`,
            lang: "bash",
            note: "This is your baseline. A naive Dockerfile typically produces a 300–500MB image. Note the build time — you'll compare this after improvements."
          },
          {
            predict: { ask: "With COPY of the whole fat jar, you change one line of Java. How much of the image is rebuilt and pushed again?", answer: "The whole jar layer, so roughly all the dependencies too, although only a few kilobytes changed. The base image layers stay cached. Docker's cache works per instruction, not per file inside the jar." },
            text: "Change one source file and rebuild. Which layers were rebuilt? How long did it take? This is the layer cache problem that multi-stage builds solve.",
            note: "With a naive COPY target/*.jar approach, changing any source file rebuilds the entire layer including all 100MB of Maven dependencies. The goal is to make code changes only rebuild the tiny 'application classes' layer."
          },
          {
            text: "Research Spring Boot layertools. Run this to see how Spring Boot splits your fat jar into layers:",
            code: "java -Djarmode=layertools -jar target/myapp.jar list",
            lang: "bash",
            note: "Newer Spring Boot versions prefer -Djarmode=tools and mark layertools deprecated; it still works with the starter's version. You should see: dependencies, spring-boot-loader, snapshot-dependencies, application. 'dependencies' changes only when pom.xml changes. 'application' changes on every build. This informs your COPY instruction order."
          },
          {
            text: "Research the JVM container memory problem. What happens when -Xmx is not set and your JVM runs in a 512MB container on a 32GB host? Which JVM flag makes the heap respect the container limit? Why should you not set it to 100%?",
            note: "The JVM heap is not the only memory the JVM uses. Metaspace (~100MB), thread stacks (~1MB × N threads), and Netty direct buffers also consume memory. Setting MaxRAMPercentage=100 leaves nothing for these — causing OOMKill."
          },
          {
            text: "Now write an improved multi-stage Dockerfile using what you learned in steps 2–4. Use eclipse-temurin:21-jre-alpine as the production base, copy layers in the correct order, and add the right JVM flags."
          }
        ],
        hints: [
          { label: "Multi-stage structure and JVM flags", body: "Stage 1 (builder): FROM eclipse-temurin:21-jdk-alpine AS builder — copy the fat jar and run layertools extract. Stage 2 (runtime): FROM eclipse-temurin:21-jre-alpine — add a non-root user, copy layers in order (dependencies → spring-boot-loader → snapshot-dependencies → application). ENTRYPOINT: java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseZGC org.springframework.boot.loader.launch.JarLauncher (Spring Boot 3.2+ class name). The 75% leaves 25% for Metaspace, thread stacks, and direct buffers." }
        ],
        solution: {
          lang: "dockerfile",
          content:
`# Stage 1: extract layers from the fat jar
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
        num: 2, title: "Docker Compose local stack with health checks",
        goal: "Build a complete local stack (app + Postgres + Redis) without the solution first. Deliberately hit the startup race condition, observe it, then fix it with health checks.",
        setup: {
          desc: "Build your Lab 1 Dockerfile as my-banking-app:latest. The docker-compose.yml will run that image alongside Postgres and Redis. With labs/starter the app service also needs SPRING_PROFILES_ACTIVE=db,redis and SPRING_LIQUIBASE_ENABLED=false (its Liquibase precondition halts on an empty database).",
          steps: [{
            text: "From labs/starter, build the image and check it exists:",
            code:
`docker build -t my-banking-app:latest .
docker images | grep my-banking-app`,
            lang: "bash"
          }]
        },
        explore: [
          {
            predict: { ask: "You list postgres before app in the file but add no health check. Is the database ready when the app connects?", answer: "Not necessarily. Without a condition, Compose only controls start order of containers, not readiness of the process inside. Whether you see a failure depends on timing: a first-time database initialisation is slow enough that the app can lose the race, a warm volume often hides it." },
            text: "Write a docker-compose.yml with your app (image: my-banking-app:latest), Postgres, and Redis. Start it — what race condition appears when all three start simultaneously?",
            note: "Your app will try to connect to Postgres before Postgres is ready to accept connections. Spring Boot will fail with 'Connection refused' and exit. Without restart policies or health checks, this is unrecoverable."
          },
          {
            text: "Research Docker Compose healthcheck and depends_on with condition: service_healthy. How do you write a health check for Postgres? For Redis?",
            note: "Postgres: test: ['CMD-SHELL', 'pg_isready -U youruser -d yourdb']. Redis: test: ['CMD', 'redis-cli', 'ping']. Then in your app service: depends_on: postgres: condition: service_healthy."
          },
          {
            text: "Add health checks and restart the stack. Confirm the race condition is gone. How long does it take from 'docker compose up' to the app accepting requests?"
          }
        ],
        hints: [],
        solution: {
          lang: "yaml",
          content:
`version: '3.9'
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
      { type: "Docker docs", name: "Dockerfile Best Practices", url: "https://docs.docker.com/develop/develop-images/dockerfile_best-practices/", desc: "Layer caching, multi-stage builds, minimising image size." },
      { type: "Spring docs", name: "Container Images", url: "https://docs.spring.io/spring-boot/docs/current/reference/html/container-images.html", desc: "Spring Boot's layertools and Buildpacks for efficient images." }
    ],
    checklist: [
      "Wrote a multi-stage Dockerfile from scratch — checked solution only after attempt",
      "Measured image size improvement: naive vs optimised",
      "Confirmed layer cache hit when changing only application code",
      "Configured JVM memory flags and verified heap size inside container",
      "Built Docker Compose stack — reproduced and fixed the startup race condition"
    ]
  },

  {
    id: "infra-w9b", num: "Week 9b", module: "infra",
    title: "Kubernetes: the big picture",
    subtitle: "Pods, ReplicaSets, Deployments, Services, Ingress and config: what each is for and how labels tie them together",
    hours: 8, tagClasses: ["tag-infra","tag-time"], tagLabels: ["Cloud/K8s","~8 hours"],
    ddia: null,
    objectives: [
      "Explain the control loop in plain words: you declare desired state, the API server stores it, controllers reconcile, the scheduler places Pods, the kubelet runs them",
      "Show with kubectl why a bare Pod is not recreated but a Pod owned by a ReplicaSet is",
      "Perform a Deployment rolling update and rollback, and point at the two ReplicaSets that make it work",
      "Expose Pods with a Service, break its <span class=\"term\" data-def=\"A query over labels, e.g. app=web. Services and ReplicaSets find their Pods this way.\">label selector</span> on purpose and find the fault with kubectl get endpoints",
      "Route two URL paths to two Services through an Ingress and explain why the ingress controller is a separate component",
      "Inject settings with a ConfigMap and a Secret, and explain why a Secret is not encrypted by default",
      "Say what StatefulSet, Job/CronJob, DaemonSet and PersistentVolumeClaim are for without confusing them with a Deployment"
    ],
    story: "Your team runs the payment API as three containers started by a script on two VMs. At 02:00 one VM reboots: two containers are gone and nobody restarts them until a customer complains. The next morning's fix is a hand-run loop of docker stop / docker run, and for two minutes half the traffic hits a container that is still starting. The load balancer still lists the dead container's IP. Kubernetes turns all three chores into someone else's continuous job: keep N copies alive, replace them gradually, and keep one stable address in front of whichever copies exist right now.",
    intuition: {
      analogy: "A thermostat. You do not tell it \"run the heater for ten minutes\"; you set 21 °C once. It keeps measuring the room and switches the heater on or off to close the gap. If someone opens a window, it simply reads a lower temperature next time; it never needed a \"window opened\" event. Kubernetes works the same way: you write down the target (\"3 copies of payments:1.4.1, reachable as <code>payments</code>\") and small control loops keep comparing reality with that target and closing the gap. Pods are the radiators: replaceable parts. What matters is the room.",
      breaks: "A thermostat controls one number with one heater. Kubernetes has many controllers, each owning one kind of object, cooperating only through the API server, so two of them can fight (an autoscaler and a Git repo both setting replicas). Correction is not instant: Pods must be scheduled, images pulled, readiness passed. And the loop only fixes what it can observe: if your app is Running but returning errors, nothing happens unless a probe (Week 10) tells Kubernetes."
    },
    viz: ["k8s-cluster", "k8s-request"],
    terms: [
      { term: "Desired state (manifest)", def: "A YAML description of an object: what you want, not the steps to get there. <code>kubectl apply</code> sends it to the API server.", analogy: "the thermostat setting" },
      { term: "API server & etcd", def: "The API server is the only front door: kubectl and every component read and write objects through it. It stores them in etcd, a consistent key-value store. It does not start containers itself." },
      { term: "Controller", def: "A loop that watches one kind of object and makes reality match its spec. <strong>Level-triggered</strong>: each pass looks at the current state, not at the events it may have missed, so a lost event or a restart is corrected on the next pass.", analogy: "the thermostat itself" },
      { term: "Scheduler & kubelet", def: "The scheduler picks a node for each new Pod (enough free CPU/memory for its requests, matching constraints). The kubelet, an agent on every node, starts the Pod's containers and reports their status." },
      { term: "Pod", def: "The smallest unit Kubernetes runs: one or more containers sharing one IP and volumes, always on one node. Disposable: a replacement has a new name and a new IP.", analogy: "a radiator: a replaceable part" },
      { term: "ReplicaSet", def: "Keeps a fixed number of Pods matching its label selector running. It only counts: it creates or deletes Pods and never updates existing ones." },
      { term: "Deployment", def: "Owns ReplicaSets. Changing the Pod template creates a new ReplicaSet and moves Pods from old to new gradually (rolling update, bounded by maxSurge and maxUnavailable). Old ReplicaSets are kept at 0 replicas, so rollback is just scaling one back up." },
      { term: "Labels & selectors", def: "Labels are key/value tags on objects (<code>app=payments</code>); selectors are queries over them. They are the glue: a ReplicaSet counts its Pods by selector, a Service finds its Pods by selector. A typo breaks the link silently.", analogy: "name badges and a guest list" },
      { term: "Service", def: "A stable virtual IP and DNS name (<code>payments.shop.svc.cluster.local</code>) that load-balances to the Ready Pods matching its selector. Types: ClusterIP (internal, default), NodePort (a port on every node), LoadBalancer (an external load balancer from the cloud)." },
      { term: "Endpoints", def: "The live list of Pod IP:port pairs behind a Service, kept up to date by a controller (stored as EndpointSlices). Empty endpoints = traffic has nowhere to go. Your first check when \"the Service does not work\"." },
      { term: "Ingress + controller", def: "An Ingress is a set of HTTP routing rules (host + path → Service). On its own it does nothing: an ingress controller (ingress-nginx, Traefik, a cloud controller) watches Ingress objects and configures a real proxy. The newer Gateway API is the successor built on the same idea." },
      { term: "ConfigMap & Secret", def: "ConfigMap: non-secret settings, injected as env vars or files. Secret: the same mechanism for credentials, but values are only base64-encoded; RBAC and encryption at rest must protect them. Env vars are read once, when the container starts." },
      { term: "Namespace", def: "A scope for names and the unit for access control (RBAC) and resource quotas. Two namespaces can each have a Service called <code>web</code>. Nodes and PersistentVolumes are cluster-wide, not namespaced." },
      { term: "Probes, resources, HPA", def: "Coming next, built on this week. Readiness decides whether a Pod is in the Service endpoints (no restart); liveness restarts a stuck container; startup protects slow starts (Week 10). Resource requests drive scheduling and limits cap usage; the HorizontalPodAutoscaler changes a Deployment's replicas from metrics (Week 11)." },
      { term: "StatefulSet", def: "Know the name: like a Deployment, but each Pod gets a stable name (db-0, db-1), its own persistent volume and ordered start/stop. For databases and brokers you run yourself." },
      { term: "Job / CronJob", def: "Know the name: runs Pods to completion (a batch import, a one-off migration), retrying failures up to a limit. A CronJob creates Jobs on a schedule." },
      { term: "DaemonSet", def: "Know the name: exactly one Pod on every (matching) node, for node-level agents such as log shippers, metrics collectors and network plugins." },
      { term: "PV / PVC", def: "Know the name: a PersistentVolumeClaim is a Pod's request for storage (\"10Gi, ReadWriteOnce\"); a PersistentVolume is the actual disk, usually created on demand by a StorageClass. The data outlives the Pod." }
    ],
    setup: {
      desc: "All labs this week run on minikube (the same local cluster Weeks 10–13 use) with kubectl. They use small public images, so you do not need your own app yet. If minikube is already installed, skip to the second step.",
      steps: [
        {
          text: "Install minikube and kubectl. Docker Desktop (or another container runtime) must be running.",
          os_tabs: [
            { os: "macOS", lang: "bash", code: "brew install minikube kubectl" },
            { os: "Linux", lang: "bash", code:
`curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube
K8S=$(curl -Ls https://dl.k8s.io/release/stable.txt)
curl -LO "https://dl.k8s.io/release/$K8S/bin/linux/amd64/kubectl"
sudo install -m 0755 kubectl /usr/local/bin/kubectl` },
            { os: "Windows", lang: "bash", code:
`winget install Kubernetes.minikube
winget install Kubernetes.kubectl` }
          ]
        },
        {
          text: "Start a cluster and check that the node is Ready:",
          code:
`minikube start
kubectl get nodes`,
          lang: "bash"
        },
        {
          text: "Keep two terminals open. Most labs ask you to watch (kubectl get … -w) in one terminal while you act in the other."
        }
      ]
    },
    labs: [
      {
        num: 1, title: "Bare Pod vs ReplicaSet: who brings it back?",
        goal: "Delete a Pod you created directly, then delete one owned by a ReplicaSet, and see that only an owner with a desired count brings Pods back.",
        explore: [
          {
            text: "Create a bare Pod (no owner) and wait until it is Running.",
            code:
`kubectl run bare --image=nginx:1.27
kubectl get pods -w`,
            lang: "bash",
            note: "kubectl run creates exactly one Pod object. Press Ctrl+C once STATUS is Running."
          },
          {
            text: "Delete it, then list Pods again.",
            predict: {
              ask: "Will Kubernetes start a replacement for <code>bare</code>?",
              answer: "No. Nothing owns this Pod, so no controller has a desired count that is now violated. The scheduler and kubelet only act on Pods that exist. A node failure would lose it the same way, which is why production workloads never use bare Pods."
            },
            code:
`kubectl delete pod bare
kubectl get pods`,
            lang: "bash"
          },
          {
            text: "Save this ReplicaSet as <code>rs.yaml</code>. The selector and the template labels match: that is how the ReplicaSet recognises its Pods.",
            code:
`apiVersion: apps/v1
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
            code:
`kubectl apply -f rs.yaml
kubectl get rs,pods -l app=rs-demo
kubectl get pods -l app=rs-demo \\
  -o 'custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].name'`,
            lang: "bash",
            note: "Each Pod carries an ownerReference pointing to rs-demo. Deleting the owner also deletes the Pods it owns (garbage collection)."
          },
          {
            text: "In terminal 2 start the watch (first command); in terminal 1 delete one of the three Pods (second command).",
            predict: {
              ask: "How many Pods will the watch show a few seconds after the delete, and what is different about one of them?",
              answer: "Still three. The ReplicaSet controller sees 2 where it wants 3 and creates a new Pod: a new random name suffix, an AGE of a few seconds and usually a new IP. Nobody restarted the old Pod; it is gone and a new one took its place."
            },
            code:
`kubectl get pods -l app=rs-demo -w
kubectl delete pod <one-rs-demo-pod>`,
            lang: "bash"
          },
          {
            text: "Scale up, then down, and watch the controller do the work.",
            code:
`kubectl scale rs rs-demo --replicas=5
kubectl scale rs rs-demo --replicas=2`,
            lang: "bash",
            note: "Scaling only changes spec.replicas; the controller does the rest. When scaling down it prefers to delete Pods that are not yet scheduled, running or ready."
          },
          {
            text: "Change the image in rs.yaml from nginx:1.27 to nginx:1.26 and apply it again. Then check which image each Pod runs.",
            predict: {
              ask: "Do the running Pods switch to nginx:1.26?",
              answer: "No. A ReplicaSet only keeps the count right; it never modifies existing Pods. Delete one Pod and only its replacement gets 1.26, so you now run a mix. Updating Pods safely is exactly what a Deployment adds on top (Lab 2)."
            },
            code:
`kubectl apply -f rs.yaml
kubectl get pods -l app=rs-demo \\
  -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image'`,
            lang: "bash"
          },
          {
            text: "Clean up.",
            code: "kubectl delete rs rs-demo",
            lang: "bash",
            note: "The Pods are deleted too, because the ReplicaSet owns them."
          }
        ],
        hints: [
          { label: "Pod stuck in Pending or ImagePullBackOff", body: "Run <code>kubectl describe pod &lt;name&gt;</code> and read Events at the bottom. ImagePullBackOff usually means a typo in the image name or no internet access from minikube; Pending usually means the node is out of CPU or memory (try <code>minikube start --memory=4096</code>)." },
          { label: "What if a bare Pod has the same labels as a ReplicaSet?", body: "The ReplicaSet adopts it: an ownerless Pod whose labels match the selector is counted and gets an ownerReference. If that makes the count too high, the ReplicaSet deletes a Pod. Labels are powerful glue; keep them unique per app." }
        ],
        solution: null
      },
      {
        num: 2, title: "Deployment: rolling update, a bad release, and rollback",
        goal: "Roll a Deployment from one image to another while watching its two ReplicaSets, then ship a broken image and undo it with kubectl rollout.",
        explore: [
          {
            text: "Create a Deployment with three replicas and look at what it created.",
            code:
`kubectl create deployment web --image=nginx:1.26 --replicas=3
kubectl rollout status deployment/web
kubectl get deploy,rs,pods -l app=web`,
            lang: "bash",
            note: "One Deployment, one ReplicaSet named web-&lt;hash&gt;, three Pods named web-&lt;hash&gt;-&lt;suffix&gt;. The hash is the pod-template-hash label: it identifies the version of the Pod template. kubectl create deployment names the container after the image, here nginx."
          },
          {
            text: "In terminal 2, watch the ReplicaSets.",
            code: "kubectl get rs -l app=web -w",
            lang: "bash"
          },
          {
            text: "In terminal 1, change the image.",
            predict: {
              ask: "How many ReplicaSets will exist when the rollout finishes, and how many Pods will each have?",
              answer: "Two. The new one (new hash) ends at 3, the old one at 0. The old ReplicaSet is not deleted: it is the rollback target (a Deployment keeps up to revisionHistoryLimit old ones, default 10). In the watch you saw them move in small steps: new up, old down."
            },
            code:
`kubectl set image deployment/web nginx=nginx:1.27
kubectl rollout status deployment/web`,
            lang: "bash"
          },
          {
            text: "Look at the revision history and the update strategy.",
            code:
`kubectl rollout history deployment/web
kubectl describe deployment web | grep RollingUpdateStrategy`,
            lang: "bash",
            note: "Defaults: 25% max surge and 25% max unavailable. With 3 replicas that becomes 1 extra Pod allowed and 0 Pods allowed to be missing (surge rounds up, unavailable rounds down), so capacity never drops during the rollout."
          },
          {
            text: "Ship a broken release: an image tag that does not exist.",
            predict: {
              ask: "Will users see errors while this broken rollout is in progress?",
              answer: "No. One new Pod is created and fails with ErrImagePull, then ImagePullBackOff, so it never becomes Ready. Because max unavailable rounds to 0, the Deployment removes no old Pod until a new one is Ready, so the three nginx:1.27 Pods keep serving. rollout status gives up after 60 s; after progressDeadlineSeconds (default 600 s) the Deployment reports ProgressDeadlineExceeded, but it does not roll back by itself."
            },
            code:
`kubectl set image deployment/web nginx=nginx:1.27-typo
kubectl rollout status deployment/web --timeout=60s
kubectl get pods -l app=web`,
            lang: "bash"
          },
          {
            text: "Roll back and confirm which ReplicaSet is active again.",
            code:
`kubectl rollout undo deployment/web
kubectl rollout status deployment/web
kubectl get rs -l app=web`,
            lang: "bash",
            note: "undo restores the previous Pod template. Its ReplicaSet still exists, so it stays (or is scaled back) at 3 and the broken one goes to 0. Keep this Deployment: Lab 3 uses it."
          },
          {
            text: "Try to change the Deployment's Pods through its ReplicaSet and watch what happens.",
            code:
`kubectl get rs -l app=web
kubectl scale rs <active-web-rs> --replicas=6
kubectl get rs -l app=web`,
            lang: "bash",
            note: "The count snaps back to 3 within moments: the Deployment owns the ReplicaSet and overwrites the change on its next reconcile. Always change the owner (the Deployment), never the owned object."
          }
        ],
        hints: [
          { label: "set image says it cannot find the container", body: "The part before = is the container name, not the Deployment name. List it with <code>kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[*].name}'</code>." },
          { label: "Make rollout history readable", body: "Annotate after each change so history shows a reason: <code>kubectl annotate deployment/web kubernetes.io/change-cause='nginx 1.27'</code>. The old <code>--record</code> flag is deprecated." }
        ],
        solution: null
      },
      {
        num: 3, title: "Service and labels: stable address, broken selector",
        goal: "Put a Service in front of the Lab 2 Pods, prove its address survives Pod replacement, then break the selector and the port on purpose and find each fault with kubectl get endpoints.",
        explore: [
          {
            text: "Expose the Deployment and compare the Service with its Pods.",
            code:
`kubectl expose deployment web --port=80 --target-port=80
kubectl get svc web
kubectl get endpoints web
kubectl get pods -l app=web -o wide`,
            lang: "bash",
            note: "The Service got a ClusterIP that stays the same for its whole life. Endpoints list exactly the IPs of the Ready Pods shown by -o wide. Recent kubectl versions may warn that v1 Endpoints is deprecated in favour of EndpointSlices; for reading, <code>kubectl get endpointslices -l kubernetes.io/service-name=web</code> shows the same list."
          },
          {
            text: "Call the Service by name from a throwaway Pod inside the cluster.",
            code:
`kubectl run client --rm -it --restart=Never \\
  --image=busybox:1.36 -- wget -qO- -T 3 http://web`,
            lang: "bash",
            note: "Cluster DNS resolves <code>web</code> (full name web.default.svc.cluster.local) to the ClusterIP. You should see the nginx welcome page HTML."
          },
          {
            text: "Delete one Pod, wait for its replacement, then compare again.",
            predict: {
              ask: "Which of these changed: the Pod IPs, the Service ClusterIP, the endpoints list?",
              answer: "The replacement Pod has a new IP, so the endpoints list changed on its own. The ClusterIP and the DNS name did not. Clients only ever talk to the Service, which is why Pod IPs never belong in configuration."
            },
            code:
`kubectl delete pod <one-web-pod>
kubectl get pods -l app=web -o wide
kubectl get svc web
kubectl get endpoints web`,
            lang: "bash"
          },
          {
            text: "Break the selector with a one-letter typo and call the Service again.",
            predict: {
              ask: "The Pods are untouched and healthy. What does the request do now?",
              answer: "It fails: endpoints show &lt;none&gt;, so the Service has nowhere to send traffic. Depending on the network setup you see \"Connection refused\" or a timeout. Nothing in the Pod logs looks wrong, which is why <code>kubectl get endpoints</code> is the first check when a Service \"does not work\"."
            },
            code:
`kubectl patch svc web -p '{"spec":{"selector":{"app":"wbe"}}}'
kubectl get endpoints web
kubectl run client --rm -it --restart=Never \\
  --image=busybox:1.36 -- wget -qO- -T 3 http://web`,
            lang: "bash"
          },
          {
            text: "Fix the selector, then break the port instead and call the Service again (same client command).",
            predict: {
              ask: "Endpoints are back, but now with port 8081. Will the request work?",
              answer: "No. The selector matches, so endpoints are listed, but nginx listens on 80 and nothing accepts connections on 8081: connection refused. Non-empty endpoints plus a failing request point to a port mismatch (targetPort vs the port the process listens on) or an app that listens only on 127.0.0.1."
            },
            code:
`kubectl patch svc web -p '{"spec":{"selector":{"app":"web"}}}'
kubectl patch svc web \\
  -p '{"spec":{"ports":[{"port":80,"targetPort":8081}]}}'
kubectl get endpoints web`,
            lang: "bash",
            note: "Repair it with the same patch and targetPort 80 before the next step."
          },
          {
            text: "Take one Pod out of the app by changing its label.",
            predict: {
              ask: "What happens to the relabelled Pod, and how many Pods with app=web will exist?",
              answer: "The Pod keeps running but no longer matches either selector. The Service drops it from the endpoints and the ReplicaSet stops counting it, so it creates a replacement: three app=web Pods plus one orphan with app=debug. Teams use this to pull a misbehaving Pod out of traffic and debug it live. Delete it afterwards with <code>kubectl delete pod -l app=debug</code>."
            },
            code:
`kubectl label pod <one-web-pod> app=debug --overwrite
kubectl get pods -L app
kubectl get endpoints web`,
            lang: "bash"
          },
          {
            text: "Know the three Service types. You used ClusterIP; each type builds on the previous one (a LoadBalancer Service also gets a NodePort and a ClusterIP).<table class=\"compare-table\"><thead><tr><th>Type</th><th>Reachable from</th><th>Typical use</th><th>Cost / catch</th></tr></thead><tbody><tr><td><strong>ClusterIP</strong> (default)</td><td>Inside the cluster only</td><td>Service-to-service calls</td><td>Needs port-forward or an Ingress to reach from outside</td></tr><tr><td><strong>NodePort</strong></td><td>Every node's IP, on a port in 30000–32767</td><td>Labs, or behind your own external load balancer</td><td>Exposes nodes directly; awkward port range</td></tr><tr><td><strong>LoadBalancer</strong></td><td>An external IP from the cloud provider</td><td>Exposing one service publicly, e.g. the ingress controller itself</td><td>One billed cloud load balancer per Service; on minikube needs <code>minikube tunnel</code></td></tr></tbody></table>",
            note: "For HTTP the usual answer is Lab 4: one LoadBalancer in front of an ingress controller, then host/path rules to many ClusterIP Services."
          }
        ],
        hints: [
          { label: "Endpoints are empty but the labels look identical", body: "Compare exactly: <code>kubectl get svc web -o jsonpath='{.spec.selector}'</code> and <code>kubectl get pods --show-labels</code>. Every selector pair must match (it is an AND). If they do, the Pods are probably not Ready: look for readiness probe failures in <code>kubectl describe pod</code>." },
          { label: "port vs targetPort vs containerPort", body: "<code>port</code> is what clients of the Service use; <code>targetPort</code> is where the Service sends traffic on the Pod; <code>containerPort</code> in the Pod spec is mostly informational. targetPort must equal the port your process really listens on." }
        ],
        solution: null
      },
      {
        num: 4, title: "Ingress: two paths, two Services",
        goal: "Install an ingress controller on minikube, route /foo and /bar on one host to two different Services, and reproduce 404, 503 and 502 from the controller.",
        setup: {
          desc: "minikube ships the ingress-nginx controller as an addon. This installs it into the ingress-nginx namespace and waits until it is ready.",
          steps: [
            {
              code:
`minikube addons enable ingress
kubectl -n ingress-nginx rollout status \\
  deployment/ingress-nginx-controller --timeout=180s`,
              lang: "bash"
            }
          ]
        },
        explore: [
          {
            text: "Create two small apps that answer with their own Pod name, each behind a Service on port 80.",
            code:
`kubectl create deployment foo --image=registry.k8s.io/serve_hostname
kubectl create deployment bar --image=registry.k8s.io/serve_hostname
kubectl expose deployment foo --port=80 --target-port=9376
kubectl expose deployment bar --port=80 --target-port=9376
kubectl get endpoints foo bar`,
            lang: "bash",
            note: "serve_hostname answers every HTTP request on port 9376 with the Pod's hostname, so each response tells you which Service handled it."
          },
          {
            text: "Save this Ingress as <code>ingress.yaml</code>. It says: for host demo.local, paths starting with /foo go to Service foo and paths starting with /bar go to Service bar.",
            code:
`apiVersion: networking.k8s.io/v1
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
            text: "Apply it and port-forward to the controller. Leave the port-forward running and use your second terminal from here on.",
            code:
`kubectl apply -f ingress.yaml
kubectl get ingress demo
kubectl -n ingress-nginx port-forward \\
  svc/ingress-nginx-controller 8080:80`,
            lang: "bash",
            note: "Port-forwarding to the controller works the same on every OS and minikube driver; <code>minikube tunnel</code> is the alternative."
          },
          {
            text: "Send four requests.",
            predict: {
              ask: "What will each of the four requests return?",
              answer: "/foo returns a foo-… Pod name and /bar a bar-… Pod name. /baz matches no path, and the last request carries the wrong Host (localhost), so both get 404 Not Found from the ingress controller itself: the apps never see them. Routing is decided by Host header plus path, which is why curl sends -H Host."
            },
            code:
`curl -H "Host: demo.local" http://localhost:8080/foo
curl -H "Host: demo.local" http://localhost:8080/bar
curl -i -H "Host: demo.local" http://localhost:8080/baz
curl -i http://localhost:8080/foo`,
            lang: "bash"
          },
          {
            text: "Break the foo Service's selector and call /foo again.",
            predict: {
              ask: "The Ingress rule is unchanged. What status code comes back now?",
              answer: "503 Service Temporarily Unavailable. The rule matches and the Service exists, but it has no endpoints, so the controller has nothing to proxy to."
            },
            code:
`kubectl patch svc foo -p '{"spec":{"selector":{"app":"nope"}}}'
curl -i -H "Host: demo.local" http://localhost:8080/foo`,
            lang: "bash"
          },
          {
            text: "Restore the selector, point targetPort at a port nobody listens on, and call /foo again.",
            predict: {
              ask: "Endpoints exist again but point at port 9999. What does the controller return?",
              answer: "502 Bad Gateway: the controller connects to PodIP:9999 and the connection is refused. Rule of thumb at the ingress: 404 = no rule matched, 503 = rule matched but no endpoints, 502 = endpoints exist but the upstream connection failed, 504 = the upstream was too slow."
            },
            code:
`kubectl patch svc foo -p '{"spec":{"selector":{"app":"foo"}}}'
kubectl patch svc foo \\
  -p '{"spec":{"ports":[{"port":80,"targetPort":9999}]}}'
curl -i -H "Host: demo.local" http://localhost:8080/foo`,
            lang: "bash"
          },
          {
            text: "Repair the port, then look at what the controller actually is.",
            code:
`kubectl patch svc foo \\
  -p '{"spec":{"ports":[{"port":80,"targetPort":9376}]}}'
kubectl -n ingress-nginx get pods,svc
kubectl -n ingress-nginx logs deploy/ingress-nginx-controller --tail=5`,
            lang: "bash",
            note: "The Ingress object is only configuration; this Deployment is the proxy that reads it, and its logs show the failed upstream connections from the previous step. The community ingress-nginx project has since been retired and no longer gets fixes; it is fine for a local lab. New production clusters usually pick a maintained controller or the Gateway API, and the ideas here (rules → Services, a separate controller) carry over unchanged."
          }
        ],
        hints: [
          { label: "Requests always return 404", body: "Check that <code>ingressClassName: nginx</code> is set and that the class exists (<code>kubectl get ingressclass</code>). A controller only handles Ingresses of its own class. Also check the Host header: without <code>-H \"Host: demo.local\"</code> no rule matches." },
          { label: "'failed calling webhook' when applying the Ingress", body: "The controller's admission webhook was not ready yet. Wait until the rollout status command from the setup finishes, then apply again." },
          { label: "serve_hostname does not start on your machine", body: "Use the multi-purpose test image instead: <code>kubectl create deployment foo --image=registry.k8s.io/e2e-test-images/agnhost:2.39 -- /agnhost serve-hostname</code>. It also answers on port 9376." }
        ],
        solution: null
      },
      {
        num: 5, title: "ConfigMap, Secret and Namespace",
        goal: "Create a namespace, feed a ConfigMap into a Deployment as env vars, see that changes need a restart, and decode a Secret to prove it is not encrypted.",
        explore: [
          {
            text: "Create a namespace with a ConfigMap and a Secret in it, then try to read the ConfigMap without -n.",
            code:
`kubectl create namespace team-a
kubectl -n team-a create configmap app-config \\
  --from-literal=GREETING=hello
kubectl -n team-a create secret generic db-cred \\
  --from-literal=password=s3cr3t
kubectl get configmap app-config`,
            lang: "bash",
            note: "The last command fails with NotFound: without -n you are in the default namespace. Names are unique per namespace, so team-b could have its own app-config."
          },
          {
            text: "Run a tiny app that prints GREETING every 5 seconds, and inject the ConfigMap as env vars.",
            code:
`kubectl -n team-a create deployment app --image=busybox:1.36 \\
  -- sh -c 'while true; do echo "GREETING=$GREETING"; sleep 5; done'
kubectl -n team-a set env deployment/app --from=configmap/app-config
kubectl -n team-a rollout status deployment/app
kubectl -n team-a logs deploy/app --tail=3`,
            lang: "bash",
            note: "set env changed the Pod template, so the Deployment rolled out new Pods, and those read the ConfigMap when they started."
          },
          {
            text: "Change the ConfigMap and read the logs again.",
            predict: {
              ask: "The ConfigMap now says bonjour. What will the running Pod print?",
              answer: "Still hello. Env vars are copied into the container when it starts and nothing updates them later. Files mounted from a ConfigMap volume are refreshed after a delay (not when mounted with subPath), but the app must re-read them. To pick up env changes you replace the Pods."
            },
            code:
`kubectl -n team-a create configmap app-config \\
  --from-literal=GREETING=bonjour --dry-run=client -o yaml \\
  | kubectl apply -f -
kubectl -n team-a logs deploy/app --tail=3`,
            lang: "bash"
          },
          {
            text: "Restart the Deployment and check again.",
            code:
`kubectl -n team-a rollout restart deployment/app
kubectl -n team-a rollout status deployment/app
kubectl -n team-a logs deploy/app --tail=3`,
            lang: "bash",
            note: "rollout restart writes a timestamp annotation into the Pod template. That counts as a template change, so you get a normal rolling update with new Pods that print bonjour."
          },
          {
            text: "Read the Secret back.",
            predict: {
              ask: "Is the password stored encrypted?",
              answer: "No. The YAML shows czNjcjN0, which is just base64 for s3cr3t; anyone allowed to read Secrets in this namespace can decode it. By default Secrets are also stored unencrypted in etcd unless the cluster admin enables encryption at rest. Real protection is RBAC on who may read Secrets, encryption at rest, and often an external secret store (Week 13)."
            },
            code:
`kubectl -n team-a get secret db-cred -o yaml
kubectl -n team-a get secret db-cred \\
  -o jsonpath='{.data.password}' | base64 -d`,
            lang: "bash"
          },
          {
            text: "Clean up everything at once.",
            code: "kubectl delete namespace team-a",
            lang: "bash",
            note: "Deleting a namespace deletes everything inside it. Handy in a lab, dangerous in production, which is why RBAC usually stops developers from doing it."
          }
        ],
        hints: [
          { label: "Secret as env var or as a file?", body: "Both work: <code>env.valueFrom.secretKeyRef</code> or a <code>secret</code> volume. Files can be rotated without a restart (if the app re-reads them) and leak less easily into logs that dump the environment or into child processes." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "K8s docs", name: "Controllers", url: "https://kubernetes.io/docs/concepts/architecture/controller/", desc: "The control loop explained with the same thermostat example used this week." },
      { type: "K8s docs", name: "ReplicaSet", url: "https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/", desc: "How a ReplicaSet owns and adopts Pods, and why you normally use a Deployment instead." },
      { type: "K8s docs", name: "Deployments", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/", desc: "Rolling updates, maxSurge/maxUnavailable, rollout history and rollback." },
      { type: "K8s docs", name: "Labels and Selectors", url: "https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/", desc: "Label syntax and equality- vs set-based selectors." },
      { type: "K8s docs", name: "Service", url: "https://kubernetes.io/docs/concepts/services-networking/service/", desc: "Service types, ports, EndpointSlices and DNS names." },
      { type: "K8s docs", name: "Debug Services", url: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/", desc: "The official step-by-step checklist when a Service does not answer." },
      { type: "K8s docs", name: "Ingress", url: "https://kubernetes.io/docs/concepts/services-networking/ingress/", desc: "Ingress rules, pathType, ingress classes, and the pointer to Gateway API." },
      { type: "K8s docs", name: "Ingress on minikube", url: "https://kubernetes.io/docs/tasks/access-application-cluster/ingress-minikube/", desc: "Official walkthrough of the minikube ingress addon used in Lab 4." },
      { type: "K8s docs", name: "Secrets", url: "https://kubernetes.io/docs/concepts/configuration/secret/", desc: "Secret types, how they are consumed, and the safety caveats (encryption at rest, RBAC)." }
    ],
    qa: [
      { q: "What happens, step by step, between kubectl apply of a Deployment and a running container?", a: "kubectl sends the object to the API server, which validates it and stores it in etcd. The Deployment controller sees it and creates a ReplicaSet; the ReplicaSet controller creates Pod objects. The scheduler assigns each Pod to a node with enough capacity for its requests, and the kubelet on that node pulls the image, starts the containers and reports status back. No component calls another directly: all of them watch and update objects through the API server, which is what lets any single component restart without breaking the system." },
      { q: "What does level-triggered reconciliation mean, and what is the trade-off?", a: "Controllers act on the current state (the level), not on individual change events (the edge). Each pass compares desired with actual and fixes the difference, so a missed event, a controller restart or a manual change is corrected on the next pass. You pay with eventual rather than instant convergence, and two controllers that disagree about the same field will keep overwriting each other instead of failing loudly." },
      { q: "Why should you not create Pods directly?", a: "A bare Pod has no owner: if it is deleted, evicted or its node dies, nothing recreates it, and you cannot update it in a controlled way because most of a Pod's spec is immutable. A Deployment adds a desired count, self-healing, rolling updates and rollback for a few extra lines of YAML. The exceptions are throwaway debug Pods (kubectl run --rm -it) and Pods managed by other controllers such as Jobs or StatefulSets." },
      { q: "How does a rolling update work, and how do maxSurge and maxUnavailable trade off?", a: "Changing the Pod template makes the Deployment create a new ReplicaSet and move replicas from old to new in steps, removing old Pods only as new ones become Ready. maxSurge is how many extra Pods may exist above the desired count: it costs temporary capacity and speeds up the rollout. maxUnavailable is how many may be missing: it saves resources but reduces serving capacity. Either way both versions serve traffic during the overlap, so they must be compatible, including with the database schema (Week 12)." },
      { q: "How does kubectl rollout undo work, and what does it not undo?", a: "It restores the previous Pod template. The old ReplicaSet was kept at 0 replicas, so it is scaled back up while the current one is scaled down, which makes rollback fast. It does not undo anything outside the Pod template: database migrations the new version ran, ConfigMap or Secret edits, or messages already published. That is why backward-compatible migrations are part of your rollback plan." },
      { q: "A Service returns connection refused but the Pods look healthy. How do you debug it?", a: "Start with kubectl get endpoints (or EndpointSlices) for the Service. Empty means the selector matches no Ready Pod: compare the selector with kubectl get pods --show-labels and check readiness in kubectl describe pod. Non-empty endpoints mean selection works and the problem is the port: Service targetPort versus the port the process really listens on, or an app bound to 127.0.0.1. Calling the Service from a throwaway Pod in the same namespace separates cluster networking from your laptop's port-forward." },
      { q: "ClusterIP, NodePort, LoadBalancer or Ingress: when do you use which?", a: "ClusterIP for anything only other services call; it is the default and costs nothing extra. NodePort exposes a fixed port on every node and is mostly a building block or a lab tool. LoadBalancer gives one Service its own cloud load balancer and external IP: simple, but you pay per Service. Ingress puts a single load balancer in front of an ingress controller and routes many HTTP hosts and paths to many ClusterIP Services with TLS in one place; the price is one more component to run and upgrade." },
      { q: "What is the difference between an Ingress and an ingress controller?", a: "The Ingress is a Kubernetes object holding routing rules: host and path to a Service and port, plus TLS settings. The ingress controller is a separate program running in Pods (ingress-nginx, Traefik, a cloud provider's controller) that watches Ingress objects and configures a real proxy. Without a controller an Ingress does nothing; with several controllers, ingressClassName decides which one handles it." },
      { q: "Is a Kubernetes Secret secure?", a: "Not by itself. Values are only base64-encoded, and etcd stores them unencrypted unless encryption at rest is configured; anyone with read access to Secrets in the namespace can see them. What a Secret gives you is a separate object type, so RBAC can restrict it more tightly than ConfigMaps, and the values stay out of images and Pod specs. Production setups add encryption at rest and often an external store such as Vault or a cloud secret manager." },
      { q: "Why does editing a ConfigMap not change the running app?", a: "Env vars from a ConfigMap are copied when the container starts and never refreshed. Files from a ConfigMap volume are updated by the kubelet after a delay (not with subPath), but that only helps if the app re-reads them. The usual pattern is to roll the Deployment after a config change, with kubectl rollout restart or a checksum annotation in the template, so config changes go through the same safe rolling update as code." },
      { q: "Deployment, StatefulSet, DaemonSet or Job: how do you choose?", a: "Deployment for stateless, interchangeable replicas such as a Spring Boot API. StatefulSet when each replica needs a stable identity and its own persistent volume, such as a database or a Kafka broker, at the cost of slower, ordered rollouts. DaemonSet when you need exactly one Pod per node, such as a log or metrics agent. Job or CronJob for work that runs to completion, such as a batch import or a nightly cleanup." }
    ],
    checklist: [
      "Explained the control loop (API server, etcd, controllers, scheduler, kubelet) out loud without notes",
      "Deleted a bare Pod and a ReplicaSet-owned Pod and explained the difference",
      "Showed that editing a ReplicaSet template does not change running Pods",
      "Did a rolling update, broke it with a bad image and fixed it with kubectl rollout undo",
      "Broke a Service selector and its targetPort and found each with kubectl get endpoints",
      "Routed /foo and /bar through an Ingress and reproduced 404, 503 and 502",
      "Decoded a Secret with base64 and can explain what actually protects it"
    ]
  },

  {
    id: "infra-w10", num: "Week 10", module: "infra",
    title: "Kubernetes Fundamentals",
    subtitle: "Pods, Deployments, Services, kubectl, and health probes — the foundation before any K8s tuning",
    hours: 10, tagClasses: ["tag-infra","tag-time"], tagLabels: ["Cloud/K8s","~10 hours"],
    ddia: null,
    objectives: [
      "Explain what Kubernetes solves that Docker Compose cannot",
      "Describe the purpose of each control plane component: API Server, etcd, Scheduler, Controller Manager",
      "Identify the core K8s workload objects: Pod, ReplicaSet, Deployment — and how they relate",
      "Use kubectl to deploy, inspect, scale, update, and delete workloads",
      "Write a Deployment YAML with labels, environment variables, and resource requests",
      "Expose a Deployment with a ClusterIP Service and access it via port-forwarding",
      "Configure all three probe types (startup, readiness, liveness) correctly for a Spring Boot app",
      "Reproduce the cascading-restart failure caused by a misconfigured liveness probe"
    ],
    story: "Your Compose stack runs fine on one server until that server reboots for patching and the payment API is simply gone. The next release stops the old container before the new one is ready, so customers see errors for a minute. Then a team adds a health check that queries the database, and one short database blip restarts every instance at once.",
    intuition: {
      analogy: "A restaurant manager with a staffing plan. The plan says three waiters on the floor; if one goes home, the manager calls in another. A waiter who is busy restocking is skipped for new tables (readiness), while one who has fainted is replaced (liveness).",
      breaks: "A manager uses judgement; Kubernetes only runs the checks you wrote. A liveness probe that depends on the database will replace every healthy waiter because the kitchen is closed. A replacement Pod is a new object with a new name and IP, and nothing it held in memory or local disk comes with it."
    },
    qa: [
      { q: "What does Kubernetes give you that Docker Compose does not?", a: "Continuous reconciliation across several nodes: rescheduling after a node failure, rolling updates, rollbacks and stable Service addresses. Compose is far simpler and enough for local development or one small host. The price of Kubernetes is operational complexity and a lot more configuration." },
      { q: "Pod, ReplicaSet, Deployment: how do they relate?", a: "A Pod runs the containers, a ReplicaSet keeps a number of matching Pods alive, and a Deployment manages ReplicaSets to do rolling updates and rollback. You normally edit only the Deployment. Bare Pods are fine for a throwaway debug session but are not recreated when deleted or when their node fails." },
      { q: "Readiness versus liveness probe?", a: "Readiness failure removes the Pod from Service endpoints without restarting it; liveness failure restarts the container. Use readiness for temporary inability to serve and liveness only for states a restart can fix. An aggressive liveness probe can turn slowness into an outage." },
      { q: "Why should liveness not check the database?", a: "A restart cannot repair an external dependency, so all replicas restart together, lose warm caches and reconnect at once when the database returns. Keep liveness about the process itself. Putting the database in readiness is a trade-off too: if it is down, every Pod leaves the Service and callers get no response from the app at all instead of a controlled error." },
      { q: "Why use a startup probe instead of a large initialDelaySeconds?", a: "The startup probe holds back liveness and readiness until it succeeds once, so a slow start is tolerated while later failures are still detected quickly. A long initial delay is a fixed guess: too short causes restart loops, too long wastes time on every start." }
    ],
    diagram: { type: "k8s-arch", caption: "Kubernetes architecture — control plane + worker nodes", intro: "Before deploying anything, you need a mental model of the cluster itself. Kubernetes is split into a control plane (the brain — decides what should run) and worker nodes (the muscle — actually run it). Every kubectl command you issue goes to the API Server on the control plane. The rest of the system responds by reconciling real cluster state to match what you declared. This declarative model is the fundamental difference from Docker Compose." },
    setup: {
      desc: "All K8s labs in Weeks 9b–13 run on minikube — a single-node Kubernetes cluster on your laptop. Install the tools below once, then you are set for all these weeks.",
      steps: [
        {
          text: "Install minikube. Requires Docker Desktop to be running as the container driver.",
          os_tabs: [
            { os: "macOS", lang: "bash", code: "brew install minikube" },
            { os: "Linux", lang: "bash", code:
`curl -Lo minikube https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
chmod +x minikube && sudo mv minikube /usr/local/bin/` },
            { os: "Windows", lang: "bash", code:
`# PowerShell (run as Administrator)
winget install minikube
# Or: choco install minikube` }
          ]
        },
        {
          text: "Install kubectl (the K8s CLI).",
          os_tabs: [
            { os: "macOS", lang: "bash", code: "brew install kubectl" },
            { os: "Linux", lang: "bash", code: "sudo apt-get install -y kubectl" },
            { os: "Windows", lang: "bash", code: "winget install Kubernetes.kubectl" }
          ]
        },
        {
          text: "Install Apache Bench — used in Week 11 for HPA load generation.",
          os_tabs: [
            { os: "macOS", lang: "bash", code:
`# Check if already available (macOS ships it with Apache):
which ab || brew install httpd` },
            { os: "Linux", lang: "bash", code: "sudo apt-get install -y apache2-utils" },
            { os: "Windows", lang: "bash", code:
`# ab is not available natively on Windows.
# Install hey (a modern alternative) instead:
winget install hey
# Then replace all 'ab -n X -c Y URL' commands with:
# hey -n X -c Y URL` }
          ]
        },
        {
          text: "Start minikube and verify the cluster is up:",
          code:
`minikube start --memory=4096 --cpus=4
kubectl cluster-info
kubectl get nodes
# Expected: one node in Ready state`,
          lang: "bash"
        },
        {
          text: "Package the starter app, point Docker to minikube's daemon and build your image with your Week 9 Dockerfile. Start at the repository root. No lab kit? Run the docker commands in your own banking-app project.",
          os_tabs: [
            { os: "macOS / Linux", lang: "bash", code:
`cd labs/starter
./mvnw clean package -DskipTests
eval $(minikube docker-env)
docker build -t my-banking-app:v1 .
docker images | grep my-banking-app` },
            { os: "Windows (PowerShell)", lang: "bash", code:
`cd labs\\starter
.\\mvnw.cmd clean package -DskipTests
& minikube -p minikube docker-env | Invoke-Expression
docker build -t my-banking-app:v1 .
docker images | Select-String my-banking-app` }
          ]
        }
      ]
    },
    labs: [
      {
        num: 1, title: "Your first Deployment — Pods, ReplicaSets, and self-healing",
        goal: "Write a minimal Deployment YAML from scratch and apply it. Observe what K8s creates behind the scenes, then experience the self-healing behaviour that makes K8s different from Docker.",
        explore: [
          {
            text: "Before writing YAML, answer these three questions by reading the K8s docs. This is important — the answers shape everything you do this week. (1) What is a Pod? Why does K8s use Pods instead of just containers? (2) What is a ReplicaSet? Why does K8s have both Deployments and ReplicaSets? (3) What does 'declarative' mean in K8s — how is 'kubectl apply' different from 'docker run'?",
            note: "K8s docs: https://kubernetes.io/docs/concepts/workloads/pods/ and https://kubernetes.io/docs/concepts/workloads/controllers/deployment/ — 15 minutes of reading before starting the lab."
          },
          {
            text: "Write a minimal Deployment YAML. Use imagePullPolicy: Never (because the image is local to minikube). Start with these required fields only — do not add probes or resources yet.",
            code:
`# Save as deployment.yaml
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
            text: "Apply the Deployment and watch pods start.",
            code:
`kubectl apply -f deployment.yaml
# Watch pods appear (Ctrl+C to stop)
kubectl get pods -w`,
            lang: "bash",
            note: "The pod goes through: Pending (scheduled to a node) → ContainerCreating (image being pulled, container starting) → Running. If it stays in Pending, check kubectl describe pod <pod-name> for the reason."
          },
          {
            text: "Look at what K8s created behind the scenes. One Deployment creates a ReplicaSet which creates Pods.",
            code:
`kubectl get deployment banking-app
kubectl get replicaset
kubectl describe deployment banking-app
# Look at Events at the bottom — K8s created a ReplicaSet, which created Pods`,
            lang: "bash",
            note: "The Deployment manages the ReplicaSet. The ReplicaSet manages Pods. You only interact with the Deployment — the rest is automatic."
          },
          {
            predict: { ask: "You delete the only pod of the Deployment. What comes back, and is it the same pod?", answer: "A new pod with a different name and IP, created by the ReplicaSet because the actual count dropped below the desired one. The old pod is not restarted. Anything it kept in memory or on its own filesystem is gone." },
            text: "Experience self-healing: delete the pod manually and watch K8s restart it.",
            code:
`# Get the pod name
kubectl get pods
# Delete it
kubectl delete pod <pod-name>
# Watch immediately — K8s starts a replacement
kubectl get pods -w`,
            lang: "bash",
            note: "This is the core value of K8s: you declared 'I want 1 replica running' and K8s continuously enforces that. When a pod is deleted, the ReplicaSet controller notices the actual count (0) doesn't match desired count (1) and creates a new pod."
          },
          {
            text: "Scale up and observe. Then scale back down.",
            code:
`kubectl scale deployment banking-app --replicas=3
kubectl get pods -w
kubectl scale deployment banking-app --replicas=1`,
            lang: "bash"
          }
        ],
        hints: [
          { label: "Pod stuck in CrashLoopBackOff", body: "kubectl logs <pod-name> — check the last 20 lines. Most common cause: the container starts but the app fails (missing environment variables for DB connection, wrong classpath). For a Spring Boot app that can't reach a DB, it may crash on startup. Quick fix for this lab: add spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration to skip DB autoconfiguration. With labs/starter you do not need this: its default profile runs without a database." }
        ],
        solution: null
      },
      {
        num: 2, title: "Services — give your app a stable network identity",
        goal: "A Pod's IP changes every restart. A Service gives a stable IP and DNS name within the cluster. Write a ClusterIP Service, access it via port-forwarding, and understand how label selectors bind Services to Pods.",
        explore: [
          {
            text: "Write a Service YAML. The selector must match the labels on your Pods (app: banking-app from your Deployment).",
            code:
`# Save as service.yaml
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
            text: "Apply the Service and verify it found your Pods by checking the Endpoints.",
            code:
`kubectl apply -f service.yaml
kubectl get service banking-app-svc
# Endpoints lists the Pod IPs behind this Service
kubectl get endpoints banking-app-svc`,
            lang: "bash",
            note: "If Endpoints shows <none>, the Service selector doesn't match any Pod labels. Compare 'kubectl get pods --show-labels' with your service.yaml selector."
          },
          {
            text: "Use port-forwarding to access the Service from your laptop.",
            code:
`# Forward local port 8080 to Service port 80
kubectl port-forward service/banking-app-svc 8080:80 &
# Test it
curl http://localhost:8080/actuator/health`,
            lang: "bash"
          },
          {
            text: "Understand the three Service types. For each, answer: when would you use it in a banking platform? (a) ClusterIP — internal only (default). (b) NodePort — exposes a port on every node's IP. (c) LoadBalancer — provisions a cloud load balancer (AWS ELB, GCP LB). In minikube, run: minikube tunnel to simulate a LoadBalancer.",
            note: "In production Backbase: ClusterIP is used between microservices (internal). LoadBalancer or Ingress is used for external traffic. NodePort is rarely used directly — it's the underlying mechanism for LoadBalancer."
          }
        ],
        hints: [],
        solution: null
      },
      {
        num: 3, title: "Health probes — startup, readiness, liveness",
        goal: "This lab is the prerequisite for Week 10A. Configure all three probe types correctly, then deliberately misconfigure liveness to check the database. Watch the cascading-restart failure that brings down your entire app when the DB is unreachable.",
        explore: [
          {
            text: "Give the pods a database to lose: run Postgres inside the cluster as postgres-svc, then add these environment variables to your container spec and apply.",
            code:
`kubectl create deployment postgres --image=postgres:16-alpine
kubectl set env deployment/postgres POSTGRES_PASSWORD=lab
kubectl expose deployment postgres --name=postgres-svc --port=5432
kubectl rollout status deployment/postgres`,
            lang: "bash",
            note: "Environment variables for the app container: SPRING_PROFILES_ACTIVE=db, SPRING_LIQUIBASE_ENABLED=\"false\" (the starter's Liquibase precondition halts on an empty database) and SPRING_DATASOURCE_URL=jdbc:postgresql://postgres-svc:5432/postgres. User and password come from the starter's db profile; with your own app, set them too. The full YAML is in the solution below."
          },
          {
            text: "Add a startup probe to your Deployment. Spring Boot can take 30–60 seconds to start (loading context, running Liquibase, establishing pool). A startup probe gives it time without triggering liveness failures during startup.",
            code:
`# Add this to your container spec in deployment.yaml:
startupProbe:
  httpGet:
    path: /actuator/health
    port: 8080
  failureThreshold: 30   # 30 × 10s = 5 minutes max startup time
  periodSeconds: 10`,
            lang: "yaml",
            note: "The startup probe disables the liveness probe until the first success. This prevents K8s from killing the container because it's 'not alive' during a slow first startup."
          },
          {
            text: "Add a readiness probe. Readiness controls whether the pod receives traffic — NOT whether it restarts. A failing readiness probe removes the pod from Service endpoints (no traffic), but K8s does not restart it.",
            code:
`readinessProbe:
  httpGet:
    path: /actuator/health
    port: 8080
  initialDelaySeconds: 10
  periodSeconds: 5`,
            lang: "yaml",
            note: "Apply the updated deployment.yaml, then stop the database: kubectl scale deployment postgres --replicas=0. Watch the pod status. It should go NotReady but NOT restart — the app is still running, it's just not healthy enough to receive traffic. Restore it with --replicas=1 before the next step."
          },
          {
            text: "Add a liveness probe. Liveness should only verify that the JVM process itself is responsive — NOT that DB is reachable. Spring Boot Actuator provides a dedicated /actuator/health/liveness endpoint for this purpose.",
            code:
`livenessProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080
  initialDelaySeconds: 60
  periodSeconds: 10
  timeoutSeconds: 5
  failureThreshold: 3`,
            lang: "yaml",
            note: "Spring Boot Actuator separates liveness (/actuator/health/liveness) from readiness (/actuator/health/readiness) for exactly this reason. Add to application.yml: management.health.livenessstate.enabled: true and management.health.readinessstate.enabled: true"
          },
          {
            predict: { ask: "Liveness now includes the database check and the database goes down. What happens to your replicas, and does restarting help?", answer: "After failureThreshold consecutive failures each container is restarted, and since all share the database they do it at roughly the same time. Restarting cannot help because the fault is outside the pod; repeated restarts end in CrashLoopBackOff with growing delays." },
            text: "Reproduce the cascading restart failure. Change the liveness probe path to /actuator/health (which includes DB health). Stop the database. Watch what happens.",
            code:
`kubectl apply -f deployment.yaml
kubectl scale deployment postgres --replicas=0
kubectl get pods -w
kubectl describe pod <pod-name>`,
            lang: "bash",
            note: "DB goes down → liveness probe calls /actuator/health → DB health check fails → probe returns 503 → K8s restarts the pod → new pod starts, connects to DB... wait, DB is still down → liveness fails again → restart again. All replicas enter this cycle. Even when the DB recovers, newly started pods may take time to reconnect, extending the outage. This is a real production incident pattern. Afterwards run kubectl scale deployment postgres --replicas=1 and restore the liveness path."
          }
        ],
        hints: [
          { label: "Full Deployment YAML with all three probes", body: "startupProbe + readinessProbe + livenessProbe together. The startup probe fires first: once it passes, liveness and readiness take over. If startup times out (failureThreshold × periodSeconds), K8s restarts the container. After startup passes, liveness runs every periodSeconds — three consecutive failures restart the container. Readiness also runs every periodSeconds — failure removes from Service endpoints but does not restart." }
        ],
        solution: {
          lang: "yaml",
          content:
`apiVersion: apps/v1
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
      { type: "K8s docs", name: "Deployments", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/", desc: "Official guide with rollout strategies, scaling, and rollback. Read Updating a Deployment and Rolling Back a Deployment." },
      { type: "K8s docs", name: "Configure Liveness, Readiness and Startup Probes", url: "https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/", desc: "All probe types with examples. The HTTP probe section is most relevant for Spring Boot services." },
      { type: "Spring docs", name: "Kubernetes Probes with Actuator", url: "https://docs.spring.io/spring-boot/docs/current/reference/html/actuator.html#actuator.endpoints.kubernetes-probes", desc: "How Spring Boot separates liveness and readiness state internally. Required reading before configuring probes." },
      { type: "minikube docs", name: "Getting Started", url: "https://minikube.sigs.k8s.io/docs/start/", desc: "Installation and common minikube commands." }
    ],
    checklist: [
      "Explained the difference between Pod, ReplicaSet, and Deployment from memory",
      "Applied a Deployment YAML and found the ReplicaSet it created",
      "Deleted a pod and confirmed K8s immediately created a replacement",
      "Created a Service with the correct selector and verified Endpoints listed the Pod IPs",
      "Configured all three probe types in a Deployment YAML correctly",
      "Reproduced the liveness+DB cascading restart failure and explained why it happens"
    ]
  },

  {
    id: "infra-w11", num: "Week 11", module: "infra",
    title: "K8s Resources, QoS & Autoscaling",
    subtitle: "Size services correctly, diagnose OOMKill, and configure HPA — with the probe foundation from Week 10",
    hours: 10, tagClasses: ["tag-infra","tag-time"], tagLabels: ["Cloud/K8s","~10 hours"],
    ddia: null,
    objectives: [
      "Diagnose OOMKill from incorrect memory limits and calculate the correct JVM memory budget",
      "Understand requests vs limits and why Guaranteed QoS matters in production banking",
      "Configure HPA and observe pod autoscaling under load",
      "Understand why CPU-based HPA is wrong for I/O-bound services"
    ],
    story: "A service restarts a few times a day and its logs end mid-sentence: no exception, no shutdown message. Someone raises the heap, which makes it worse. Weeks later a campaign triples traffic; the autoscaler watches CPU, sees 15 percent while every request waits for a database connection, and adds nothing.",
    intuition: {
      analogy: "Requests are the seat you reserve on a train; limits are the luggage size the conductor enforces. The scheduler seats you by reservation, not by what you actually carry. Autoscaling is adding carriages when a gauge you chose says the train is crowded.",
      breaks: "A conductor argues first; the kernel does not: exceed the memory limit and the process is killed. Exceeding the CPU limit only throttles you, so the two limits fail very differently. And more carriages do not help if the bottleneck is the single track, such as a database with a fixed number of connections."
    },
    qa: [
      { q: "Requests versus limits?", a: "Requests are what the scheduler reserves on a node; limits are the ceiling enforced at runtime. Over the memory limit the container is OOM-killed, over the CPU limit it is throttled. Low requests pack nodes densely but risk contention and eviction; high requests are safe but pay for idle capacity." },
      { q: "Is Guaranteed QoS always right?", a: "Guaranteed (requests equal limits for CPU and memory on every container) gives the most predictable behaviour and makes the Pod among the last to be evicted. The cost is no bursting and more reserved capacity. Many teams set memory request equal to limit and handle CPU more loosely, which makes the Pod Burstable." },
      { q: "How do you recognise an OOMKill?", a: "kubectl describe pod shows Last State Terminated with reason OOMKilled and exit code 137. The application log usually says nothing because the process gets SIGKILL. A Java OutOfMemoryError is different: the JVM itself reports that the heap or another area is full." },
      { q: "Why can CPU-based HPA fail for a Java service?", a: "An I/O-bound service saturates on connections or threads while CPU stays low, so no scaling happens. At startup, JIT compilation can spike CPU and mislead in the other direction. Custom metrics such as queue depth or consumer lag follow load better but need a metrics pipeline to maintain." },
      { q: "Why does HPA scale down slowly?", a: "By default it uses a 300 second stabilisation window for scale-down, taking the highest recommendation in that window. This avoids flapping when load is spiky. You pay for extra Pods for a few minutes." }
    ],
    diagram: { type: "k8s-probes", caption: "K8s probe types — the foundation configured in Week 10 that directly affects resource behaviour", intro: "The three probe types from Week 10 interact directly with resource configuration and autoscaling. A liveness probe with a timeout shorter than a GC pause restarts healthy pods. A slow readiness probe delays when newly scaled pods start serving traffic. The diagram below is a reference — make sure you understand each probe's failure action before continuing with resource sizing and HPA." },
    setup: {
      desc: "Start minikube with the metrics-server addon (required for HPA), then build two versions of your app image to test rolling upgrades.",
      steps: [
        {
          code:
`minikube start --memory=4096 --cpus=4
minikube addons enable metrics-server
# Verify metrics-server is ready (takes ~60s)
kubectl top nodes`,
          lang: "bash"
        },
        {
          text: "Build v1 and v2 images with your Week 9 Dockerfile. Start at the repository root. No lab kit? Run the same docker commands in your own banking-app project.",
          code:
`cd labs/starter
./mvnw clean package -DskipTests
eval $(minikube docker-env)
docker build -t my-banking-app:v1 .`,
          lang: "bash"
        },
        {
          text: "Make a trivial change (for example a log message), package again and build v2:",
          code:
`./mvnw clean package -DskipTests
docker build -t my-banking-app:v2 .
docker images | grep my-banking-app`,
          lang: "bash"
        }
      ]
    },
    labs: [
      {
        num: 1, title: "Resource sizing — OOMKill, requests vs limits, QoS classes",
        goal: "Memory misconfiguration is one of the most common platform team problems. Pods restart mysteriously. Logs show nothing. The cause is OOMKill — the kernel silently kills the process when it exceeds its memory limit. Learn to reproduce it, diagnose it, and set limits correctly.",
        explore: [
          {
            predict: { ask: "With a 128Mi limit, what will the application log show when the container dies?", answer: "Usually nothing about the cause: the kernel sends SIGKILL, so the log just stops. The evidence is in the Pod status (OOMKilled, exit code 137)." },
            text: "Use the Deployment YAML from Week 10 Lab 3. Edit the resources section to set an intentionally undersized memory limit. Apply it and watch what happens.",
            code:
`# Edit the resources block in your deployment.yaml:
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
            note: "The pod will start, then get killed shortly after with exit code 137. That code means OOMKill — the Linux kernel killed the process, not K8s itself."
          },
          {
            text: "Find the OOMKill evidence in the pod description.",
            code:
`kubectl describe pod <pod-name>

# Look for these lines:
#   Last State: Terminated
#     Reason: OOMKilled
#     Exit Code: 137
#
# Also check events at the bottom of the output`,
            lang: "bash",
            note: "OOMKill is silent in application logs — the process never gets a chance to log anything. kubectl describe is the only place to find it."
          },
          {
            text: "Calculate the correct memory limit for your app. The JVM heap is not the only consumer of memory.",
            note: "With MaxRAMPercentage=75 and a 512 MB limit, the heap alone is 384 MB — leaving only 128 MB for Metaspace, threads, and buffers. That is too tight for most Spring Boot services. A safer starting point: 768 MB limit. Verify actual usage with: kubectl top pod"
          },
          {
            text: "Understand QoS classes. Set requests = limits and observe the QoS class assigned.",
            code:
`kubectl get pod <pod-name> -o jsonpath='{.status.qosClass}'
# Should print: Guaranteed

# If requests < limits:
# QoS class = Burstable
# K8s evicts Burstable pods first under node memory pressure`,
            lang: "bash",
            note: "For production: always Guaranteed (requests = limits). K8s evicts BestEffort first, then Burstable, then Guaranteed."
          },
          {
            text: "Connect GC config to memory limits. With a 512 MB limit and MaxRAMPercentage=75, a Full GC pause freezes all JVM threads including the HTTP server. If your liveness probe timeoutSeconds is less than the Full GC duration, K8s kills a healthy pod. What is the fix?",
            note: "Two options: (1) Set liveness probe timeoutSeconds to at least 2× your worst-case GC pause duration — check your GC logs from Week 5. (2) Switch to ZGC which has sub-millisecond pauses and never freezes the HTTP server long enough to fail a probe."
          }
        ],
        hints: [
          { label: "Memory limit formula for Spring Boot services", body: "Start with: limit = (desired heap / 0.75). For 512 MB heap: limit = 682 MB, round to 768 MB. Then verify with kubectl top pod under load — if actual usage approaches the limit, increase it. Never set limits below 384 MB for a Spring Boot service with Hibernate and connection pooling." }
        ],
        solution: null
      },
      {
        num: 2, title: "HPA — horizontal pod autoscaling",
        goal: "The platform team configures HPA for services that need to scale under load. Understand how it works, what metric to use, and the JVM-specific traps that make naive CPU-based HPA dangerous.",
        explore: [
          {
            text: "Create an HPA targeting CPU utilisation at 50%. Expose the service externally via minikube tunnel, then generate load.",
            code:
`# Create HPA
kubectl autoscale deployment banking-app \
  --cpu-percent=50 \
  --min=2 \
  --max=8

# Watch HPA in real time (leave this running)
kubectl get hpa -w`,
            lang: "bash",
            note: "In a separate terminal, run the load generator below. Watch TARGETS column — when current% exceeds 50%, HPA adds pods.",
            os_tabs: [
              { os: "macOS / Linux", lang: "bash", code:
`# Open a tunnel to the service (separate terminal, leave running):
kubectl port-forward service/banking-app-svc 8080:80 &

# Generate load:
ab -n 10000 -c 50 http://localhost:8080/actuator/health` },
              { os: "Windows (PowerShell)", lang: "bash", code:
`# Open a tunnel to the service (separate terminal, leave running):
kubectl port-forward service/banking-app-svc 8080:80

# Generate load with hey (install: winget install hey):
hey -n 10000 -c 50 http://localhost:8080/actuator/health` }
            ]
          },
          {
            predict: { ask: "The load stops completely. Do the extra pods disappear within a few seconds?", answer: "No. Scale-down waits for the stabilisation window, 300 seconds by default, on top of the metrics delay. Scale-up reacts much faster by design." },
            text: "Observe scale-down behaviour. After stopping the load, how long does it take for pods to scale back down? Why the delay?",
            code:
`# Stop the load test (Ctrl+C), then watch
kubectl get hpa -w`,
            lang: "bash",
            note: "Default scale-down stabilisation window is 300 seconds (5 minutes). This prevents thrashing — if the load was a short spike, you do not want to scale down and then immediately scale back up."
          },
          {
            text: "Understand why CPU is often the wrong metric for database-heavy services. A service blocked waiting on DB connections or Kafka uses almost zero CPU but is completely saturated. Research KEDA (Kubernetes Event-driven Autoscaling) — it can scale on custom metrics like hikaricp_connections_pending or kafka_consumer_lag.",
            note: "For a banking payment service that is I/O bound: better HPA targets are HTTP request queue depth, DB connection pool pending count, or Kafka consumer lag. Your job as a backend engineer: expose the right Micrometer metrics so the platform team can configure scaling rules."
          },
          {
            text: "Connect HPA to readiness probes. A new pod scaled by HPA is not ready to serve traffic until its readiness probe passes. Confirm this: during a scale-up event, check whether the new pod receives requests before it is Ready.",
            code:
`kubectl get endpoints banking-app-svc -w`,
            lang: "bash",
            note: "The endpoint only appears in the Service once the readiness probe passes. A slow readiness probe delays when scaled pods can help — which can cause HPA to scale even more pods while waiting."
          }
        ],
        hints: [
          { label: "HPA with JVM warm-up", body: "JVM services have a warm-up period: JIT compilation runs, caches fill, connection pools establish. For the first 30–60 seconds a new pod handles less load than a warmed pod. Mitigation: configure a preStopHook sleep (3–5s) to let connections drain on scale-down, and tune minReplicas to keep warmed pods available." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "K8s docs", name: "Resource Management for Pods", url: "https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/", desc: "Official guide on requests, limits, and QoS classes. Read the QoS section carefully." },
      { type: "K8s docs", name: "Horizontal Pod Autoscaling", url: "https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/", desc: "HPA configuration, metrics, and scaling behaviour." },
      { type: "KEDA", name: "KEDA — Event-driven Autoscaling", url: "https://keda.sh/docs/latest/concepts/", desc: "Scale on custom metrics like Kafka lag or HTTP queue depth. The right tool for I/O-bound banking services." }
    ],
    checklist: [
      "Reproduced OOMKill and found exit code 137 in kubectl describe pod",
      "Calculated correct memory limit using heap + Metaspace + threads + buffers formula",
      "Understood why Guaranteed QoS (requests = limits) is correct for production services",
      "Explained the GC pause + liveness probe interaction and how to fix it",
      "Configured HPA and watched pods scale up under load",
      "Explained why CPU is wrong for DB-bound services and what KEDA solves"
    ]
  },

  {
    id: "infra-w12", num: "Week 12", module: "infra",
    title: "Deployment Strategies & DB Migrations",
    subtitle: "Rolling, blue-green, canary — and which database migration types each strategy supports safely",
    hours: 6, tagClasses: ["tag-infra","tag-time"], tagLabels: ["Cloud/K8s","~6 hours"],
    ddia: null,
    objectives: [
      "Explain rolling, blue-green, and canary deployment strategies and their tradeoffs",
      "Understand why rolling deployments constrain which DB migrations are safe to run",
      "Apply the expand-contract pattern to safely rename a column in a live system",
      "Classify migration types (add column, rename, drop) as rolling-safe or blue-green-required",
      "Simulate blue-green deployment using slot labels and a Service selector switch"
    ],
    story: "A release renames a column. During the rolling update the old pods are still serving and every one of their queries fails until the last of them is replaced. The team rolls back, but the migration has already run, so now all pods fail.",
    intuition: {
      analogy: "Replacing a bridge that traffic is using. Rolling swaps it plank by plank, blue-green builds a second bridge and moves the signpost, canary lets a few cars try the new one first. The database is the river bank both bridges stand on.",
      breaks: "Two bridges can be independent; blue and green usually share one database, so a schema change reaches both at once. Moving the signpost back restores the code, not the data or schema that the new version already changed."
    },
    qa: [
      { q: "Rolling, blue-green, canary: how do you choose?", a: "Rolling is the cheap default but runs two versions side by side during the update. Blue-green switches all traffic at once with a fast switch back, at the price of double capacity. Canary limits the blast radius to a small share of traffic but needs traffic splitting and good metrics to judge it." },
      { q: "Why do rolling deployments constrain migrations?", a: "Old and new code use the same schema at the same time, so every change must work with both. Additive changes usually qualify; renames and drops do not until nothing uses the old shape." },
      { q: "What is expand-contract?", a: "First add the new structure while keeping the old, then move code and data across, and remove the old only when no running or rollback version needs it. You gain safety and a rollback path, and pay with several releases and temporary duplication." },
      { q: "Does blue-green make destructive migrations safe?", a: "Not with a shared database: dropping or renaming breaks whichever side still uses the old shape, including your rollback target. You still need expand-contract, or a maintenance window. Separate databases avoid the sharing but create a data synchronisation problem." },
      { q: "Should migrations run on application startup?", a: "It is simple and Liquibase's lock stops concurrent runs, but a long migration delays startup, can trip probes and ties schema changes to pod restarts. A separate job before the rollout gives more control at the cost of another pipeline step." }
    ],
    labs: [
      {
        num: 1, title: "Deployment strategies and DB migrations",
        goal: "Three deployment strategies exist. Your choice of strategy constrains what DB migrations you can run safely. Understanding this is critical for the platform team — a wrong choice causes production incidents.",
        explore: [
          {
            predict: { ask: "During the rolling update, can one user get a V1 response and then a V2 response?", answer: "Yes. Ready pods of both versions are behind the same Service until the rollout finishes, so consecutive requests can land on different versions. APIs and schema must tolerate that." },
            text: "Deploy V1 first (use the Deployment YAML from Week 10 Lab 3 with image: my-banking-app:v1), then trigger a rolling update to V2 and watch the overlap window.",
            code:
`# Apply with v1 image
kubectl apply -f deployment.yaml  # image: my-banking-app:v1
kubectl rollout status deployment/banking-app

# Update to v2 — K8s begins rolling update
kubectl set image deployment/banking-app \
  banking-app=my-banking-app:v2

# Watch both v1 and v2 pods running simultaneously
kubectl get pods -w`,
            lang: "bash",
            note: "During the overlap window, some requests go to V1 and some to V2. They share the same database. Any migration that V2 runs on startup must not break V1's SQL queries."
          },
          {
            text: "Research the expand-contract pattern (also called parallel change). This is the only safe way to rename a column or change a type in a system using rolling deployments. Map out the three phases for renaming a column from 'txn_status' to 'status'.",
            note: "The three phases ensure that at no point does running code reference a column that does not exist — even during a rolling deploy with V1 and V2 simultaneously live. Phase 1 (expand): add new column 'status', V2 writes to both. Phase 2 (contract — once V1 is gone): migrate data, drop old column 'txn_status'."
          },
          {
            predict: { ask: "You switch the selector from blue to green. What happens to the blue pods?", answer: "Nothing: they keep running, they just drop out of the Service endpoints. That is why switching back is fast. Requests and connections already open to blue can still finish or linger there." },
            text: "Simulate blue-green by creating two Deployments with a slot label. The Service selector controls which one receives traffic. Copy deployment.yaml from Week 10 into deployment-blue.yaml and deployment-green.yaml. Give each its own metadata.name (banking-app-blue, banking-app-green), add slot: blue or green to both selector.matchLabels and template labels, and use image v1 for blue and v2 for green.",
            code:
`kubectl apply -f deployment-blue.yaml
kubectl apply -f deployment-green.yaml

# Point Service at blue
kubectl patch service banking-app-svc \
  -p '{"spec":{"selector":{"app":"banking-app","slot":"blue"}}}'

kubectl get endpoints banking-app-svc

# Switch to green — instant, atomic, no overlap
kubectl patch service banking-app-svc \
  -p '{"spec":{"selector":{"app":"banking-app","slot":"green"}}}'`,
            lang: "bash",
            note: "Blue-green has no overlap in user traffic, but both slots normally share one database, so a destructive migration still breaks blue while it serves and breaks your rollback. Keep migrations backward compatible (expand-contract). Rollback = patch selector back to blue. Downside: double infrastructure cost during the transition."
          },
          {
            text: "For each of the following migration types, decide: rolling or blue-green? Explain your reasoning for each. (a) Add a nullable column. (b) Rename a column. (c) Change a column from VARCHAR to TEXT. (d) Add an index (CREATE INDEX CONCURRENTLY). (e) Drop a table.",
            note: "Answers: (a) Rolling — additive, V1 ignores the new column. (b) Expand-contract — V1 breaks if it queries the old name after rename; blue-green alone does not help with a shared database. (c) Depends on DB — in Postgres, VARCHAR to TEXT is a type-compatible change and may be safe rolling. (d) Rolling — CONCURRENTLY does not lock the table. (e) Contract step only — drop it in a later release, once no running or rollback version uses it."
          }
        ],
        hints: [
          { label: "Liquibase and rolling deploys", body: "Liquibase acquires a lock in the DATABASECHANGELOCK table before running migrations. In a rolling deploy, multiple pods start simultaneously and all try to run Liquibase. Only one acquires the lock and runs the migration. Others wait, then see the migration already applied and skip it. This is safe — but it means the first pod to start runs migrations before others are ready, so the migration is live before rollout completes. Design migrations accordingly." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "Martin Fowler", name: "Parallel Change (expand-contract)", url: "https://martinfowler.com/bliki/ParallelChange.html", desc: "The canonical reference for safe schema changes in a live rolling-deploy system." },
      { type: "Martin Fowler", name: "BlueGreenDeployment", url: "https://martinfowler.com/bliki/BlueGreenDeployment.html", desc: "Original article defining blue-green. Short and precise." }
    ],
    checklist: [
      "Observed the rolling deployment overlap window with kubectl get pods -w",
      "Applied expand-contract pattern to a column rename scenario",
      "Simulated blue-green with slot labels and an atomic Service selector switch",
      "Correctly classified 5 migration types as rolling-safe or blue-green-required"
    ]
  },

  {
    id: "infra-w13", num: "Week 13", module: "infra",
    optional: true,
    title: "GitOps, CI/CD Concepts & GC in Production",
    subtitle: "Understand the deployment pipeline your bank uses — Jenkins, ArgoCD, Helm — and how to tune GC for containerised services",
    hours: 6, tagClasses: ["tag-infra","tag-time"], tagLabels: ["Cloud/K8s","~6 hours · Optional"],
    ddia: null,
    objectives: [
      "Trace the full deployment flow from code push to running pod at your bank",
      "Explain why :latest image tags break GitOps and what to use instead",
      "Understand why ArgoCD rollback does not undo Liquibase migrations",
      "Connect GC algorithm choice (ZGC vs G1GC) to Kubernetes probe configuration",
      "Know what JVM flags the platform team sets in Kubernetes env vars",
      "Bootstrap Argo CD with an app-of-apps, then observe sync, drift and self-heal on a local cluster",
      "Roll back the GitOps way with git revert and explain where secrets live when everything is in Git"
    ],
    story: "A hotfix goes out at 23:00 with a helm upgrade from someone's laptop. Two weeks later a routine pipeline run deploys from Git and silently removes the hotfix, because Git never had it. During the incident review nobody can say what was running in production, or who changed it. GitOps fixes this by making a Git repository the single source of desired state and running an agent inside the cluster that keeps the live state equal to it.",
    intuition: {
      analogy: "The Git repo is the architect's blueprint and Argo CD is a building inspector who visits every few minutes. If the building differs from the blueprint, the inspector reports it and, if you allow it, rebuilds that part to match. Want a change? Change the blueprint, not the wall. It is the same control loop as Week 9b, with Git as the place where desired state is written.",
      breaks: "Not everything fits in a blueprint: secrets cannot sit in Git as plain text, data in a database is not declarative, and some fields are legitimately owned by a controller (an HPA's replica count) and must be excluded from the comparison. And the inspector only checks that the building matches the blueprint, not that it works: an app can be Synced and still broken."
    },
    viz: ["k8s-gitops"],
    terms: [
      { term: "GitOps", def: "An operating model: desired cluster state lives in Git, changes happen through commits and pull requests, and an agent applies them and keeps comparing. Git history becomes the audit log and the rollback mechanism." },
      { term: "Application (Argo CD)", def: "An Argo CD custom resource meaning \"take path X of repo Y at revision Z and keep it applied to cluster C, namespace N\"." },
      { term: "Sync status vs health", def: "Sync status answers \"does live equal Git?\" (Synced / OutOfSync). Health answers \"is it working?\" (Healthy / Progressing / Degraded). They are independent." },
      { term: "Drift / self-heal", def: "Drift is any live change that is not in Git (kubectl edit, kubectl scale). With selfHeal enabled, Argo CD re-applies Git when it detects drift; without it, drift is only reported." },
      { term: "App-of-apps", def: "A root Application whose path contains other Application manifests. Bootstrapping an environment becomes: install Argo CD, apply one root Application. ApplicationSet is the templated alternative." },
      { term: "Pull vs push CD", def: "Push: CI holds cluster credentials and runs kubectl or helm. Pull: an agent inside the cluster fetches Git; credentials stay inside and drift is detected continuously." },
      { term: "Sealed/External Secrets", def: "Ways to keep secrets out of plain Git. Sealed Secrets stores encrypted values that only the in-cluster controller can decrypt; External Secrets Operator stores references and pulls values from Vault or a cloud secret manager." }
    ],
    diagram: null,
    labs: [
      {
        num: 1, title: "The GitOps mental model — Jenkins → ArgoCD → Helm",
        goal: "You do not run helm install in production. ArgoCD does. Understanding this mental model changes how you think about deployments — a PR to a values file is a production deployment.",
        optional: true,
        explore: [
          {
            text: "Trace the full deployment pipeline for your bank. Map each step to who owns it.",
            note: "The key insight: you own the code and tests. The pipeline, image registry, and cluster sync are owned by others. Your deployment artifact is a PR to a values file."
          },
          {
            text: "Understand why :latest is dangerous in a GitOps pipeline.",
            note: "If your image is tagged :latest: (1) You lose the ability to trace which code version is running in production. (2) If ArgoCD has auto-sync enabled, every image push triggers a deployment with no visibility into what changed. (3) Rollback means nothing — :latest always points to the newest image. Always tag with commit SHA or semantic version."
          },
          {
            text: "Understand the ArgoCD rollback limitation. ArgoCD can revert a Helm release to a previous values file state (previous image tag). What it cannot do: undo a Liquibase migration that already ran on the new pods.",
            note: "If V2 pods ran a Liquibase migration that added a NOT NULL column with no default, and you rollback to V1 via ArgoCD, V1 code may fail because it does not handle the new column. The safest recovery: fix forward with a V3 hotfix rather than rollback. This is why backward-compatible migrations (expand-contract) are not optional — they are your rollback plan."
          },
          {
            text: "Optional hands-on: if you have access to your bank's ArgoCD (ask your team), navigate to the application for a non-production environment. Find: the Git repo it watches, the values file it uses, the current sync status, and the revision history. Do not change anything — just read.",
            note: "This is optional and depends on access. The goal is connecting the mental model to a real system you will work with."
          }
        ],
        hints: [
          { label: "ArgoCD sync policies", body: "Auto-sync: ArgoCD applies any Git change immediately. Used for dev/staging. Manual sync: a human approves the sync in the ArgoCD UI. Used for production at most banks. Your bank likely has manual sync for production Backbase deployments — a PR to the values file requires approval before ArgoCD applies it." }
        ],
        solution: null
      },
      {
        num: 2, title: "JVM and GC configuration in Kubernetes context",
        goal: "The platform team owns the JVM flags set in K8s environment variables. Understand which flags matter, why they are set the way they are, and how GC choice affects the rest of your K8s config.",
        optional: true,
        explore: [
          {
            text: "Review the standard JVM flags the platform team sets for containerised Spring Boot services and understand each one.",
            code:
`# In K8s Deployment env section:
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
            note: "Each flag: UseContainerSupport = reads cgroup memory limits. MaxRAMPercentage=75 = heap is 75% of container limit. UseZGC + ZGenerational = low-pause GC. Xlog:gc = write GC log to file. HeapDumpOnOutOfMemoryError = auto-capture heap dump on OOM. networkaddress.cache.ttl=30 = prevents stale DNS after rolling deploys."
          },
          {
            text: "Connect GC choice to probe configuration. With G1GC, Full GC can pause for hundreds of milliseconds. With ZGC, pauses are sub-millisecond. How does this change your liveness probe timeoutSeconds?",
            note: "G1GC: set liveness probe timeoutSeconds to at least 2 seconds to survive worst-case Full GC pauses. ZGC: timeoutSeconds of 1 second is sufficient. This is one concrete reason the platform team chooses ZGC for API-facing services — it simplifies probe configuration and eliminates GC-induced probe failures."
          },
          {
            text: "Research Kubernetes vertical pod autoscaling (VPA) as a tool for right-sizing memory and CPU requests over time. How does VPA differ from HPA? When would you use each?",
            note: "HPA: scales out (more pods). VPA: scales up (bigger pods, adjusts requests). VPA is useful for right-sizing during the initial deployment phase — it observes actual usage and recommends or automatically adjusts requests/limits. Most teams use VPA in recommendation mode first, then apply values manually."
          }
        ],
        hints: [],
        solution: null
      },
      {
        num: 3, title: "Bootstrap Argo CD locally and watch it fight drift",
        goal: "Install Argo CD on minikube, deploy an app from your own Git repo, change it through Git, cause drift by hand, and see what self-heal changes.",
        optional: true,
        setup: {
          desc: "You need minikube running (Week 9b setup), git, and a GitHub or GitLab account. Create a new public repository called gitops-lab and clone it. Then install Argo CD into its own namespace, as in the Argo CD Getting Started guide.",
          steps: [
            {
              text: "Install Argo CD and wait for its API server:",
              code:
`kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \\
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd rollout status deployment/argocd-server`,
              lang: "bash"
            },
            {
              text: "Optional UI: print the initial admin password, then port-forward and open https://localhost:8443 (user admin).",
              code:
`kubectl -n argocd get secret argocd-initial-admin-secret \\
  -o jsonpath='{.data.password}' | base64 -d; echo
kubectl -n argocd port-forward svc/argocd-server 8443:443`,
              lang: "bash"
            }
          ]
        },
        explore: [
          {
            text: "In your gitops-lab clone, create <code>k8s/deployment.yaml</code> with this content, then commit and push it (git add k8s, git commit, git push).",
            code:
`apiVersion: apps/v1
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
            text: "Save this Application as <code>app.yaml</code> outside the repo, replace the repo URL, and run <code>kubectl apply -f app.yaml</code>. It is the last kubectl apply you run for this app.",
            code:
`apiVersion: argoproj.io/v1alpha1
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
            code:
`kubectl -n argocd get applications
kubectl -n web get deploy,pods`,
            lang: "bash",
            note: "SYNC STATUS should reach Synced and HEALTH Healthy within a minute or so. Argo CD created the web namespace because of CreateNamespace=true."
          },
          {
            text: "Change <code>replicas: 2</code> to <code>replicas: 3</code> in Git, commit and push. Then watch the Deployment.",
            predict: {
              ask: "How long until the cluster runs 3 replicas, and what triggers it?",
              answer: "Up to a few minutes. By default Argo CD polls the repo on a timer (about every three minutes); a webhook from the Git host makes it near-instant. When it sees the new commit it marks the app OutOfSync and, because automated sync is on, applies it. You can force a check with <code>kubectl -n argocd annotate application web argocd.argoproj.io/refresh=normal</code>."
            },
            code: "kubectl -n web get deploy web -w",
            lang: "bash"
          },
          {
            text: "Cause drift: scale the Deployment by hand while selfHeal is still false.",
            predict: {
              ask: "Does Argo CD put replicas back to 3?",
              answer: "No. The app turns OutOfSync because the live object differs from Git, but automated sync only acts on new Git revisions. Without selfHeal the drift is reported, not reverted, and it stays at 6 until someone syncs or the next commit lands."
            },
            code:
`kubectl -n web scale deployment web --replicas=6
kubectl -n argocd get application web
kubectl -n web get deploy web`,
            lang: "bash"
          },
          {
            text: "Turn on selfHeal and cause the same drift again.",
            code:
`kubectl -n argocd patch application web --type merge \\
  -p '{"spec":{"syncPolicy":{"automated":{"selfHeal":true}}}}'
kubectl -n web scale deployment web --replicas=6
kubectl -n web get deploy web -w`,
            lang: "bash",
            note: "Within seconds replicas go back to 3. During an incident this also reverts your emergency fix, so the fix must go through Git (or you disable selfHeal on purpose). If the Deployment has an HPA, remove replicas from the manifest so Argo CD and the HPA do not fight."
          },
          {
            text: "Roll back the GitOps way: revert the replicas commit and push.",
            code:
`git revert --no-edit HEAD
git push`,
            lang: "bash",
            note: "A new commit restores replicas: 2 and Argo CD syncs it. History keeps both the change and its revert: that is your audit trail. Argo CD's own History → Rollback button is refused while automated sync is on, and it leaves the cluster different from Git."
          },
          {
            text: "Stretch: turn it into app-of-apps. Move app.yaml into the repo as <code>apps/web.yaml</code> and push, then apply this root Application (with your repo URL).",
            code:
`apiVersion: argoproj.io/v1alpha1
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
            note: "Syncing root applies everything in apps/, which here is the web Application itself. Bootstrapping a fresh cluster is now two commands: install Argo CD, apply root.yaml. Everything else, including new services, arrives through Git."
          }
        ],
        hints: [
          { label: "Application stuck in Unknown or ComparisonError", body: "Argo CD usually cannot read the repo: check the repoURL spelling, that the repo is public (or that credentials were added) and that path matches the folder name. <code>kubectl -n argocd describe application web</code> shows the error under Status." },
          { label: "The install command in the docs looks different", body: "The Argo CD Getting Started page is the source of truth for the install command of the current version. If it differs from this lab, use the docs." }
        ],
        solution: null
      }
    ],
    refs: [
      { type: "ArgoCD docs", name: "ArgoCD Introduction", url: "https://argo-cd.readthedocs.io/en/stable/", desc: "Official docs. Read Getting Started and Core Concepts — 30 minutes." },
      { type: "Article", name: "GitOps Principles (Weaveworks)", url: "https://www.weave.works/technologies/gitops/", desc: "Original GitOps definition. Explains why Git is the source of truth." },
      { type: "K8s docs", name: "Vertical Pod Autoscaler", url: "https://github.com/kubernetes/autoscaler/tree/master/vertical-pod-autoscaler", desc: "VPA for right-sizing resources over time." },
      { type: "ArgoCD docs", name: "Automated Sync Policy", url: "https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/", desc: "What automated sync, prune and selfHeal do, and why rollback is blocked while auto-sync is on." },
      { type: "ArgoCD docs", name: "Cluster Bootstrapping", url: "https://argo-cd.readthedocs.io/en/stable/operator-manual/cluster-bootstrapping/", desc: "The app-of-apps pattern and ApplicationSets for bootstrapping whole environments." }
    ],
    qa: [
      { q: "What is GitOps, and what does it give you over a CI pipeline that runs helm upgrade?", a: "Desired state lives in Git and an agent inside the cluster continuously applies it and compares it with the live state. You gain an audit log and rollback via Git history, no cluster credentials in CI, and drift detection after the deploy, which a push pipeline never sees. You pay with an extra system to run, a slower feedback loop (polling or webhooks) and the discipline that every change, including emergency fixes, goes through Git." },
      { q: "Argo CD shows an app as Synced but Degraded. What does that mean?", a: "Sync and health are separate questions. Synced means the live objects equal what Git says; Degraded means the resources are not working, for example a Deployment whose rollout passed its progress deadline because the new Pods are in ImagePullBackOff or CrashLoopBackOff. So Git itself describes a broken state, and the fix is a new commit (a correct tag or a revert), not another sync." },
      { q: "What is drift, and should self-heal be on in production?", a: "Drift is any live change that is not in Git, such as a kubectl scale during an incident. With self-heal on, Argo CD reverts it within seconds, which guarantees Git is the truth but also undoes emergency fixes unless they go through a fast PR. With it off, drift is visible as OutOfSync but humans decide when to correct it. Many teams enable it and make the Git path for hotfixes fast, rather than allow untracked changes." },
      { q: "How do you roll back in a GitOps setup, and what does it not roll back?", a: "Preferably with git revert: a new commit restores the previous manifests, Argo CD syncs it, and history shows both the change and the revert. Argo CD's built-in rollback works only with automated sync disabled and leaves the cluster different from Git, so it is an emergency tool. Neither undoes database migrations, data written by the new version or messages already sent, which is why migrations must be backward compatible." },
      { q: "How do you bootstrap a new cluster with Argo CD?", a: "Install Argo CD (one kubectl apply or a Helm chart), then apply a single root Application that points at a folder of Application manifests: the app-of-apps pattern. The root creates the child Applications and they deploy services, ingress, monitoring and so on; an ApplicationSet can generate the children from a template instead. Argo CD can even manage its own installation, so after the first two commands everything comes from Git." },
      { q: "Where do secrets live if everything is in Git?", a: "Never as plain Secret YAML, because base64 is readable by anyone with repo access. Common options: Sealed Secrets (Git holds encrypted values that only the in-cluster controller can decrypt), External Secrets Operator (Git holds a reference; values come from Vault or a cloud secret manager), or SOPS-encrypted files decrypted at deploy time. The trade-off is where the key lives and who can rotate it: an external store centralises rotation and auditing but adds a dependency." },
      { q: "An HPA and Git both set a Deployment's replicas. What goes wrong and how do you fix it?", a: "The HPA scales to, say, 8; Argo CD sees 8 ≠ the 3 in Git and, with self-heal, sets it back; the HPA scales up again, and the two fight. Remove replicas from the manifest when an HPA owns it, or tell Argo CD to ignore that field (ignoreDifferences on /spec/replicas). The general rule: each field must have exactly one owner." }
    ],
    checklist: [
      "Can trace the full deployment flow from code push to running pod",
      "Explained why :latest breaks GitOps reproducibility",
      "Understood why ArgoCD rollback does not undo Liquibase migrations — and what this means for your migration strategy",
      "Identified every JVM flag in the standard K8s env block and explained its purpose",
      "Connected GC algorithm choice to liveness probe timeoutSeconds configuration",
      "Deployed an app with Argo CD from your own repo and changed it only through Git",
      "Caused drift with selfHeal off and on, and explained the difference",
      "Rolled back with git revert and named two ways to keep secrets out of plain Git"
    ]
  }

  ] // end infra.weeks
}
