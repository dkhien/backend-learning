// Vietnamese overlay for module "infra" — all Cloud & Kubernetes weeks.
// Same shape as data/04_infra.js; arrays align by index; code/lang/url/id are inherited from EN.
export default {
  id: "infra",
  title: "Cloud & Kubernetes",
  desc: "Đưa app Spring Boot vào container, deploy lên Kubernetes, cấu hình health probe đúng, viết Helm chart. Đây chính là cách việc upgrade và deploy Backbase diễn ra.",
  weeks: {
    "infra-w9": {
      num: "Tuần 9",
      title: "Docker & container hoá",
      subtitle: "Viết Dockerfile cho production, hiểu layer, tránh bẫy memory của JVM",
      tagLabels: ["Cloud/K8s", "~11 giờ"],
      objectives: [
        "Giải thích Docker image layer hoạt động ra sao và vì sao thứ tự quyết định hiệu quả cache",
        "Viết Dockerfile multi-stage cho production dùng layertools của Spring Boot",
        "Cấu hình đúng các JVM memory flag khi deploy trong container",
        "Dựng stack Docker Compose (app + Postgres + Redis) với health check đúng cách",
        "Hiểu tương tác giữa JVM và memory limit của container gây ra OOMKill"
      ],
      story: "Sửa một lỗi chính tả mất chín phút mới ship được vì lần build nào cũng upload lại jar 100 MB, gồm cả dependency. Tới thứ Sáu, đúng image đó chạy trên production với limit 512 MB và JVM để mặc định, rồi container bị kill khi tải cao mà log ứng dụng không có gì. Cả hai vấn đề đều do không biết trong image có gì và JVM nhìn container của nó thế nào.",
      intuition: {
        analogy: "Image là một chồng giấy trong. Mỗi instruction trong Dockerfile vẽ lên một tờ mới, và khi build lại, mọi tờ từ dưới lên được dùng lại cho tới tờ đầu tiên bị thay đổi. Vì vậy hãy để phần hiếm khi sửa (dependency) ở dưới và phần vẽ đi vẽ lại cả ngày (class của bạn) ở trên.",
        breaks: "Giấy thì thay từng tờ được; cache layer thì không. Sau instruction đầu tiên bị đổi, mọi instruction phía sau đều build lại dù file của chúng y hệt. File bị xoá ở layer sau chỉ bị che đi, vẫn chiếm chỗ, và secret đã copy vào vẫn lấy ra được. Cache cũng nằm trên máy build: CI runner mới tinh bắt đầu với cache rỗng trừ khi bạn export hoặc import cache."
      },
      setup: {
        desc: "Đóng gói starter app. Tắt lab kit trước để port 5432, 6379 và 8080 trống cho stack Compose của bạn. Mọi lệnh bắt đầu từ thư mục gốc của repository. Không có lab kit? Dùng lệnh thủ công ở Lab 1.",
        steps: [
          { text: "Tắt lab kit và build jar. Kết quả là target/myapp.jar, đúng tên Dockerfile dùng; chạy các lệnh Docker của tuần này từ labs/starter." }
        ]
      },
      labs: [
        {
          title: "Tự viết Dockerfile cho production",
          goal: "Bắt đầu với Dockerfile ngây thơ, đo các vấn đề của nó rồi cải thiện từng bước. Lời giải đầy đủ được ẩn đi: hãy tự đạt tới nó bằng các bước khám phá và tài liệu.",
          setup: {
            desc: "Dùng jar đã build ở phần setup của tuần (labs/starter/target/myapp.jar) và viết Dockerfile trong labs/starter.",
            steps: [{ text: "Không có lab kit? Build banking-app của Tuần 3, từ thư mục gốc của project đó (Dockerfile cần target/myapp.jar):" }]
          },
          explore: [
            { text: "Viết bản đầu tiên: một Dockerfile ngây thơ chỉ copy fat jar rồi chạy. Build và đo kích thước image.", note: "Đây là mốc so sánh. Dockerfile ngây thơ thường ra image 300–500MB. Ghi lại thời gian build để so sau khi cải tiến." },
            {
              text: "Sửa một file source rồi build lại. Layer nào bị build lại? Mất bao lâu? Đây là vấn đề layer cache mà multi-stage build giải quyết.",
              note: "Với kiểu COPY target/*.jar ngây thơ, sửa bất kỳ file source nào cũng build lại cả layer, gồm toàn bộ 100MB dependency Maven. Mục tiêu là để thay đổi code chỉ build lại layer 'application' bé xíu.",
              predict: { ask: "Với COPY nguyên cả fat jar, bạn đổi một dòng Java. Phần nào của image phải build và push lại?", answer: "Cả layer jar, tức gần như toàn bộ dependency, dù chỉ vài kilobyte thay đổi. Các layer của base image vẫn lấy từ cache. Cache của Docker tính theo instruction, không theo từng file trong jar." }
            },
            { text: "Tìm hiểu Spring Boot layertools. Chạy lệnh sau để xem Spring Boot chia fat jar thành các layer thế nào:", note: "Các bản Spring Boot mới khuyến nghị -Djarmode=tools và đánh dấu layertools là deprecated; với phiên bản của starter nó vẫn chạy. Bạn sẽ thấy: dependencies, spring-boot-loader, snapshot-dependencies, application. 'dependencies' chỉ đổi khi pom.xml đổi. 'application' đổi ở mọi lần build. Điều này quyết định thứ tự các lệnh COPY." },
            { text: "Tìm hiểu vấn đề memory của JVM trong container. Chuyện gì xảy ra khi không đặt -Xmx và JVM chạy trong container 512MB trên host 32GB? JVM flag nào khiến heap tôn trọng limit của container? Vì sao không nên đặt 100%?", note: "Heap không phải memory duy nhất JVM dùng. Metaspace (~100MB), thread stack (~1MB × N thread) và direct buffer của Netty cũng tốn memory. Đặt MaxRAMPercentage=100 thì không còn chỗ cho chúng và bị OOMKill." },
            { text: "Giờ viết Dockerfile multi-stage cải tiến dựa trên bước 2–4. Dùng eclipse-temurin:21-jre-alpine làm base production, copy các layer đúng thứ tự và thêm đúng JVM flag." }
          ],
          hints: [
            { label: "Cấu trúc multi-stage và JVM flag", body: "Stage 1 (builder): FROM eclipse-temurin:21-jdk-alpine AS builder — copy fat jar và chạy layertools extract. Stage 2 (runtime): FROM eclipse-temurin:21-jre-alpine — thêm user không phải root, copy layer theo thứ tự (dependencies → spring-boot-loader → snapshot-dependencies → application). ENTRYPOINT: java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseZGC org.springframework.boot.loader.launch.JarLauncher (tên class từ Spring Boot 3.2+). Mức 75% chừa 25% cho Metaspace, thread stack và direct buffer." }
          ]
        },
        {
          title: "Stack Docker Compose cục bộ với health check",
          goal: "Dựng stack đầy đủ (app + Postgres + Redis) khi chưa xem lời giải. Cố tình gặp race condition lúc khởi động, quan sát, rồi sửa bằng health check.",
          setup: {
            desc: "Build Dockerfile ở Lab 1 thành my-banking-app:latest. docker-compose.yml sẽ chạy image đó cùng Postgres và Redis. Với labs/starter, service app còn cần SPRING_PROFILES_ACTIVE=db,redis và SPRING_LIQUIBASE_ENABLED=false (precondition của Liquibase dừng lại khi database rỗng).",
            steps: [{ text: "Từ labs/starter, build image và kiểm tra nó đã tồn tại:" }]
          },
          explore: [
            {
              text: "Viết docker-compose.yml gồm app (image: my-banking-app:latest), Postgres và Redis. Khởi động: race condition nào xuất hiện khi cả ba cùng start?",
              note: "App sẽ cố kết nối Postgres trước khi Postgres sẵn sàng nhận kết nối. Spring Boot lỗi 'Connection refused' rồi thoát. Không có restart policy hay health check thì không tự phục hồi được.",
              predict: { ask: "Bạn liệt kê postgres trước app trong file nhưng không thêm health check. Khi app kết nối thì database đã sẵn sàng chưa?", answer: "Chưa chắc. Không có condition thì Compose chỉ điều khiển thứ tự start container, không quan tâm process bên trong đã sẵn sàng chưa. Bạn có thấy lỗi hay không tuỳ timing: khởi tạo database lần đầu đủ chậm để app thua cuộc đua, còn volume đã có dữ liệu thường che mất lỗi." }
            },
            { text: "Tìm hiểu healthcheck của Docker Compose và depends_on với condition: service_healthy. Viết health check cho Postgres thế nào? Cho Redis?", note: "Postgres: test: ['CMD-SHELL', 'pg_isready -U youruser -d yourdb']. Redis: test: ['CMD', 'redis-cli', 'ping']. Rồi trong service app: depends_on: postgres: condition: service_healthy." },
            { text: "Thêm health check và khởi động lại stack. Xác nhận race condition đã hết. Từ 'docker compose up' tới lúc app nhận request mất bao lâu?" }
          ]
        }
      ],
      refs: [
        { desc: "Layer caching, multi-stage build, giảm kích thước image." },
        { desc: "layertools và Buildpacks của Spring Boot để tạo image hiệu quả." }
      ],
      qa: [
        { q: "Vì sao thứ tự instruction trong Dockerfile quan trọng?", a: "Build dùng lại cache cho tới instruction đầu tiên có input thay đổi, sau đó build lại mọi thứ phía sau. Để thứ ổn định lên trước (base image, dependency) và thứ hay đổi xuống cuối (class của bạn) giúp build, push và pull nhỏ. Cái giá là Dockerfile dài hơn và phải theo layout của build tool." },
        { q: "Multi-stage build đem lại gì?", a: "Một stage có công cụ (JDK, bước build hoặc extract), stage cuối chỉ copy kết quả sang image JRE gọn. Image runtime nhỏ hơn và ít bề mặt tấn công hơn. Đổi lại debug khó hơn: image cuối có thể thiếu công cụ bạn quen dùng." },
        { q: "Vì sao không đặt MaxRAMPercentage bằng 100?", a: "Limit của container tính cho cả process, heap chỉ là một phần: Metaspace, thread stack, code cache và direct buffer cũng cần memory. Không có khoảng dư thì kernel OOM-kill container. Tỉ lệ thấp hơn phí một ít memory nhưng đổi lấy ổn định; 75 là điểm bắt đầu, cần đo để kiểm chứng." },
        { q: "depends_on với service_healthy hay retry logic trong app: cần cái nào?", a: "Condition health chỉ sắp thứ tự khởi động trong Compose; nó không giúp gì khi database restart về sau và không tồn tại trong Kubernetes. Retry và pool tự kết nối lại xử lý được lỗi lúc runtime nhưng thêm code và cấu hình. Dùng condition cho stack cục bộ dễ chịu, còn production thì dựa vào khả năng chịu lỗi của app." },
        { q: "Jar chia layer so với copy nguyên fat jar?", a: "Chia layer: đổi code chỉ build và push layer application nhỏ. Fat jar: Dockerfile đơn giản hơn, nhưng thay đổi nào cũng thay cả layer jar gồm toàn bộ dependency. Với service deploy thường xuyên, thêm một stage build là đáng." }
      ],
      checklist: [
        "Đã tự viết Dockerfile multi-stage, chỉ xem lời giải sau khi thử",
        "Đã đo mức giảm kích thước image: bản ngây thơ so với bản tối ưu",
        "Đã xác nhận layer cache hit khi chỉ đổi code ứng dụng",
        "Đã cấu hình JVM memory flag và kiểm tra heap size bên trong container",
        "Đã dựng stack Docker Compose, tái hiện và sửa race condition lúc khởi động"
      ]
    },
    "infra-w9b": {
      num: "Tuần 9b",
      title: "Kubernetes: bức tranh toàn cảnh",
      subtitle: "Pod, ReplicaSet, Deployment, Service, Ingress và cấu hình: mỗi thứ để làm gì và label gắn chúng lại với nhau ra sao",
      tagLabels: ["Cloud/K8s", "~8 giờ"],
      objectives: [
        "Giải thích control loop bằng lời thường: bạn khai báo desired state, API server lưu lại, controller reconcile, scheduler xếp Pod, kubelet chạy chúng",
        "Chứng minh bằng kubectl vì sao Pod trần không được tạo lại còn Pod do ReplicaSet sở hữu thì có",
        "Thực hiện rolling update và rollback một Deployment, và chỉ ra hai ReplicaSet giúp việc đó hoạt động",
        "Expose Pod bằng Service, cố tình làm hỏng <span class=\"term\" data-def=\"Một truy vấn trên label, vd. app=web. Service và ReplicaSet tìm Pod của mình theo cách này.\">label selector</span> và tìm ra lỗi bằng kubectl get endpoints",
        "Định tuyến hai URL path tới hai Service qua Ingress và giải thích vì sao ingress controller là một thành phần riêng",
        "Đưa cấu hình vào bằng ConfigMap và Secret, và giải thích vì sao Secret mặc định không được encrypt",
        "Nói được StatefulSet, Job/CronJob, DaemonSet và PersistentVolumeClaim dùng để làm gì mà không nhầm với Deployment"
      ],
      story: "Team bạn chạy payment API thành ba container, khởi động bằng một script trên hai VM. Lúc 02:00 một VM khởi động lại: hai container biến mất và không ai bật lại cho tới khi khách hàng phàn nàn. Sáng hôm sau, bản sửa được deploy bằng một vòng lặp docker stop / docker run chạy tay, và trong hai phút một nửa traffic rơi vào container vẫn đang khởi động. Load balancer vẫn còn giữ IP của container đã chết. Kubernetes biến cả ba việc vặt này thành việc thường trực của hệ thống: giữ N bản sao luôn sống, thay chúng dần dần, và giữ một địa chỉ cố định đứng trước những bản sao đang tồn tại lúc này.",
      intuition: {
        analogy: "Một chiếc máy điều nhiệt. Bạn không bảo nó \"bật lò sưởi mười phút\"; bạn đặt 21 °C một lần. Nó liên tục đo nhiệt độ phòng và bật hoặc tắt lò sưởi để bù khoảng chênh. Nếu ai đó mở cửa sổ, lần đo sau nó chỉ đơn giản thấy nhiệt độ thấp hơn; nó không cần sự kiện \"cửa sổ vừa mở\". Kubernetes hoạt động y như vậy: bạn ghi ra mục tiêu (\"3 bản payments:1.4.1, gọi được qua tên <code>payments</code>\") và các control loop nhỏ liên tục so thực tế với mục tiêu đó rồi bù khoảng chênh. Pod là những chiếc lò sưởi: linh kiện thay được. Thứ quan trọng là căn phòng.",
        breaks: "Máy điều nhiệt điều khiển một con số bằng một lò sưởi. Kubernetes có nhiều controller, mỗi cái sở hữu một loại object, và chúng chỉ phối hợp qua API server, nên hai controller có thể giành nhau (autoscaler và Git repo cùng đặt replicas). Việc sửa không tức thì: Pod phải được xếp lịch, image phải được pull, readiness phải qua. Và vòng lặp chỉ sửa được những gì nó quan sát được: nếu app vẫn Running nhưng trả lỗi, sẽ không có gì xảy ra trừ khi một probe (Tuần 10) báo cho Kubernetes."
      },
      terms: [
        { def: "Một bản mô tả YAML cho một object: bạn muốn gì, chứ không phải các bước để đạt được. <code>kubectl apply</code> gửi nó tới API server.", analogy: "mức nhiệt đặt trên máy điều nhiệt" },
        { def: "API server là cửa vào duy nhất: kubectl và mọi thành phần đều đọc/ghi object qua nó. Nó lưu object vào etcd, một key-value store nhất quán. Bản thân nó không khởi động container nào." },
        { def: "Một vòng lặp theo dõi một loại object và làm cho thực tế khớp với spec của nó. <strong>Level-triggered</strong>: mỗi vòng nhìn trạng thái hiện tại chứ không dựa vào các sự kiện có thể đã bị lỡ, nên sự kiện bị mất hay controller khởi động lại đều được sửa ở vòng sau.", analogy: "chính chiếc máy điều nhiệt" },
        { def: "Scheduler chọn node cho mỗi Pod mới (còn đủ CPU/memory cho request của nó, thoả các ràng buộc). kubelet, một agent trên mỗi node, khởi động container của Pod và báo trạng thái về." },
        { def: "Đơn vị nhỏ nhất Kubernetes chạy: một hoặc vài container dùng chung một IP và volume, luôn nằm trên một node. Dùng xong bỏ: Pod thay thế có tên mới và IP mới.", analogy: "một chiếc lò sưởi: linh kiện thay được" },
        { def: "Giữ một số lượng cố định Pod khớp label selector luôn chạy. Nó chỉ đếm: tạo hoặc xoá Pod, không bao giờ cập nhật Pod đang có." },
        { def: "Sở hữu các ReplicaSet. Đổi Pod template sẽ tạo ReplicaSet mới và chuyển dần Pod từ cũ sang mới (rolling update, giới hạn bởi maxSurge và maxUnavailable). ReplicaSet cũ được giữ ở 0 replica, nên rollback chỉ là scale một cái lên lại." },
        { def: "Label là các thẻ key/value trên object (<code>app=payments</code>); selector là truy vấn trên các thẻ đó. Chúng là chất keo: ReplicaSet đếm Pod của mình theo selector, Service tìm Pod của mình theo selector. Gõ sai một chữ là mất liên kết mà không báo lỗi.", analogy: "thẻ tên và danh sách khách mời" },
        { def: "Một IP ảo và tên DNS cố định (<code>payments.shop.svc.cluster.local</code>), cân bằng tải tới các Pod Ready khớp selector. Các loại: ClusterIP (nội bộ, mặc định), NodePort (một port trên mọi node), LoadBalancer (load balancer bên ngoài do cloud cấp)." },
        { def: "Danh sách sống các cặp IP:port của Pod đứng sau một Service, được một controller cập nhật liên tục (lưu dưới dạng EndpointSlice). Endpoints rỗng = traffic không có chỗ để đi. Đây là thứ đầu tiên cần kiểm tra khi \"Service không chạy\"." },
        { def: "Ingress là tập rule định tuyến HTTP (host + path → Service). Tự nó không làm gì: một ingress controller (ingress-nginx, Traefik, controller của cloud) theo dõi các object Ingress và cấu hình một proxy thật. Gateway API mới hơn là bản kế nhiệm, dựa trên cùng ý tưởng." },
        { def: "ConfigMap: cấu hình không bí mật, đưa vào dưới dạng env var hoặc file. Secret: cùng cơ chế cho thông tin đăng nhập, nhưng giá trị chỉ được mã hoá base64; cần RBAC và encryption at rest để bảo vệ. Env var chỉ được đọc một lần, lúc container khởi động." },
        { def: "Một phạm vi tên, đồng thời là đơn vị phân quyền (RBAC) và resource quota. Hai namespace có thể mỗi cái có một Service tên <code>web</code>. Node và PersistentVolume thuộc phạm vi cluster, không nằm trong namespace." },
        { def: "Sắp học, xây trên nền tuần này. Readiness quyết định Pod có nằm trong endpoints của Service không (không restart); liveness restart container bị treo; startup bảo vệ app khởi động chậm (Tuần 10). Resource request quyết định việc xếp lịch, limit chặn mức dùng; HorizontalPodAutoscaler thay đổi replicas của Deployment dựa trên metric (Tuần 11)." },
        { def: "Chỉ cần biết tên: giống Deployment, nhưng mỗi Pod có tên cố định (db-0, db-1), volume riêng và thứ tự khởi động/dừng. Dùng cho database và broker bạn tự vận hành." },
        { def: "Chỉ cần biết tên: chạy Pod tới khi xong việc (một lần import batch, một migration chạy một lần), retry khi lỗi tới một giới hạn. CronJob tạo Job theo lịch." },
        { def: "Chỉ cần biết tên: đúng một Pod trên mỗi node (khớp điều kiện), cho các agent cấp node như log shipper, bộ thu metric và network plugin." },
        { def: "Chỉ cần biết tên: PersistentVolumeClaim là yêu cầu lưu trữ của Pod (\"10Gi, ReadWriteOnce\"); PersistentVolume là ổ đĩa thật, thường được StorageClass tạo theo nhu cầu. Dữ liệu tồn tại lâu hơn Pod." }
      ],
      setup: {
        desc: "Mọi lab tuần này chạy trên minikube (cùng cluster cục bộ mà Tuần 10–13 dùng) với kubectl. Lab dùng các image công khai nhỏ nên bạn chưa cần app của mình. Nếu đã cài minikube, chuyển thẳng tới bước thứ hai.",
        steps: [
          { text: "Cài minikube và kubectl. Docker Desktop (hoặc container runtime khác) phải đang chạy." },
          { text: "Khởi động cluster và kiểm tra node đã Ready:" },
          { text: "Mở sẵn hai terminal. Đa số lab yêu cầu bạn theo dõi (kubectl get … -w) ở một terminal trong khi thao tác ở terminal kia." }
        ]
      },
      labs: [
        {
          title: "Pod trần và ReplicaSet: ai đưa Pod trở lại?",
          goal: "Xoá một Pod bạn tạo trực tiếp, rồi xoá một Pod do ReplicaSet sở hữu, và thấy rằng chỉ owner có desired count mới đưa Pod trở lại.",
          explore: [
            { text: "Tạo một Pod trần (không owner) và chờ tới khi nó Running.", note: "kubectl run tạo đúng một object Pod. Bấm Ctrl+C khi STATUS là Running." },
            {
              text: "Xoá nó, rồi liệt kê Pod lại.",
              predict: {
                ask: "Kubernetes có khởi động Pod thay thế cho <code>bare</code> không?",
                answer: "Không. Không ai sở hữu Pod này nên không controller nào có desired count bị vi phạm. Scheduler và kubelet chỉ xử lý những Pod đang tồn tại. Node hỏng cũng làm mất nó y như vậy, đó là lý do workload production không bao giờ dùng Pod trần."
              }
            },
            { text: "Lưu ReplicaSet này thành <code>rs.yaml</code>. Selector và label trong template khớp nhau: đó là cách ReplicaSet nhận ra Pod của nó." },
            { text: "Apply rồi kiểm tra ai sở hữu các Pod.", note: "Mỗi Pod mang một ownerReference trỏ tới rs-demo. Xoá owner thì các Pod nó sở hữu cũng bị xoá (garbage collection)." },
            {
              text: "Ở terminal 2 bắt đầu theo dõi (lệnh thứ nhất); ở terminal 1 xoá một trong ba Pod (lệnh thứ hai).",
              predict: {
                ask: "Vài giây sau khi xoá, màn hình theo dõi sẽ hiện bao nhiêu Pod, và một trong số đó khác gì?",
                answer: "Vẫn ba. ReplicaSet controller thấy 2 trong khi muốn 3 nên tạo một Pod mới: hậu tố tên ngẫu nhiên mới, AGE chỉ vài giây và thường có IP mới. Không ai restart Pod cũ; nó đã mất và một Pod mới thế chỗ."
              }
            },
            { text: "Scale lên, rồi xuống, và xem controller làm việc.", note: "Scale chỉ đổi spec.replicas; phần còn lại do controller làm. Khi scale xuống, nó ưu tiên xoá Pod chưa được xếp lịch, chưa chạy hoặc chưa ready." },
            {
              text: "Đổi image trong rs.yaml từ nginx:1.27 sang nginx:1.26 rồi apply lại. Sau đó kiểm tra mỗi Pod đang chạy image nào.",
              predict: {
                ask: "Các Pod đang chạy có chuyển sang nginx:1.26 không?",
                answer: "Không. ReplicaSet chỉ giữ cho số lượng đúng; nó không bao giờ sửa Pod đang có. Xoá một Pod thì chỉ Pod thay thế có 1.26, nên giờ bạn chạy lẫn lộn hai phiên bản. Cập nhật Pod một cách an toàn chính là thứ Deployment bổ sung lên trên (Lab 2)."
              }
            },
            { text: "Dọn dẹp.", note: "Các Pod cũng bị xoá theo, vì ReplicaSet sở hữu chúng." }
          ],
          hints: [
            { label: "Pod kẹt ở Pending hoặc ImagePullBackOff", body: "Chạy <code>kubectl describe pod &lt;name&gt;</code> và đọc phần Events ở cuối. ImagePullBackOff thường do gõ sai tên image hoặc minikube không ra được internet; Pending thường do node hết CPU hoặc memory (thử <code>minikube start --memory=4096</code>)." },
            { label: "Nếu một Pod trần có cùng label với ReplicaSet thì sao?", body: "ReplicaSet sẽ nhận nuôi nó: Pod không owner mà label khớp selector sẽ được đếm và gắn ownerReference. Nếu vì thế mà dư, ReplicaSet sẽ xoá bớt một Pod. Label là chất keo rất mạnh; hãy giữ chúng duy nhất cho mỗi app." }
          ]
        },
        {
          title: "Deployment: rolling update, một bản phát hành lỗi, và rollback",
          goal: "Chuyển một Deployment từ image này sang image khác trong khi theo dõi hai ReplicaSet của nó, rồi phát hành một image hỏng và hoàn tác bằng kubectl rollout.",
          explore: [
            { text: "Tạo một Deployment ba replica và xem nó đã tạo ra những gì.", note: "Một Deployment, một ReplicaSet tên web-&lt;hash&gt;, ba Pod tên web-&lt;hash&gt;-&lt;suffix&gt;. Hash chính là label pod-template-hash: nó xác định phiên bản của Pod template. kubectl create deployment đặt tên container theo image, ở đây là nginx." },
            { text: "Ở terminal 2, theo dõi các ReplicaSet." },
            {
              text: "Ở terminal 1, đổi image.",
              predict: {
                ask: "Khi rollout xong sẽ có bao nhiêu ReplicaSet, và mỗi cái có bao nhiêu Pod?",
                answer: "Hai. Cái mới (hash mới) kết thúc ở 3, cái cũ ở 0. ReplicaSet cũ không bị xoá: nó là đích để rollback (Deployment giữ tối đa revisionHistoryLimit cái cũ, mặc định 10). Trên màn hình theo dõi bạn thấy chúng dịch chuyển từng bước nhỏ: mới tăng, cũ giảm."
              }
            },
            { text: "Xem lịch sử revision và chiến lược cập nhật.", note: "Mặc định: max surge 25% và max unavailable 25%. Với 3 replica, tức là được thêm 1 Pod và không được thiếu Pod nào (surge làm tròn lên, unavailable làm tròn xuống), nên năng lực phục vụ không bao giờ giảm trong lúc rollout." },
            {
              text: "Phát hành một bản hỏng: một image tag không tồn tại.",
              predict: {
                ask: "Người dùng có thấy lỗi trong lúc rollout hỏng này đang diễn ra không?",
                answer: "Không. Một Pod mới được tạo và lỗi ErrImagePull, rồi ImagePullBackOff, nên không bao giờ Ready. Vì max unavailable làm tròn về 0, Deployment không gỡ Pod cũ nào cho tới khi có Pod mới Ready, nên ba Pod nginx:1.27 vẫn phục vụ. rollout status bỏ cuộc sau 60 s; sau progressDeadlineSeconds (mặc định 600 s) Deployment báo ProgressDeadlineExceeded, nhưng không tự rollback."
              }
            },
            { text: "Rollback và xác nhận ReplicaSet nào đang hoạt động lại.", note: "undo khôi phục Pod template trước đó. ReplicaSet của nó vẫn còn nên giữ nguyên (hoặc được scale lại) ở 3, còn cái hỏng về 0. Giữ Deployment này: Lab 3 sẽ dùng." },
            { text: "Thử thay đổi Pod của Deployment thông qua ReplicaSet của nó và xem chuyện gì xảy ra.", note: "Số lượng bật về 3 gần như ngay lập tức: Deployment sở hữu ReplicaSet và ghi đè thay đổi ở lần reconcile kế tiếp. Luôn sửa owner (Deployment), đừng bao giờ sửa object bị sở hữu." }
          ],
          hints: [
            { label: "set image báo không tìm thấy container", body: "Phần trước dấu = là tên container, không phải tên Deployment. Xem tên bằng <code>kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[*].name}'</code>." },
            { label: "Làm cho rollout history dễ đọc", body: "Gắn annotation sau mỗi thay đổi để lịch sử có lý do: <code>kubectl annotate deployment/web kubernetes.io/change-cause='nginx 1.27'</code>. Cờ <code>--record</code> cũ đã bị deprecated." }
          ]
        },
        {
          title: "Service và label: địa chỉ cố định, selector hỏng",
          goal: "Đặt một Service trước các Pod của Lab 2, chứng minh địa chỉ của nó không đổi khi Pod bị thay, rồi cố tình làm hỏng selector và port, và tìm từng lỗi bằng kubectl get endpoints.",
          explore: [
            { text: "Expose Deployment và so sánh Service với các Pod của nó.", note: "Service nhận một ClusterIP không đổi suốt vòng đời của nó. Endpoints liệt kê đúng IP của các Pod Ready mà -o wide hiển thị. kubectl bản mới có thể cảnh báo v1 Endpoints đã deprecated, nên dùng EndpointSlice; để đọc thì <code>kubectl get endpointslices -l kubernetes.io/service-name=web</code> cho ra cùng danh sách." },
            { text: "Gọi Service bằng tên từ một Pod dùng một lần bên trong cluster.", note: "DNS của cluster phân giải <code>web</code> (tên đầy đủ web.default.svc.cluster.local) thành ClusterIP. Bạn sẽ thấy HTML trang chào mừng của nginx." },
            {
              text: "Xoá một Pod, chờ Pod thay thế, rồi so sánh lại.",
              predict: {
                ask: "Thứ nào đã thay đổi: IP của Pod, ClusterIP của Service, danh sách endpoints?",
                answer: "Pod thay thế có IP mới, nên danh sách endpoints tự thay đổi. ClusterIP và tên DNS thì không. Client chỉ nói chuyện với Service, đó là lý do IP của Pod không bao giờ được ghi vào cấu hình."
              }
            },
            {
              text: "Làm hỏng selector bằng một lỗi gõ một chữ rồi gọi Service lần nữa.",
              predict: {
                ask: "Các Pod không bị đụng tới và vẫn khoẻ. Request giờ sẽ ra sao?",
                answer: "Thất bại: endpoints hiện &lt;none&gt;, nên Service không có chỗ để gửi traffic. Tuỳ cấu hình mạng, bạn thấy \"Connection refused\" hoặc timeout. Log của Pod không có gì bất thường, đó là lý do <code>kubectl get endpoints</code> là bước kiểm tra đầu tiên khi Service \"không chạy\"."
              }
            },
            {
              text: "Sửa selector, rồi làm hỏng port thay vào đó và gọi Service lần nữa (cùng lệnh client).",
              predict: {
                ask: "Endpoints đã quay lại, nhưng giờ với port 8081. Request có chạy không?",
                answer: "Không. Selector khớp nên endpoints vẫn được liệt kê, nhưng nginx lắng nghe ở 80 và không ai nhận kết nối ở 8081: connection refused. Endpoints không rỗng mà request vẫn lỗi thì nghĩa là lệch port (targetPort so với port tiến trình thật sự lắng nghe) hoặc app chỉ lắng nghe trên 127.0.0.1."
              },
              note: "Sửa lại bằng cùng lệnh patch với targetPort 80 trước khi sang bước tiếp."
            },
            {
              text: "Đưa một Pod ra khỏi app bằng cách đổi label của nó.",
              predict: {
                ask: "Pod bị đổi label sẽ ra sao, và sẽ có bao nhiêu Pod mang app=web?",
                answer: "Pod vẫn chạy nhưng không còn khớp selector nào. Service bỏ nó khỏi endpoints và ReplicaSet không đếm nó nữa, nên tạo một Pod thay thế: ba Pod app=web cộng một Pod mồ côi mang app=debug. Các team dùng cách này để rút một Pod có vấn đề ra khỏi traffic và debug trực tiếp. Sau đó xoá nó bằng <code>kubectl delete pod -l app=debug</code>."
              }
            },
            {
              text: "Nắm ba loại Service. Bạn vừa dùng ClusterIP; mỗi loại xây trên loại trước (Service LoadBalancer cũng có NodePort và ClusterIP).<table class=\"compare-table\"><thead><tr><th>Loại</th><th>Truy cập được từ</th><th>Dùng khi</th><th>Chi phí / điểm cần lưu ý</th></tr></thead><tbody><tr><td><strong>ClusterIP</strong> (mặc định)</td><td>Chỉ bên trong cluster</td><td>Service gọi service</td><td>Cần port-forward hoặc Ingress để truy cập từ ngoài</td></tr><tr><td><strong>NodePort</strong></td><td>IP của mọi node, trên một port trong khoảng 30000–32767</td><td>Lab, hoặc đứng sau load balancer bên ngoài của bạn</td><td>Lộ node trực tiếp; dải port bất tiện</td></tr><tr><td><strong>LoadBalancer</strong></td><td>Một IP bên ngoài do cloud provider cấp</td><td>Public một service, vd. chính ingress controller</td><td>Mỗi Service một load balancer cloud tính tiền riêng; trên minikube cần <code>minikube tunnel</code></td></tr></tbody></table>",
              note: "Với HTTP, câu trả lời thường gặp là Lab 4: một LoadBalancer đứng trước ingress controller, rồi các rule host/path tới nhiều Service ClusterIP."
            }
          ],
          hints: [
            { label: "Endpoints rỗng dù label trông giống hệt", body: "So chính xác: <code>kubectl get svc web -o jsonpath='{.spec.selector}'</code> và <code>kubectl get pods --show-labels</code>. Mọi cặp trong selector đều phải khớp (là phép AND). Nếu đã khớp, nhiều khả năng Pod chưa Ready: tìm lỗi readiness probe trong <code>kubectl describe pod</code>." },
            { label: "port, targetPort và containerPort", body: "<code>port</code> là port client của Service dùng; <code>targetPort</code> là nơi Service gửi traffic tới trên Pod; <code>containerPort</code> trong Pod spec chủ yếu mang tính mô tả. targetPort phải bằng port mà tiến trình của bạn thật sự lắng nghe." }
          ]
        },
        {
          title: "Ingress: hai path, hai Service",
          goal: "Cài ingress controller trên minikube, định tuyến /foo và /bar trên cùng một host tới hai Service khác nhau, và tái hiện 404, 503 và 502 từ controller.",
          setup: {
            desc: "minikube có sẵn ingress-nginx controller dưới dạng addon. Lệnh dưới đây cài nó vào namespace ingress-nginx và chờ tới khi sẵn sàng.",
            steps: [{}]
          },
          explore: [
            { text: "Tạo hai app nhỏ trả lời bằng chính tên Pod của chúng, mỗi app đứng sau một Service ở port 80.", note: "serve_hostname trả lời mọi request HTTP ở port 9376 bằng hostname của Pod, nên mỗi response cho bạn biết Service nào đã xử lý." },
            { text: "Lưu Ingress này thành <code>ingress.yaml</code>. Nó nói: với host demo.local, path bắt đầu bằng /foo đi tới Service foo, path bắt đầu bằng /bar đi tới Service bar." },
            { text: "Apply rồi port-forward tới controller. Để port-forward chạy và dùng terminal thứ hai từ đây.", note: "Port-forward tới controller chạy như nhau trên mọi hệ điều hành và mọi driver của minikube; <code>minikube tunnel</code> là cách thay thế." },
            {
              text: "Gửi bốn request.",
              predict: {
                ask: "Mỗi request trong bốn request sẽ trả về gì?",
                answer: "/foo trả về tên một Pod foo-… và /bar tên một Pod bar-…. /baz không khớp path nào, còn request cuối mang sai Host (localhost), nên cả hai nhận 404 Not Found do chính ingress controller trả: app không hề thấy chúng. Việc định tuyến dựa trên header Host cộng path, đó là lý do curl gửi -H Host."
              }
            },
            {
              text: "Làm hỏng selector của Service foo rồi gọi /foo lần nữa.",
              predict: {
                ask: "Rule Ingress không đổi. Giờ sẽ nhận mã trạng thái nào?",
                answer: "503 Service Temporarily Unavailable. Rule khớp và Service tồn tại, nhưng nó không có endpoint, nên controller không có gì để proxy tới."
              }
            },
            {
              text: "Khôi phục selector, trỏ targetPort tới một port không ai lắng nghe, rồi gọi /foo lần nữa.",
              predict: {
                ask: "Endpoints đã có lại nhưng trỏ tới port 9999. Controller trả về gì?",
                answer: "502 Bad Gateway: controller kết nối tới PodIP:9999 và bị từ chối. Quy tắc nhớ nhanh ở ingress: 404 = không rule nào khớp, 503 = rule khớp nhưng không có endpoint, 502 = có endpoint nhưng kết nối upstream thất bại, 504 = upstream quá chậm."
              }
            },
            { text: "Sửa lại port, rồi xem controller thực chất là gì.", note: "Object Ingress chỉ là cấu hình; Deployment này mới là proxy đọc nó, và log của nó cho thấy các kết nối upstream bị lỗi ở bước trước. Dự án ingress-nginx của cộng đồng đã ngừng phát triển và không còn nhận bản sửa; dùng cho lab cục bộ thì vẫn ổn. Cluster production mới thường chọn một controller còn được duy trì hoặc Gateway API, và các ý tưởng ở đây (rule → Service, controller riêng) vẫn giữ nguyên." }
          ],
          hints: [
            { label: "Request luôn trả 404", body: "Kiểm tra đã đặt <code>ingressClassName: nginx</code> và class đó tồn tại (<code>kubectl get ingressclass</code>). Mỗi controller chỉ xử lý Ingress thuộc class của nó. Kiểm tra cả header Host: thiếu <code>-H \"Host: demo.local\"</code> thì không rule nào khớp." },
            { label: "Báo 'failed calling webhook' khi apply Ingress", body: "Admission webhook của controller chưa sẵn sàng. Chờ lệnh rollout status ở phần setup chạy xong, rồi apply lại." },
            { label: "serve_hostname không chạy được trên máy bạn", body: "Dùng image test đa năng thay thế: <code>kubectl create deployment foo --image=registry.k8s.io/e2e-test-images/agnhost:2.39 -- /agnhost serve-hostname</code>. Nó cũng trả lời ở port 9376." }
          ]
        },
        {
          title: "ConfigMap, Secret và Namespace",
          goal: "Tạo một namespace, đưa ConfigMap vào Deployment dưới dạng env var, thấy rằng thay đổi cần restart, và giải mã một Secret để chứng minh nó không được encrypt.",
          explore: [
            { text: "Tạo một namespace chứa một ConfigMap và một Secret, rồi thử đọc ConfigMap mà không có -n.", note: "Lệnh cuối lỗi NotFound: thiếu -n là bạn đang ở namespace default. Tên chỉ cần duy nhất trong mỗi namespace, nên team-b có thể có app-config của riêng mình." },
            { text: "Chạy một app nhỏ in GREETING mỗi 5 giây, và đưa ConfigMap vào dưới dạng env var.", note: "set env đã đổi Pod template, nên Deployment rollout Pod mới, và các Pod đó đọc ConfigMap lúc khởi động." },
            {
              text: "Đổi ConfigMap rồi đọc log lần nữa.",
              predict: {
                ask: "ConfigMap giờ là bonjour. Pod đang chạy sẽ in ra gì?",
                answer: "Vẫn là hello. Env var được chép vào container lúc khởi động và sau đó không có gì cập nhật chúng. File mount từ volume ConfigMap được làm mới sau một lúc (trừ khi mount bằng subPath), nhưng app phải đọc lại. Muốn nhận thay đổi của env var thì phải thay Pod."
              }
            },
            { text: "Restart Deployment rồi kiểm tra lại.", note: "rollout restart ghi một annotation thời gian vào Pod template. Đó được tính là thay đổi template, nên bạn có một lần rolling update bình thường với Pod mới in ra bonjour." },
            {
              text: "Đọc ngược lại Secret.",
              predict: {
                ask: "Mật khẩu có được lưu dưới dạng encrypt không?",
                answer: "Không. YAML hiện czNjcjN0, chỉ là base64 của s3cr3t; ai có quyền đọc Secret trong namespace này đều giải mã được. Mặc định Secret cũng được lưu không encrypt trong etcd, trừ khi admin cluster bật encryption at rest. Bảo vệ thật sự là RBAC về việc ai được đọc Secret, encryption at rest, và thường là một secret store bên ngoài (Tuần 13)."
              }
            },
            { text: "Dọn sạch mọi thứ một lần.", note: "Xoá namespace là xoá mọi thứ bên trong. Tiện khi làm lab, nguy hiểm trên production, đó là lý do RBAC thường không cho developer làm việc này." }
          ],
          hints: [
            { label: "Secret nên dùng dạng env var hay file?", body: "Cả hai đều được: <code>env.valueFrom.secretKeyRef</code> hoặc một volume <code>secret</code>. File có thể xoay vòng mà không cần restart (nếu app đọc lại) và khó rò rỉ hơn vào log in ra biến môi trường hoặc vào tiến trình con." }
          ]
        }
      ],
      refs: [
        { desc: "Control loop được giải thích bằng đúng ví dụ máy điều nhiệt dùng trong tuần này." },
        { desc: "ReplicaSet sở hữu và nhận nuôi Pod thế nào, và vì sao thường dùng Deployment thay vào đó." },
        { desc: "Rolling update, maxSurge/maxUnavailable, rollout history và rollback." },
        { desc: "Cú pháp label và selector dạng equality so với set-based." },
        { desc: "Các loại Service, port, EndpointSlice và tên DNS." },
        { desc: "Checklist chính thức từng bước khi một Service không trả lời." },
        { desc: "Rule Ingress, pathType, ingress class, và đường dẫn sang Gateway API." },
        { desc: "Hướng dẫn chính thức dùng addon ingress của minikube như trong Lab 4." },
        { desc: "Các loại Secret, cách sử dụng, và các lưu ý an toàn (encryption at rest, RBAC)." }
      ],
      qa: [
        { q: "Từng bước một, chuyện gì xảy ra giữa lúc kubectl apply một Deployment và lúc có container chạy?", a: "kubectl gửi object tới API server, API server kiểm tra rồi lưu vào etcd. Deployment controller thấy nó và tạo ReplicaSet; ReplicaSet controller tạo các object Pod. Scheduler gán mỗi Pod vào một node đủ năng lực cho request của nó, và kubelet trên node đó pull image, khởi động container rồi báo trạng thái về. Không thành phần nào gọi trực tiếp thành phần khác: tất cả đều theo dõi và cập nhật object qua API server, nhờ vậy bất kỳ thành phần nào khởi động lại cũng không làm hỏng hệ thống." },
        { q: "Level-triggered reconciliation nghĩa là gì, và đánh đổi là gì?", a: "Controller hành động dựa trên trạng thái hiện tại (level), không dựa trên từng sự kiện thay đổi (edge). Mỗi vòng so desired với actual rồi sửa phần chênh lệch, nên sự kiện bị lỡ, controller khởi động lại hay thay đổi tay đều được sửa ở vòng sau. Cái giá là hội tụ dần chứ không tức thì, và hai controller bất đồng về cùng một field sẽ ghi đè nhau mãi thay vì báo lỗi rõ ràng." },
        { q: "Vì sao không nên tạo Pod trực tiếp?", a: "Pod trần không có owner: nếu nó bị xoá, bị evict hay node của nó chết, không ai tạo lại, và bạn không thể cập nhật nó một cách có kiểm soát vì phần lớn spec của Pod là bất biến. Deployment mang lại desired count, tự phục hồi, rolling update và rollback chỉ với vài dòng YAML thêm. Ngoại lệ là các Pod debug dùng một lần (kubectl run --rm -it) và Pod do controller khác quản lý như Job hay StatefulSet." },
        { q: "Rolling update hoạt động thế nào, và maxSurge với maxUnavailable đánh đổi ra sao?", a: "Đổi Pod template khiến Deployment tạo ReplicaSet mới và chuyển replica từ cũ sang mới theo từng bước, chỉ gỡ Pod cũ khi Pod mới đã Ready. maxSurge là số Pod được phép dư so với desired: tốn thêm tài nguyên tạm thời nhưng rollout nhanh hơn. maxUnavailable là số Pod được phép thiếu: tiết kiệm tài nguyên nhưng giảm năng lực phục vụ. Dù chọn thế nào, cả hai phiên bản đều phục vụ traffic trong lúc chồng lấn, nên chúng phải tương thích, kể cả với database schema (Tuần 12)." },
        { q: "kubectl rollout undo hoạt động thế nào, và nó không hoàn tác được gì?", a: "Nó khôi phục Pod template trước đó. ReplicaSet cũ được giữ ở 0 replica, nên nó được scale lên lại trong khi cái hiện tại scale xuống, vì vậy rollback rất nhanh. Nó không hoàn tác bất cứ thứ gì nằm ngoài Pod template: database migration mà phiên bản mới đã chạy, thay đổi ConfigMap hoặc Secret, hay message đã publish. Đó là lý do migration tương thích ngược là một phần của kế hoạch rollback." },
        { q: "Một Service trả connection refused nhưng các Pod trông vẫn khoẻ. Bạn debug thế nào?", a: "Bắt đầu với kubectl get endpoints (hoặc EndpointSlice) của Service. Rỗng nghĩa là selector không khớp Pod Ready nào: so selector với kubectl get pods --show-labels và kiểm tra readiness trong kubectl describe pod. Endpoints không rỗng nghĩa là việc chọn Pod ổn và vấn đề nằm ở port: targetPort của Service so với port tiến trình thật sự lắng nghe, hoặc app chỉ bind vào 127.0.0.1. Gọi Service từ một Pod dùng một lần trong cùng namespace giúp tách lỗi mạng của cluster khỏi port-forward trên laptop." },
        { q: "ClusterIP, NodePort, LoadBalancer hay Ingress: khi nào dùng cái nào?", a: "ClusterIP cho mọi thứ chỉ service khác gọi tới; đây là mặc định và không tốn thêm gì. NodePort mở một port cố định trên mọi node, chủ yếu là khối xây dựng hoặc công cụ cho lab. LoadBalancer cho một Service load balancer cloud và IP bên ngoài riêng: đơn giản, nhưng trả tiền theo từng Service. Ingress đặt một load balancer duy nhất trước ingress controller và định tuyến nhiều host/path HTTP tới nhiều Service ClusterIP, với TLS tập trung một chỗ; cái giá là thêm một thành phần phải vận hành và nâng cấp." },
        { q: "Ingress và ingress controller khác nhau thế nào?", a: "Ingress là một object Kubernetes chứa rule định tuyến: host và path tới một Service và port, cùng cấu hình TLS. Ingress controller là một chương trình riêng chạy trong Pod (ingress-nginx, Traefik, controller của cloud provider) theo dõi các object Ingress và cấu hình một proxy thật. Không có controller thì Ingress không làm gì; có nhiều controller thì ingressClassName quyết định cái nào xử lý." },
        { q: "Secret của Kubernetes có an toàn không?", a: "Tự nó thì không. Giá trị chỉ được mã hoá base64, và etcd lưu chúng không encrypt trừ khi bật encryption at rest; ai có quyền đọc Secret trong namespace đều xem được. Thứ Secret mang lại là một loại object riêng, nên RBAC có thể giới hạn chặt hơn ConfigMap, và giá trị không nằm trong image hay Pod spec. Hệ thống production bổ sung encryption at rest và thường dùng store bên ngoài như Vault hoặc secret manager của cloud." },
        { q: "Vì sao sửa ConfigMap không làm app đang chạy thay đổi?", a: "Env var từ ConfigMap được chép lúc container khởi động và không bao giờ được làm mới. File từ volume ConfigMap được kubelet cập nhật sau một lúc (trừ subPath), nhưng chỉ có ích nếu app đọc lại. Cách làm thường gặp là rollout lại Deployment sau khi đổi cấu hình, bằng kubectl rollout restart hoặc một annotation checksum trong template, để thay đổi cấu hình đi qua cùng quy trình rolling update an toàn như code." },
        { q: "Deployment, StatefulSet, DaemonSet hay Job: chọn thế nào?", a: "Deployment cho các replica stateless, thay thế được cho nhau, như một API Spring Boot. StatefulSet khi mỗi replica cần danh tính cố định và persistent volume riêng, như database hay Kafka broker, đổi lại rollout chậm hơn và theo thứ tự. DaemonSet khi cần đúng một Pod trên mỗi node, như agent thu log hoặc metric. Job hoặc CronJob cho việc chạy tới khi xong, như import batch hay dọn dẹp hằng đêm." }
      ],
      checklist: [
        "Giải thích control loop (API server, etcd, controller, scheduler, kubelet) thành tiếng mà không cần ghi chú",
        "Đã xoá một Pod trần và một Pod do ReplicaSet sở hữu, và giải thích được sự khác nhau",
        "Đã chứng minh sửa template của ReplicaSet không làm thay đổi Pod đang chạy",
        "Đã rolling update, làm hỏng nó bằng image lỗi và sửa bằng kubectl rollout undo",
        "Đã làm hỏng selector và targetPort của Service và tìm ra từng lỗi bằng kubectl get endpoints",
        "Đã định tuyến /foo và /bar qua Ingress và tái hiện được 404, 503 và 502",
        "Đã giải mã một Secret bằng base64 và giải thích được thứ gì thực sự bảo vệ nó"
      ]
    },
    "infra-w10": {
      num: "Tuần 10",
      title: "Kubernetes căn bản",
      diagram: { caption: "Kiến trúc Kubernetes: control plane + worker node", intro: "Trước khi deploy bất cứ thứ gì, bạn cần mô hình tư duy về chính cluster. Kubernetes chia thành control plane (bộ não, quyết định cái gì nên chạy) và worker node (cơ bắp, thực sự chạy nó). Mọi lệnh kubectl đều đi tới API Server trên control plane. Phần còn lại của hệ thống phản ứng bằng cách reconcile trạng thái thực cho khớp với điều bạn khai báo. Mô hình declarative này là khác biệt căn bản so với Docker Compose." },
      subtitle: "Pod, Deployment, Service, kubectl và health probe: nền tảng trước khi tune bất cứ thứ gì trên K8s",
      tagLabels: ["Cloud/K8s", "~10 giờ"],
      objectives: [
        "Giải thích Kubernetes giải quyết được gì mà Docker Compose không làm được",
        "Mô tả vai trò từng thành phần control plane: API Server, etcd, Scheduler, Controller Manager",
        "Nhận diện các workload object cốt lõi: Pod, ReplicaSet, Deployment và quan hệ giữa chúng",
        "Dùng kubectl để deploy, kiểm tra, scale, cập nhật và xoá workload",
        "Viết Deployment YAML với label, biến môi trường và resource request",
        "Expose Deployment bằng Service ClusterIP và truy cập qua port-forwarding",
        "Cấu hình đúng cả ba loại probe (startup, readiness, liveness) cho app Spring Boot",
        "Tái hiện lỗi restart dây chuyền do liveness probe cấu hình sai"
      ],
      story: "Stack Compose của bạn chạy ổn trên một server cho tới khi server đó reboot để vá lỗi và payment API biến mất. Bản release tiếp theo dừng container cũ trước khi container mới sẵn sàng, khách hàng thấy lỗi suốt một phút. Rồi một team thêm health check truy vấn database, và một cú chập database ngắn làm mọi instance restart cùng lúc.",
      intuition: {
        analogy: "Quản lý nhà hàng cầm bảng phân ca. Bảng ghi ba phục vụ trên sàn; ai về thì quản lý gọi người khác. Người đang bận bổ sung đồ thì không được xếp bàn mới (readiness), còn người ngất xỉu thì được thay (liveness).",
        breaks: "Quản lý biết suy xét; Kubernetes chỉ chạy đúng check bạn viết. Liveness probe phụ thuộc database sẽ thay hết các phục vụ khoẻ mạnh chỉ vì bếp đóng cửa. Pod thay thế là object mới với tên và IP mới, và không mang theo thứ gì Pod cũ giữ trong memory hay đĩa cục bộ."
      },
      setup: {
        desc: "Mọi lab K8s từ Tuần 9b tới 13 chạy trên minikube, một cluster Kubernetes một node trên laptop. Cài các công cụ dưới đây một lần là dùng được cho tất cả các tuần đó.",
        steps: [
          { text: "Cài minikube. Cần Docker Desktop đang chạy làm container driver." },
          { text: "Cài kubectl (CLI của K8s)." },
          { text: "Cài Apache Bench, dùng ở Tuần 11 để tạo tải cho HPA." },
          { text: "Khởi động minikube và kiểm tra cluster đã chạy:" },
          { text: "Đóng gói starter app, trỏ Docker vào daemon của minikube và build image bằng Dockerfile Tuần 9. Bắt đầu từ thư mục gốc của repository. Không có lab kit? Chạy các lệnh docker trong project banking-app của bạn." }
        ]
      },
      labs: [
        {
          title: "Deployment đầu tiên: Pod, ReplicaSet và self-healing",
          goal: "Tự viết một Deployment YAML tối giản và apply. Xem K8s tạo gì phía sau, rồi trải nghiệm khả năng self-healing làm K8s khác Docker.",
          explore: [
            { text: "Trước khi viết YAML, đọc tài liệu K8s và trả lời ba câu. Việc này quan trọng vì câu trả lời định hình cả tuần. (1) Pod là gì? Vì sao K8s dùng Pod thay vì chỉ container? (2) ReplicaSet là gì? Vì sao có cả Deployment lẫn ReplicaSet? (3) 'Declarative' trong K8s nghĩa là gì, 'kubectl apply' khác 'docker run' ra sao?", note: "Tài liệu K8s: https://kubernetes.io/docs/concepts/workloads/pods/ và https://kubernetes.io/docs/concepts/workloads/controllers/deployment/ — đọc 15 phút trước khi làm lab." },
            { text: "Viết Deployment YAML tối giản. Dùng imagePullPolicy: Never (vì image nằm cục bộ trong minikube). Chỉ khai báo các field bắt buộc, chưa thêm probe hay resources." },
            { text: "Apply Deployment và theo dõi pod khởi động.", note: "Pod đi qua: Pending (đang được xếp vào node) → ContainerCreating (pull image, start container) → Running. Nếu kẹt ở Pending, xem lý do bằng kubectl describe pod <pod-name>." },
            { text: "Xem K8s đã tạo gì phía sau. Một Deployment tạo ReplicaSet, ReplicaSet tạo Pod.", note: "Deployment quản lý ReplicaSet. ReplicaSet quản lý Pod. Bạn chỉ thao tác với Deployment, phần còn lại tự động." },
            {
              text: "Trải nghiệm self-healing: xoá pod bằng tay và xem K8s thay thế.",
              note: "Đây là giá trị cốt lõi của K8s: bạn khai báo 'tôi muốn 1 replica đang chạy' và K8s liên tục thực thi điều đó. Khi pod bị xoá, ReplicaSet controller thấy số thực tế (0) không khớp số mong muốn (1) và tạo pod mới.",
              predict: { ask: "Bạn xoá pod duy nhất của Deployment. Cái gì quay lại, và có phải đúng pod cũ không?", answer: "Một pod mới với tên và IP khác, do ReplicaSet tạo vì số thực tế thấp hơn số mong muốn. Pod cũ không được restart. Thứ nó giữ trong memory hay filesystem riêng đã mất." }
            },
            { text: "Scale lên và quan sát. Sau đó scale về." }
          ],
          hints: [
            { label: "Pod kẹt ở CrashLoopBackOff", body: "kubectl logs <pod-name>, xem 20 dòng cuối. Nguyên nhân hay gặp: container start nhưng app lỗi (thiếu biến môi trường kết nối DB, sai classpath). App Spring Boot không tới được DB có thể crash khi khởi động. Sửa nhanh cho lab này: thêm spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration để bỏ DB autoconfiguration. Với labs/starter thì không cần: profile mặc định chạy không cần database." }
          ]
        },
        {
          title: "Service: cho app một danh tính mạng ổn định",
          goal: "IP của Pod đổi sau mỗi lần tạo lại. Service cho IP và tên DNS ổn định trong cluster. Viết Service ClusterIP, truy cập qua port-forwarding và hiểu label selector gắn Service với Pod ra sao.",
          explore: [
            { text: "Viết Service YAML. Selector phải khớp label trên Pod (app: banking-app trong Deployment)." },
            { text: "Apply Service và kiểm tra nó đã tìm thấy Pod bằng cách xem Endpoints.", note: "Nếu Endpoints là <none> thì selector của Service không khớp label Pod nào. So 'kubectl get pods --show-labels' với selector trong service.yaml." },
            { text: "Dùng port-forwarding để truy cập Service từ laptop." },
            { text: "Hiểu ba loại Service. Với mỗi loại, trả lời: trong nền tảng ngân hàng khi nào dùng? (a) ClusterIP: chỉ nội bộ (mặc định). (b) NodePort: mở một port trên IP của mọi node. (c) LoadBalancer: cấp load balancer của cloud (AWS ELB, GCP LB). Trên minikube, chạy minikube tunnel để mô phỏng LoadBalancer.", note: "Trong Backbase production: ClusterIP dùng giữa các microservice (nội bộ). LoadBalancer hoặc Ingress dùng cho traffic bên ngoài. NodePort hiếm khi dùng trực tiếp, nó là cơ chế nền của LoadBalancer." }
          ]
        },
        {
          title: "Health probe: startup, readiness, liveness",
          goal: "Lab này là điều kiện cho Tuần 10A. Cấu hình đúng cả ba loại probe, rồi cố tình để liveness kiểm tra database. Xem lỗi restart dây chuyền đánh sập cả app khi không tới được DB.",
          explore: [
            { text: "Cho pod một database để mà mất: chạy Postgres trong cluster dưới tên postgres-svc, rồi thêm các biến môi trường sau vào container spec và apply.", note: "Biến môi trường cho container app: SPRING_PROFILES_ACTIVE=db, SPRING_LIQUIBASE_ENABLED=\"false\" (precondition Liquibase của starter dừng lại khi database rỗng) và SPRING_DATASOURCE_URL=jdbc:postgresql://postgres-svc:5432/postgres. User và password lấy từ profile db của starter; nếu dùng app của bạn thì đặt thêm. YAML đầy đủ ở phần lời giải bên dưới." },
            { text: "Thêm startup probe vào Deployment. Spring Boot có thể mất 30–60 giây để khởi động (load context, chạy Liquibase, lập pool). Startup probe cho nó thời gian mà không kích hoạt lỗi liveness trong lúc khởi động.", note: "Startup probe tạm tắt liveness probe cho tới lần thành công đầu tiên. Nhờ vậy K8s không kill container vì 'không alive' khi khởi động lần đầu chậm." },
            { text: "Thêm readiness probe. Readiness quyết định pod có nhận traffic không, KHÔNG phải có restart không. Readiness lỗi thì pod bị gỡ khỏi endpoints của Service (không có traffic) nhưng K8s không restart.", note: "Apply deployment.yaml mới, rồi tắt database: kubectl scale deployment postgres --replicas=0. Xem trạng thái pod. Nó phải chuyển NotReady nhưng KHÔNG restart: app vẫn chạy, chỉ là chưa đủ khoẻ để nhận traffic. Khôi phục bằng --replicas=1 trước bước kế." },
            { text: "Thêm liveness probe. Liveness chỉ nên kiểm tra process JVM còn phản hồi, KHÔNG kiểm tra DB tới được. Spring Boot Actuator có endpoint riêng /actuator/health/liveness cho việc này.", note: "Spring Boot Actuator tách liveness (/actuator/health/liveness) khỏi readiness (/actuator/health/readiness) chính vì lý do này. Thêm vào application.yml: management.health.livenessstate.enabled: true và management.health.readinessstate.enabled: true" },
            {
              text: "Tái hiện lỗi restart dây chuyền. Đổi path của liveness probe thành /actuator/health (gồm cả health của DB). Tắt database. Xem chuyện gì xảy ra.",
              note: "DB sập → liveness gọi /actuator/health → health check DB lỗi → probe trả 503 → K8s restart pod → pod mới khởi động, mà DB vẫn sập → liveness lại lỗi → restart tiếp. Mọi replica đều vào vòng này. Kể cả khi DB hồi phục, pod mới cần thời gian kết nối lại, kéo dài sự cố. Đây là kiểu incident production có thật. Xong thì chạy kubectl scale deployment postgres --replicas=1 và trả lại path liveness.",
              predict: { ask: "Liveness giờ gồm cả check database và database sập. Các replica sẽ ra sao, và restart có giúp không?", answer: "Sau failureThreshold lần lỗi liên tiếp, mỗi container bị restart, và vì dùng chung database nên chúng bị gần như cùng lúc. Restart không giúp được vì lỗi nằm ngoài pod; restart lặp lại dẫn tới CrashLoopBackOff với độ trễ tăng dần." }
            }
          ],
          hints: [
            { label: "Deployment YAML đầy đủ với ba probe", body: "Dùng cả startupProbe + readinessProbe + livenessProbe. Startup probe chạy trước: qua rồi thì liveness và readiness tiếp quản. Nếu startup hết hạn (failureThreshold × periodSeconds), K8s restart container. Sau đó liveness chạy mỗi periodSeconds: ba lần lỗi liên tiếp thì restart. Readiness cũng chạy mỗi periodSeconds: lỗi thì gỡ khỏi endpoints của Service chứ không restart." }
          ]
        }
      ],
      refs: [
        { desc: "Hướng dẫn chính thức về rollout, scaling và rollback. Đọc mục Updating a Deployment và Rolling Back a Deployment." },
        { desc: "Mọi loại probe kèm ví dụ. Mục HTTP probe sát nhất với service Spring Boot." },
        { desc: "Spring Boot tách trạng thái liveness và readiness bên trong thế nào. Nên đọc trước khi cấu hình probe." },
        { desc: "Cài đặt và các lệnh minikube thường dùng." }
      ],
      qa: [
        { q: "Kubernetes cho bạn gì mà Docker Compose không có?", a: "Reconcile liên tục trên nhiều node: xếp lại sau khi node hỏng, rolling update, rollback và địa chỉ Service ổn định. Compose đơn giản hơn nhiều và đủ cho dev cục bộ hoặc một host nhỏ. Cái giá của Kubernetes là độ phức tạp vận hành và rất nhiều cấu hình." },
        { q: "Pod, ReplicaSet, Deployment liên hệ thế nào?", a: "Pod chạy container, ReplicaSet giữ đủ số Pod khớp selector, Deployment quản lý các ReplicaSet để rolling update và rollback. Thường bạn chỉ sửa Deployment. Pod trần ổn cho phiên debug dùng xong bỏ, nhưng không được tạo lại khi bị xoá hoặc node hỏng." },
        { q: "Readiness probe khác liveness probe ra sao?", a: "Readiness lỗi thì gỡ Pod khỏi endpoints của Service mà không restart; liveness lỗi thì restart container. Dùng readiness cho việc tạm thời không phục vụ được, liveness chỉ cho trạng thái mà restart sửa được. Liveness quá gắt có thể biến chậm thành sập." },
        { q: "Vì sao liveness không nên kiểm tra database?", a: "Restart không sửa được dependency bên ngoài, nên mọi replica restart cùng lúc, mất cache đã ấm và đồng loạt kết nối lại khi database trở lại. Liveness chỉ nên nói về chính process. Đưa database vào readiness cũng là đánh đổi: database sập thì mọi Pod rời Service, caller không nhận được phản hồi nào từ app thay vì một lỗi có kiểm soát." },
        { q: "Vì sao dùng startup probe thay vì initialDelaySeconds thật lớn?", a: "Startup probe giữ liveness và readiness lại cho tới khi thành công một lần, nên khởi động chậm được dung thứ mà lỗi về sau vẫn được phát hiện nhanh. Delay dài là con số đoán cố định: ngắn quá thì restart liên tục, dài quá thì lần start nào cũng phí thời gian." }
      ],
      checklist: [
        "Đã giải thích khác biệt giữa Pod, ReplicaSet và Deployment không cần nhìn tài liệu",
        "Đã apply Deployment YAML và tìm thấy ReplicaSet nó tạo ra",
        "Đã xoá một pod và xác nhận K8s tạo pod thay thế ngay",
        "Đã tạo Service với selector đúng và kiểm tra Endpoints liệt kê IP của Pod",
        "Đã cấu hình đúng cả ba loại probe trong Deployment YAML",
        "Đã tái hiện lỗi restart dây chuyền do liveness + DB và giải thích được vì sao"
      ]
    },
    "infra-w11": {
      num: "Tuần 11",
      title: "Resources, QoS & Autoscaling trên K8s",
      diagram: { caption: "Các loại probe của K8s: nền tảng cấu hình ở Tuần 10, ảnh hưởng trực tiếp tới hành vi resource", intro: "Ba loại probe ở Tuần 10 tương tác trực tiếp với cấu hình resource và autoscaling. Liveness probe có timeout ngắn hơn GC pause sẽ restart pod khoẻ mạnh. Readiness probe chậm làm pod mới scale ra phục vụ traffic muộn. Sơ đồ dưới để tham khảo: hãy chắc bạn hiểu hành động khi lỗi của từng probe trước khi sang định cỡ resource và HPA." },
      subtitle: "Định cỡ service đúng, chẩn đoán OOMKill và cấu hình HPA, dựa trên nền probe của Tuần 10",
      tagLabels: ["Cloud/K8s", "~10 giờ"],
      objectives: [
        "Chẩn đoán OOMKill do memory limit sai và tính đúng ngân sách memory của JVM",
        "Hiểu requests so với limits và vì sao QoS Guaranteed quan trọng trong ngân hàng production",
        "Cấu hình HPA và quan sát pod tự scale khi có tải",
        "Hiểu vì sao HPA theo CPU là sai với service thiên về I/O"
      ],
      story: "Một service restart vài lần mỗi ngày, log đứt giữa câu: không exception, không thông báo shutdown. Có người tăng heap, tình hình tệ hơn. Vài tuần sau một chiến dịch làm traffic tăng gấp ba; autoscaler nhìn CPU, thấy 15 phần trăm trong khi mọi request đang chờ kết nối database, và không thêm gì cả.",
      intuition: {
        analogy: "Requests là chỗ ngồi bạn đặt trước trên tàu; limits là cỡ hành lý mà soát vé bắt buộc. Scheduler xếp chỗ theo vé đặt, không theo thứ bạn thực sự mang. Autoscaling là nối thêm toa khi đồng hồ bạn chọn báo tàu đang đông.",
        breaks: "Soát vé còn nhắc nhở trước; kernel thì không: vượt memory limit là process bị kill. Vượt CPU limit chỉ bị throttle, nên hai loại limit hỏng rất khác nhau. Và thêm toa không giúp gì nếu nút cổ chai là đường ray đơn, ví dụ database có số kết nối cố định."
      },
      setup: {
        desc: "Khởi động minikube với addon metrics-server (HPA cần), rồi build hai phiên bản image để thử rolling upgrade.",
        steps: [
          {},
          { text: "Build image v1 và v2 bằng Dockerfile Tuần 9. Bắt đầu từ thư mục gốc của repository. Không có lab kit? Chạy cùng các lệnh docker trong project banking-app của bạn." },
          { text: "Sửa một chút (ví dụ một dòng log), package lại rồi build v2:" }
        ]
      },
      labs: [
        {
          title: "Định cỡ resource: OOMKill, requests và limits, QoS class",
          goal: "Cấu hình memory sai là một trong những lỗi hay gặp nhất của platform team. Pod restart khó hiểu, log không có gì. Nguyên nhân là OOMKill: kernel âm thầm kill process khi vượt memory limit. Học cách tái hiện, chẩn đoán và đặt limit đúng.",
          explore: [
            {
              text: "Dùng Deployment YAML ở Tuần 10 Lab 3. Sửa mục resources để đặt memory limit cố ý quá nhỏ. Apply và xem chuyện gì xảy ra.",
              note: "Pod khởi động rồi bị kill ngay sau đó với exit code 137. Mã đó nghĩa là OOMKill: chính Linux kernel kill process, không phải K8s.",
              predict: { ask: "Với limit 128Mi, khi container chết thì log ứng dụng cho thấy gì?", answer: "Thường không có gì về nguyên nhân: kernel gửi SIGKILL nên log chỉ đứt ngang. Bằng chứng nằm ở trạng thái Pod (OOMKilled, exit code 137)." }
            },
            { text: "Tìm bằng chứng OOMKill trong phần describe của pod.", note: "OOMKill im lặng trong log ứng dụng vì process không kịp ghi gì. kubectl describe là nơi duy nhất để thấy." },
            { text: "Tính memory limit đúng cho app. Heap không phải thứ duy nhất tốn memory.", note: "Với MaxRAMPercentage=75 và limit 512 MB, riêng heap đã là 384 MB, chỉ còn 128 MB cho Metaspace, thread và buffer. Quá chật với đa số service Spring Boot. Điểm bắt đầu an toàn hơn: limit 768 MB. Kiểm tra mức dùng thật bằng: kubectl top pod" },
            { text: "Hiểu QoS class. Đặt requests = limits và xem QoS class được gán.", note: "Cho production: luôn Guaranteed (requests = limits). K8s evict BestEffort trước, rồi Burstable, rồi Guaranteed." },
            { text: "Nối cấu hình GC với memory limit. Với limit 512 MB và MaxRAMPercentage=75, một lần Full GC đóng băng mọi thread JVM kể cả HTTP server. Nếu timeoutSeconds của liveness probe ngắn hơn thời gian Full GC, K8s kill một pod khoẻ mạnh. Sửa thế nào?", note: "Hai cách: (1) Đặt timeoutSeconds của liveness ít nhất gấp 2 lần GC pause xấu nhất, xem GC log từ Tuần 5. (2) Chuyển sang ZGC, pause dưới mili giây nên không đóng băng HTTP server đủ lâu để probe fail." }
          ],
          hints: [
            { label: "Công thức memory limit cho service Spring Boot", body: "Bắt đầu với: limit = (heap mong muốn / 0.75). Heap 512 MB: limit = 682 MB, làm tròn 768 MB. Sau đó kiểm chứng bằng kubectl top pod khi có tải; nếu mức dùng gần chạm limit thì tăng. Đừng đặt dưới 384 MB cho service Spring Boot có Hibernate và connection pool." }
          ]
        },
        {
          title: "HPA: horizontal pod autoscaling",
          goal: "Platform team cấu hình HPA cho service cần scale theo tải. Hiểu cơ chế, nên dùng metric nào, và các bẫy riêng của JVM khiến HPA theo CPU ngây thơ trở nên nguy hiểm.",
          explore: [
            { text: "Tạo HPA nhắm mức CPU 50%. Expose service ra ngoài rồi tạo tải.", note: "Ở terminal khác, chạy trình tạo tải bên dưới. Theo dõi cột TARGETS: khi mức hiện tại vượt 50%, HPA thêm pod." },
            {
              text: "Quan sát scale-down. Sau khi dừng tải, bao lâu thì pod scale về? Vì sao có độ trễ?",
              note: "Stabilisation window mặc định khi scale-down là 300 giây (5 phút). Nó chống thrashing: nếu tải chỉ là một đợt ngắn, bạn không muốn scale xuống rồi lại scale lên ngay.",
              predict: { ask: "Tải dừng hẳn. Các pod thừa có biến mất sau vài giây không?", answer: "Không. Scale-down chờ stabilisation window, mặc định 300 giây, cộng thêm độ trễ của metric. Scale-up được thiết kế phản ứng nhanh hơn nhiều." }
            },
            { text: "Hiểu vì sao CPU thường là metric sai với service nặng database. Service đang chờ kết nối DB hay Kafka gần như không tốn CPU nhưng đã bão hoà. Tìm hiểu KEDA (Kubernetes Event-driven Autoscaling): scale theo custom metric như hikaricp_connections_pending hay kafka_consumer_lag.", note: "Với payment service ngân hàng thiên về I/O, target HPA tốt hơn là độ sâu hàng đợi HTTP, số kết nối đang chờ trong DB pool hoặc Kafka consumer lag. Việc của backend engineer: expose đúng metric Micrometer để platform team cấu hình rule scale." },
            { text: "Nối HPA với readiness probe. Pod mới do HPA tạo chưa nhận traffic cho tới khi readiness probe qua. Xác nhận điều đó: khi đang scale-up, kiểm tra pod mới có nhận request trước khi Ready không.", note: "Endpoint chỉ xuất hiện trong Service khi readiness probe đã qua. Readiness chậm làm pod mới đến giúp muộn, có thể khiến HPA scale thêm nữa trong lúc chờ." }
          ],
          hints: [
            { label: "HPA và JVM warm-up", body: "Service JVM có giai đoạn warm-up: JIT biên dịch, cache đầy dần, connection pool được lập. Trong 30–60 giây đầu, pod mới gánh được ít tải hơn pod đã ấm. Giảm thiểu: thêm preStop hook sleep (3–5s) để kết nối rút dần khi scale-down, và chỉnh minReplicas để luôn có pod ấm." }
          ]
        }
      ],
      refs: [
        { desc: "Hướng dẫn chính thức về requests, limits và QoS class. Đọc kỹ mục QoS." },
        { desc: "Cấu hình HPA, metric và hành vi scale." },
        { desc: "Scale theo custom metric như Kafka lag hay độ sâu hàng đợi HTTP. Công cụ phù hợp cho service ngân hàng thiên về I/O." }
      ],
      qa: [
        { q: "Requests khác limits thế nào?", a: "Requests là phần scheduler giữ chỗ trên node; limits là trần được thực thi lúc chạy. Vượt memory limit thì container bị OOM-kill, vượt CPU limit thì bị throttle. Request thấp xếp node dày nhưng dễ tranh chấp và bị evict; request cao an toàn nhưng trả tiền cho công suất để không." },
        { q: "QoS Guaranteed có luôn đúng không?", a: "Guaranteed (requests bằng limits cho CPU và memory ở mọi container) cho hành vi dễ đoán nhất và Pod nằm trong nhóm bị evict sau cùng. Cái giá là không burst được và giữ chỗ nhiều hơn. Nhiều team đặt memory request bằng limit còn CPU nới lỏng hơn, khi đó Pod là Burstable." },
        { q: "Nhận ra OOMKill bằng cách nào?", a: "kubectl describe pod cho thấy Last State Terminated với reason OOMKilled và exit code 137. Log ứng dụng thường không nói gì vì process nhận SIGKILL. Java OutOfMemoryError thì khác: chính JVM báo heap hoặc vùng khác đã đầy." },
        { q: "Vì sao HPA theo CPU có thể thất bại với service Java?", a: "Service thiên về I/O bão hoà ở kết nối hoặc thread trong khi CPU vẫn thấp, nên không scale. Lúc khởi động, JIT có thể đẩy CPU vọt lên và đánh lừa theo chiều ngược lại. Custom metric như độ sâu hàng đợi hay consumer lag bám tải tốt hơn nhưng cần duy trì một pipeline metric." },
        { q: "Vì sao HPA scale-down chậm?", a: "Mặc định nó dùng stabilisation window 300 giây cho scale-down, lấy khuyến nghị cao nhất trong cửa sổ đó. Việc này tránh dao động khi tải giật cục. Đổi lại bạn trả tiền cho Pod thừa thêm vài phút." }
      ],
      checklist: [
        "Đã tái hiện OOMKill và tìm thấy exit code 137 trong kubectl describe pod",
        "Đã tính memory limit đúng theo công thức heap + Metaspace + thread + buffer",
        "Hiểu vì sao QoS Guaranteed (requests = limits) phù hợp cho service production",
        "Đã giải thích tương tác giữa GC pause và liveness probe cùng cách sửa",
        "Đã cấu hình HPA và xem pod scale lên khi có tải",
        "Đã giải thích vì sao CPU là sai với service phụ thuộc DB và KEDA giải quyết gì"
      ]
    },
    "infra-w12": {
      num: "Tuần 12",
      title: "Chiến lược deploy & DB migration",
      subtitle: "Rolling, blue-green, canary và loại database migration nào mỗi chiến lược chịu được an toàn",
      tagLabels: ["Cloud/K8s", "~6 giờ"],
      objectives: [
        "Giải thích rolling, blue-green, canary và đánh đổi của từng cái",
        "Hiểu vì sao rolling deployment ràng buộc loại DB migration được phép chạy",
        "Áp dụng pattern expand-contract để đổi tên cột an toàn trên hệ thống đang chạy",
        "Phân loại migration (thêm cột, đổi tên, drop) là an toàn với rolling hay phải làm cách khác",
        "Mô phỏng blue-green bằng label slot và đổi selector của Service"
      ],
      story: "Một bản release đổi tên một cột. Trong lúc rolling update, pod cũ vẫn đang phục vụ và mọi query của chúng đều lỗi cho tới khi pod cũ cuối cùng được thay. Team rollback, nhưng migration đã chạy rồi, nên giờ mọi pod đều lỗi.",
      intuition: {
        analogy: "Thay một cây cầu đang có xe chạy. Rolling thay từng tấm ván, blue-green xây cầu thứ hai rồi xoay biển chỉ đường, canary cho vài xe đi thử cầu mới trước. Database là bờ sông mà cả hai cầu đứng trên đó.",
        breaks: "Hai cây cầu có thể độc lập; blue và green thường dùng chung một database, nên thay đổi schema chạm cả hai cùng lúc. Xoay biển về chỗ cũ khôi phục code, chứ không khôi phục dữ liệu hay schema mà bản mới đã đổi."
      },
      labs: [
        {
          title: "Chiến lược deploy và DB migration",
          goal: "Có ba chiến lược deploy. Lựa chọn của bạn giới hạn migration nào chạy được an toàn. Hiểu điều này là tối quan trọng với platform team: chọn sai là có incident production.",
          explore: [
            {
              text: "Deploy V1 trước (dùng Deployment YAML ở Tuần 10 Lab 3 với image: my-banking-app:v1), rồi rolling update lên V2 và quan sát khoảng chồng lấn.",
              note: "Trong khoảng chồng lấn, một số request tới V1, một số tới V2. Cả hai dùng chung database. Migration mà V2 chạy lúc khởi động không được làm hỏng query SQL của V1.",
              predict: { ask: "Trong lúc rolling update, một người dùng có thể nhận phản hồi V1 rồi tới V2 không?", answer: "Có. Pod Ready của cả hai phiên bản nằm sau cùng một Service cho tới khi rollout xong, nên các request liên tiếp có thể rơi vào phiên bản khác nhau. API và schema phải chịu được điều đó." }
            },
            { text: "Tìm hiểu pattern expand-contract (còn gọi là parallel change). Đây là cách an toàn duy nhất để đổi tên cột hay đổi kiểu trong hệ thống dùng rolling deployment. Vạch ra ba pha để đổi tên cột 'txn_status' thành 'status'.", note: "Ba pha bảo đảm không lúc nào code đang chạy tham chiếu tới cột không tồn tại, kể cả khi V1 và V2 cùng sống trong lúc rolling. Pha 1 (expand): thêm cột mới 'status', V2 ghi cả hai. Pha 2 (contract, khi V1 đã hết): migrate dữ liệu, drop cột cũ 'txn_status'." },
            {
              text: "Mô phỏng blue-green bằng hai Deployment có label slot. Selector của Service quyết định bên nào nhận traffic. Copy deployment.yaml của Tuần 10 thành deployment-blue.yaml và deployment-green.yaml. Mỗi file có metadata.name riêng (banking-app-blue, banking-app-green), thêm slot: blue hoặc green vào cả selector.matchLabels lẫn label của template, dùng image v1 cho blue và v2 cho green.",
              note: "Blue-green không chồng lấn traffic người dùng, nhưng hai slot thường dùng chung một database, nên migration phá huỷ vẫn làm hỏng blue khi nó đang phục vụ và làm mất đường rollback. Giữ migration tương thích ngược (expand-contract). Rollback = patch selector về blue.",
              predict: { ask: "Bạn chuyển selector từ blue sang green. Các pod blue ra sao?", answer: "Không sao cả: chúng vẫn chạy, chỉ rời khỏi endpoints của Service. Vì thế chuyển lại rất nhanh. Request và kết nối đã mở tới blue vẫn có thể hoàn tất hoặc còn nằm lại ở đó." }
            },
            { text: "Với mỗi loại migration sau, quyết định: rolling hay blue-green? Giải thích lý do từng cái. (a) Thêm cột nullable. (b) Đổi tên cột. (c) Đổi kiểu cột từ VARCHAR sang TEXT. (d) Thêm index (CREATE INDEX CONCURRENTLY). (e) Drop bảng.", note: "Đáp án: (a) Rolling: chỉ thêm, V1 bỏ qua cột mới. (b) Expand-contract: V1 hỏng nếu query tên cũ sau khi đổi; riêng blue-green không giúp được khi dùng chung database. (c) Tuỳ DB: trong Postgres, VARCHAR sang TEXT là thay đổi tương thích kiểu và có thể an toàn với rolling. (d) Rolling: CONCURRENTLY không lock bảng chặn ghi. (e) Chỉ ở bước contract: drop ở release sau, khi không còn phiên bản đang chạy hay phiên bản để rollback nào dùng nó." }
          ],
          hints: [
            { label: "Liquibase và rolling deploy", body: "Liquibase lấy lock trong bảng DATABASECHANGELOCK trước khi chạy migration. Khi rolling deploy, nhiều pod khởi động cùng lúc và đều thử chạy Liquibase. Chỉ một pod lấy được lock và chạy. Các pod khác chờ, thấy migration đã áp dụng thì bỏ qua. An toàn, nhưng nghĩa là pod đầu tiên chạy migration trước khi các pod còn lại sẵn sàng, tức migration đã có hiệu lực trước khi rollout xong. Thiết kế migration cho phù hợp." }
          ]
        }
      ],
      refs: [
        { desc: "Tài liệu chuẩn mực về thay đổi schema an toàn trong hệ thống rolling deploy đang chạy." },
        { desc: "Bài gốc định nghĩa blue-green. Ngắn và chính xác." }
      ],
      qa: [
        { q: "Rolling, blue-green, canary: chọn thế nào?", a: "Rolling là mặc định rẻ nhưng chạy hai phiên bản song song trong lúc cập nhật. Blue-green chuyển toàn bộ traffic một lần và quay lại nhanh, đổi lại tốn gấp đôi capacity. Canary giới hạn phạm vi ảnh hưởng vào một phần nhỏ traffic nhưng cần chia traffic và metric tốt để đánh giá." },
        { q: "Vì sao rolling deployment ràng buộc migration?", a: "Code cũ và mới dùng cùng một schema cùng lúc, nên mọi thay đổi phải chạy được với cả hai. Thay đổi kiểu thêm vào thường đạt; đổi tên và drop thì chưa cho tới khi không còn gì dùng cấu trúc cũ." },
        { q: "Expand-contract là gì?", a: "Trước hết thêm cấu trúc mới mà vẫn giữ cái cũ, rồi chuyển code và dữ liệu sang, và chỉ xoá cái cũ khi không phiên bản đang chạy hay để rollback nào cần. Bạn được an toàn và có đường rollback, trả bằng nhiều lần release và sự trùng lặp tạm thời." },
        { q: "Blue-green có làm migration phá huỷ trở nên an toàn không?", a: "Không, nếu dùng chung database: drop hay đổi tên làm hỏng bên nào còn dùng cấu trúc cũ, kể cả đích rollback. Vẫn cần expand-contract hoặc một khung bảo trì. Database tách riêng tránh được việc dùng chung nhưng sinh ra bài toán đồng bộ dữ liệu." },
        { q: "Có nên chạy migration lúc ứng dụng khởi động không?", a: "Đơn giản và lock của Liquibase ngăn chạy đồng thời, nhưng migration dài làm khởi động chậm, có thể làm probe fail và gắn thay đổi schema vào việc restart pod. Một job riêng trước rollout kiểm soát tốt hơn, đổi lại thêm một bước pipeline." }
      ],
      checklist: [
        "Đã quan sát khoảng chồng lấn khi rolling deploy bằng kubectl get pods -w",
        "Đã áp dụng expand-contract cho tình huống đổi tên cột",
        "Đã mô phỏng blue-green với label slot và đổi selector của Service một cách atomic",
        "Đã phân loại đúng 5 loại migration theo mức an toàn khi deploy"
      ]
    },
    "infra-w13": {
      num: "Tuần 13",
      title: "GitOps, khái niệm CI/CD & GC trong production",
      subtitle: "Hiểu pipeline deploy mà ngân hàng bạn dùng (Jenkins, ArgoCD, Helm) và cách tune GC cho service chạy trong container",
      tagLabels: ["Cloud/K8s", "~6 giờ · Tuỳ chọn"],
      objectives: [
        "Lần theo toàn bộ luồng deploy từ lúc push code tới pod đang chạy ở ngân hàng bạn",
        "Giải thích vì sao image tag :latest phá vỡ GitOps và nên dùng gì thay thế",
        "Hiểu vì sao rollback bằng ArgoCD không hoàn tác migration của Liquibase",
        "Nối lựa chọn thuật toán GC (ZGC hay G1GC) với cấu hình probe của Kubernetes",
        "Biết platform team đặt những JVM flag nào trong env của Kubernetes",
        "Bootstrap Argo CD theo app-of-apps, rồi quan sát sync, drift và self-heal trên cluster cục bộ",
        "Rollback theo kiểu GitOps bằng git revert và giải thích secret nằm ở đâu khi mọi thứ đều trong Git"
      ],
      story: "Lúc 23:00 một hotfix được đẩy bằng helm upgrade từ laptop của ai đó. Hai tuần sau, một lần chạy pipeline bình thường deploy từ Git và âm thầm xoá mất hotfix, vì Git chưa bao giờ có nó. Khi review incident, không ai nói được production đang chạy cái gì hay ai đã đổi. GitOps giải quyết bằng cách lấy Git repository làm nguồn desired state duy nhất và chạy một agent trong cluster giữ trạng thái sống khớp với nó.",
      intuition: {
        analogy: "Git repo là bản vẽ của kiến trúc sư, Argo CD là thanh tra xây dựng ghé vài phút một lần. Nếu công trình khác bản vẽ, thanh tra báo cáo và, nếu bạn cho phép, xây lại phần đó cho khớp. Muốn thay đổi? Sửa bản vẽ, đừng đập tường. Vẫn là control loop của Tuần 9b, với Git là nơi ghi desired state.",
        breaks: "Không phải gì cũng vẽ được: secret không thể nằm dạng plain text trong Git, dữ liệu trong database không declarative, và có field thuộc quyền một controller (số replica của HPA) phải loại khỏi phép so sánh. Thanh tra cũng chỉ kiểm tra công trình khớp bản vẽ, không kiểm tra nó hoạt động: app có thể Synced mà vẫn hỏng."
      },
      terms: [
        { def: "Mô hình vận hành: desired state của cluster nằm trong Git, thay đổi đi qua commit và pull request, một agent áp dụng và liên tục so sánh. Lịch sử Git trở thành audit log và cơ chế rollback." },
        { def: "Custom resource của Argo CD, nghĩa là \"lấy path X của repo Y ở revision Z và giữ nó được áp dụng vào cluster C, namespace N\"." },
        { def: "Sync status trả lời \"thực tế có bằng Git không?\" (Synced / OutOfSync). Health trả lời \"nó có chạy được không?\" (Healthy / Progressing / Degraded). Hai thứ độc lập." },
        { def: "Drift là mọi thay đổi trên cluster không có trong Git (kubectl edit, kubectl scale). Bật selfHeal thì Argo CD áp lại Git khi phát hiện drift; không bật thì chỉ báo cáo." },
        { def: "Một Application gốc có path chứa các manifest Application khác. Bootstrap một môi trường trở thành: cài Argo CD, apply một Application gốc. ApplicationSet là phương án dùng template." },
        { def: "Push: CI giữ credential của cluster và chạy kubectl hoặc helm. Pull: agent trong cluster tự lấy từ Git; credential ở lại bên trong và drift được phát hiện liên tục." },
        { def: "Các cách giữ secret khỏi Git dạng thô. Sealed Secrets lưu giá trị đã mã hoá mà chỉ controller trong cluster giải được; External Secrets Operator lưu tham chiếu và kéo giá trị từ Vault hoặc secret manager của cloud." }
      ],
      labs: [
        {
          title: "Mô hình tư duy GitOps: Jenkins → ArgoCD → Helm",
          goal: "Ở production bạn không chạy helm install, ArgoCD làm việc đó. Hiểu mô hình này sẽ đổi cách bạn nghĩ về deploy: một PR vào values file chính là một lần deploy production.",
          explore: [
            { text: "Lần theo toàn bộ pipeline deploy của ngân hàng bạn. Gắn mỗi bước với người sở hữu.", note: "Điểm mấu chốt: bạn sở hữu code và test. Pipeline, image registry và việc sync cluster thuộc người khác. Sản phẩm deploy của bạn là một PR vào values file." },
            { text: "Hiểu vì sao :latest nguy hiểm trong pipeline GitOps.", note: "Nếu image gắn tag :latest: (1) Mất khả năng truy vết phiên bản code đang chạy ở production. (2) Nếu ArgoCD bật auto-sync, mỗi lần push image kích hoạt deploy mà không ai thấy gì đã đổi. (3) Rollback vô nghĩa vì :latest luôn trỏ image mới nhất. Luôn tag bằng commit SHA hoặc semantic version." },
            { text: "Hiểu giới hạn của rollback bằng ArgoCD. ArgoCD có thể đưa Helm release về trạng thái values file trước đó (image tag cũ). Điều nó không làm được: hoàn tác migration Liquibase đã chạy trên pod mới.", note: "Nếu pod V2 chạy migration thêm cột NOT NULL không có default rồi bạn rollback về V1 bằng ArgoCD, code V1 có thể lỗi vì không xử lý cột mới. Cách phục hồi an toàn nhất: fix forward bằng hotfix V3 thay vì rollback. Vì thế migration tương thích ngược (expand-contract) không phải tuỳ chọn, đó chính là kế hoạch rollback của bạn." },
            { text: "Thực hành tuỳ chọn: nếu có quyền vào ArgoCD của ngân hàng (hỏi team), mở application của môi trường non-production. Tìm: Git repo nó theo dõi, values file nó dùng, sync status hiện tại và lịch sử revision. Không thay đổi gì, chỉ đọc.", note: "Bước này tuỳ chọn và phụ thuộc quyền truy cập. Mục tiêu là nối mô hình tư duy với hệ thống thật bạn sẽ làm việc." }
          ],
          hints: [
            { label: "Sync policy của ArgoCD", body: "Auto-sync: ArgoCD áp dụng mọi thay đổi Git ngay, dùng cho dev/staging. Manual sync: con người duyệt sync trên UI ArgoCD, dùng cho production ở đa số ngân hàng. Ngân hàng bạn nhiều khả năng dùng manual sync cho deploy Backbase production: PR vào values file cần được duyệt trước khi ArgoCD áp dụng." }
          ]
        },
        {
          title: "Cấu hình JVM và GC trong bối cảnh Kubernetes",
          goal: "Platform team sở hữu các JVM flag đặt trong biến môi trường K8s. Hiểu flag nào quan trọng, vì sao đặt như vậy, và lựa chọn GC ảnh hưởng tới phần còn lại của cấu hình K8s ra sao.",
          explore: [
            { text: "Xem các JVM flag chuẩn platform team đặt cho service Spring Boot chạy container và hiểu từng cái.", note: "Từng flag: UseContainerSupport = đọc memory limit của cgroup. MaxRAMPercentage=75 = heap bằng 75% limit của container. UseZGC + ZGenerational = GC pause thấp. Xlog:gc = ghi GC log ra file. HeapDumpOnOutOfMemoryError = tự chụp heap dump khi OOM. networkaddress.cache.ttl=30 = tránh DNS cũ sau rolling deploy." },
            { text: "Nối lựa chọn GC với cấu hình probe. Với G1GC, Full GC có thể dừng hàng trăm mili giây. Với ZGC, pause dưới mili giây. Điều này đổi timeoutSeconds của liveness probe thế nào?", note: "G1GC: đặt timeoutSeconds của liveness ít nhất 2 giây để qua được Full GC pause xấu nhất. ZGC: 1 giây là đủ. Đây là một lý do cụ thể để platform team chọn ZGC cho service API: cấu hình probe đơn giản hơn và hết lỗi probe do GC." },
            { text: "Tìm hiểu vertical pod autoscaling (VPA) như công cụ định cỡ lại request memory và CPU theo thời gian. VPA khác HPA thế nào? Khi nào dùng cái nào?", note: "HPA: scale out (thêm pod). VPA: scale up (pod to hơn, chỉnh request). VPA hữu ích để định cỡ ở giai đoạn deploy ban đầu: nó quan sát mức dùng thật rồi đề xuất hoặc tự chỉnh requests/limits. Đa số team dùng VPA ở chế độ recommendation trước, rồi áp giá trị bằng tay." }
          ]
        },
        {
          title: "Bootstrap Argo CD cục bộ và xem nó chống drift",
          goal: "Cài Argo CD lên minikube, deploy app từ Git repo của bạn, thay đổi qua Git, gây drift bằng tay và xem self-heal thay đổi điều gì.",
          setup: {
            desc: "Cần minikube đang chạy (setup Tuần 9b), git và tài khoản GitHub hoặc GitLab. Tạo repository public mới tên gitops-lab rồi clone. Sau đó cài Argo CD vào namespace riêng, như trong hướng dẫn Getting Started của Argo CD.",
            steps: [
              { text: "Cài Argo CD và chờ API server của nó:" },
              { text: "UI tuỳ chọn: in mật khẩu admin ban đầu, rồi port-forward và mở https://localhost:8443 (user admin)." }
            ]
          },
          explore: [
            { text: "Trong bản clone gitops-lab, tạo <code>k8s/deployment.yaml</code> với nội dung sau, rồi commit và push (git add k8s, git commit, git push)." },
            { text: "Lưu Application này thành <code>app.yaml</code> ngoài repo, thay URL repo và chạy <code>kubectl apply -f app.yaml</code>. Đây là lần kubectl apply cuối cùng bạn chạy cho app này." },
            { text: "Kiểm tra Argo CD đã deploy nó.", note: "SYNC STATUS sẽ thành Synced và HEALTH thành Healthy trong khoảng một phút. Argo CD tạo namespace web nhờ CreateNamespace=true." },
            {
              text: "Đổi <code>replicas: 2</code> thành <code>replicas: 3</code> trong Git, commit và push. Rồi theo dõi Deployment.",
              predict: { ask: "Bao lâu thì cluster chạy 3 replica, và điều gì kích hoạt?", answer: "Tối đa vài phút. Mặc định Argo CD poll repo theo timer (khoảng ba phút một lần); webhook từ Git host làm gần như tức thì. Khi thấy commit mới, nó đánh dấu app OutOfSync và, vì bật automated sync, áp dụng luôn. Bạn có thể ép kiểm tra bằng <code>kubectl -n argocd annotate application web argocd.argoproj.io/refresh=normal</code>." }
            },
            {
              text: "Gây drift: scale Deployment bằng tay khi selfHeal vẫn là false.",
              predict: { ask: "Argo CD có đưa replicas về 3 không?", answer: "Không. App chuyển OutOfSync vì object thực tế khác Git, nhưng automated sync chỉ hành động khi có revision Git mới. Không có selfHeal thì drift chỉ được báo cáo, không bị hoàn lại, và giữ nguyên 6 cho tới khi ai đó sync hoặc có commit tiếp theo." }
            },
            { text: "Bật selfHeal rồi gây lại đúng drift đó.", note: "Trong vài giây replicas quay về 3. Trong lúc incident, điều này cũng hoàn lại bản sửa khẩn cấp của bạn, nên bản sửa phải đi qua Git (hoặc bạn chủ động tắt selfHeal). Nếu Deployment có HPA, bỏ replicas khỏi manifest để Argo CD và HPA không giành nhau." },
            { text: "Rollback theo kiểu GitOps: revert commit đổi replicas rồi push.", note: "Một commit mới khôi phục replicas: 2 và Argo CD sync nó. Lịch sử giữ cả thay đổi lẫn lần revert: đó là audit trail. Nút History → Rollback của Argo CD bị từ chối khi đang bật automated sync, và nó khiến cluster khác với Git." },
            { text: "Mở rộng: chuyển sang app-of-apps. Đưa app.yaml vào repo thành <code>apps/web.yaml</code> và push, rồi apply Application gốc này (với URL repo của bạn).", note: "Sync root sẽ apply mọi thứ trong apps/, ở đây chính là Application web. Bootstrap một cluster mới giờ chỉ còn hai lệnh: cài Argo CD, apply root.yaml. Mọi thứ khác, kể cả service mới, đến qua Git." }
          ],
          hints: [
            { label: "Application kẹt ở Unknown hoặc ComparisonError", body: "Thường là Argo CD không đọc được repo: kiểm tra chính tả repoURL, repo có public không (hoặc đã thêm credential chưa) và path khớp tên thư mục. <code>kubectl -n argocd describe application web</code> hiện lỗi dưới Status." },
            { label: "Lệnh cài trong tài liệu trông khác", body: "Trang Getting Started của Argo CD là nguồn chuẩn cho lệnh cài của phiên bản hiện tại. Nếu khác lab này, làm theo tài liệu." }
          ]
        }
      ],
      refs: [
        { desc: "Tài liệu chính thức. Đọc Getting Started và Core Concepts, khoảng 30 phút." },
        { desc: "Định nghĩa gốc của GitOps. Giải thích vì sao Git là source of truth." },
        { desc: "VPA để định cỡ lại resource theo thời gian." },
        { desc: "Automated sync, prune và selfHeal làm gì, và vì sao rollback bị chặn khi bật auto-sync." },
        { desc: "Pattern app-of-apps và ApplicationSet để bootstrap cả môi trường." }
      ],
      qa: [
        { q: "GitOps là gì, và nó hơn gì một CI pipeline chạy helm upgrade?", a: "Desired state nằm trong Git và một agent trong cluster liên tục áp dụng, so sánh nó với trạng thái thực. Bạn được audit log và rollback qua lịch sử Git, CI không cần credential của cluster, và phát hiện drift sau deploy, thứ mà pipeline kiểu push không bao giờ thấy. Cái giá là thêm một hệ thống phải vận hành, vòng phản hồi chậm hơn (polling hoặc webhook) và kỷ luật rằng mọi thay đổi, kể cả sửa khẩn cấp, đều qua Git." },
        { q: "Argo CD hiện một app là Synced nhưng Degraded. Nghĩa là gì?", a: "Sync và health là hai câu hỏi riêng. Synced nghĩa là object thực tế bằng đúng Git; Degraded nghĩa là resource không hoạt động, ví dụ Deployment có rollout quá progress deadline vì Pod mới bị ImagePullBackOff hoặc CrashLoopBackOff. Tức là chính Git đang mô tả một trạng thái hỏng, và cách sửa là commit mới (tag đúng hoặc revert), không phải sync lại." },
        { q: "Drift là gì, và có nên bật self-heal ở production?", a: "Drift là mọi thay đổi trên cluster không có trong Git, ví dụ kubectl scale trong lúc incident. Bật self-heal thì Argo CD hoàn lại trong vài giây, bảo đảm Git là sự thật nhưng cũng xoá bản sửa khẩn cấp trừ khi nó đi qua một PR nhanh. Tắt thì drift hiện là OutOfSync và con người quyết định khi nào sửa. Nhiều team bật và làm cho đường Git của hotfix thật nhanh, thay vì cho phép thay đổi không dấu vết." },
        { q: "Rollback trong GitOps làm thế nào, và nó không rollback được gì?", a: "Ưu tiên git revert: commit mới khôi phục manifest trước, Argo CD sync, lịch sử cho thấy cả thay đổi lẫn revert. Rollback tích hợp của Argo CD chỉ dùng được khi tắt automated sync và khiến cluster khác Git, nên là công cụ khẩn cấp. Cả hai đều không hoàn tác database migration, dữ liệu do bản mới ghi hay message đã gửi, vì thế migration phải tương thích ngược." },
        { q: "Bootstrap một cluster mới với Argo CD thế nào?", a: "Cài Argo CD (một lệnh kubectl apply hoặc Helm chart), rồi apply một Application gốc trỏ vào thư mục chứa các manifest Application: pattern app-of-apps. Root tạo các Application con và chúng deploy service, ingress, monitoring...; ApplicationSet có thể sinh các con từ template. Argo CD còn tự quản lý được bản cài của chính nó, nên sau hai lệnh đầu mọi thứ đến từ Git." },
        { q: "Nếu mọi thứ nằm trong Git thì secret ở đâu?", a: "Không bao giờ để Secret YAML thô, vì base64 thì ai có quyền đọc repo cũng đọc được. Lựa chọn phổ biến: Sealed Secrets (Git giữ giá trị mã hoá mà chỉ controller trong cluster giải được), External Secrets Operator (Git giữ tham chiếu; giá trị lấy từ Vault hoặc secret manager của cloud), hoặc file mã hoá bằng SOPS giải lúc deploy. Đánh đổi nằm ở chỗ key ở đâu và ai rotate được: store bên ngoài tập trung việc rotate và audit nhưng thêm một dependency." },
        { q: "HPA và Git cùng đặt replicas của một Deployment. Hỏng ở đâu và sửa sao?", a: "HPA scale lên, chẳng hạn 8; Argo CD thấy 8 ≠ 3 trong Git và, với self-heal, đặt lại; HPA lại scale lên, hai bên giành nhau. Bỏ replicas khỏi manifest khi HPA sở hữu nó, hoặc bảo Argo CD bỏ qua field đó (ignoreDifferences trên /spec/replicas). Nguyên tắc chung: mỗi field chỉ có đúng một chủ." }
      ],
      checklist: [
        "Lần theo được toàn bộ luồng deploy từ push code tới pod đang chạy",
        "Đã giải thích vì sao :latest phá vỡ khả năng tái lập của GitOps",
        "Hiểu vì sao rollback bằng ArgoCD không hoàn tác migration Liquibase, và điều đó ảnh hưởng chiến lược migration ra sao",
        "Đã nhận diện mọi JVM flag trong khối env K8s chuẩn và giải thích mục đích",
        "Đã nối lựa chọn thuật toán GC với cấu hình timeoutSeconds của liveness probe",
        "Đã deploy app bằng Argo CD từ repo của mình và chỉ thay đổi qua Git",
        "Đã gây drift khi tắt và bật selfHeal, và giải thích được khác biệt",
        "Đã rollback bằng git revert và kể tên hai cách giữ secret khỏi Git dạng thô"
      ]
    }
  }
}
