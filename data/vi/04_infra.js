// Vietnamese overlay for module "infra" — currently only week infra-w9b.
// Same shape as data/04_infra.js; arrays align by index; code/lang/url/id are inherited from EN.
export default {
  id: "infra",
  weeks: {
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
    }
  }
}
