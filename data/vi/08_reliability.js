// Vietnamese overlay for data/08_reliability.js — translated strings only (code, urls, ids inherited from EN)
export default {
  id: "rel",
  title: "Reliability",
  desc: "Timeout, retry với backoff và jitter, circuit breaker, idempotency key, transactional outbox và saga — các lời giải ở tầng ứng dụng cho những call và message có thể lỗi, timeout hoặc tới hai lần.",
  weeks: {
    "rel-w19": {
      num: "Tuần 19",
      title: "Reliability: Retry, Idempotency, Outbox & Saga",
      subtitle: "Làm gì khi một call hay message có thể lỗi, timeout, hoặc tới hai lần",
      tagLabels: ["Reliability", "~13 giờ"],

      objectives: [
        "Giải thích vì sao timeout không phân biệt được \"chậm\", \"chết\" và \"đã xong nhưng reply bị mất\", và điều đó bắt buộc gì với mọi lần retry",
        "Tự cài đặt retry với exponential backoff và jitter, và chứng minh retry storm đồng bộ mà nó ngăn được",
        "Cấu hình một circuit breaker và mô tả các chuyển trạng thái CLOSED → OPEN → HALF_OPEN → CLOSED",
        "Xây một endpoint POST idempotent: claim atomic bằng unique constraint, fingerprint của payload, lưu response, quy tắc 409/422 và phục hồi bằng lease",
        "Tái hiện một event bị mất do dual write và sửa bằng transactional outbox, relay dùng SKIP LOCKED và một idempotent consumer",
        "So sánh choreography và orchestration của saga, thiết kế compensation, và nói rõ saga đánh đổi mất isolation nào",
        "Quyết định khi nào tách service là đáng với chi phí của hệ phân tán, và nhận ra một distributed monolith"
      ],

      story: "Khách hàng bấm <b>Thanh toán €100</b>. Payment service gọi bộ xử lý thẻ, thẻ đã bị charge — nhưng reply bị mất. Sau 5 s HTTP client timeout, app mobile retry, và thẻ bị charge lần thứ hai. Cùng buổi chiều, order service commit một order rồi pod bị kill trước khi kịp publish <code>OrderPaid</code>: kho không bao giờ giao hàng, và không có gì retry cả, vì không ai biết đang thiếu một event. Cả hai bug đều không lộ ra trong test một process; chúng nằm ở khe hở giữa một call, một commit và một message. <em>Tuần 18 đã làm cho việc giao message giữa Kafka và consumer trở nên đáng tin. Kafka không thể biết handler của bạn đã charge thẻ rồi — nửa còn lại ở tầng ứng dụng chính là tuần này.</em>",

      intuition: {
        analogy: "Bạn gửi một tấm séc qua bưu điện để trả hoá đơn và suốt một tuần không nghe tin gì. Thư bị thất lạc, ngân hàng đang chậm, hay họ đã rút tiền và thư xác nhận bị mất? Ngồi ở nhà bạn không thể phân biệt — và mọi network call đều như vậy. Gửi tấm séc thứ hai có thể trả hai lần, nên bạn ghi số hoá đơn lên séc và ngân hàng giữ một cuốn sổ: \"hoá đơn 8812 đã trả rồi, đây là biên lai lần nữa\". Giờ gửi lại là an toàn (<b>idempotency</b>). Nếu đường dây ngân hàng bị nghẽn, bạn không gọi lại mỗi giây cùng lúc với mọi người (<b>backoff + jitter</b>), và sau năm lần gọi hỏng bạn thôi gọi trong một tiếng (<b>circuit breaker</b>). Để lá thư \"báo cho chủ nhà\" không bao giờ bị quên, bạn ghi nó vào cùng trang sổ với khoản thanh toán và một người đưa thư lần lượt xử lý cuốn sổ (<b>outbox</b>). Một chuyến đi gồm vé máy bay + khách sạn + thuê xe mà xe hết chỗ thì được \"hoàn tác\" bằng cách huỷ khách sạn và vé máy bay, kèm phí (<b>saga</b> với <b>compensation</b>).<br><br><b>Gọi điện hay gửi thư?</b> Cùng một request có thể đi theo hai cách:<table class=\"compare-table\"><tr><th></th><th>Đồng bộ (HTTP / gRPC request-reply)</th><th>Bất đồng bộ (message qua broker)</th></tr><tr><td>Bên gọi</td><td>chờ câu trả lời</td><td>giao message rồi làm việc khác</td></tr><tr><td>Ràng buộc thời gian</td><td>cả hai phía phải đang sống ngay lúc này</td><td>bên nhận có thể đang chết; broker giữ hộ</td></tr><tr><td>Lỗi trông như</td><td>timeout hoặc error, ngay lập tức</td><td>lag tăng dần, message nằm trong dead-letter topic</td></tr><tr><td>Latency</td><td>tổng của mọi chặng trong chuỗi</td><td>bên gọi nhanh; công việc xong sau</td></tr><tr><td>Phù hợp cho</td><td>đọc dữ liệu, và \"tôi cần câu trả lời để làm tiếp\"</td><td>event, fan-out, làm phẳng đỉnh tải</td></tr><tr><td>Bản trùng đến từ</td><td>client retry sau timeout</td><td>at-least-once redelivery</td></tr></table>",
        breaks: "Thư bưu điện mất vài ngày; network lỗi trong vài mili giây với hàng nghìn request mỗi giây, nên \"cứ chờ xem\" trở thành một timeout — một phỏng đoán đôi khi sai theo cả hai chiều. Sổ của ngân hàng là một cuốn do một nhân viên đọc; trong phần mềm, bước kiểm tra \"đã trả chưa?\" và việc trả tiền phải là một bước atomic duy nhất, nếu không hai nhân viên sẽ cùng rút tấm séc. Và huỷ khách sạn không phải là xoá booking: trong lúc đó người khác đã thấy phòng bị chiếm. Compensation sửa lại thế giới; nó không bao giờ khôi phục isolation."
      },

      terms: [
        { term: "Timeout", def: "Bên gọi chờ bao lâu trước khi bỏ cuộc. Nó biến \"không có trả lời\" thành một quyết định, nhưng không phân biệt được request bị mất, vẫn đang chạy, hay đã thành công mà reply bị mất. Mọi remote call đều cần timeout; phần lớn HTTP client mặc định chờ rất lâu hoặc mãi mãi.", analogy: "bạn chịu chờ máy bao lâu" },
        { term: "Retry với exponential backoff + jitter", def: "Retry call bị lỗi sau những khoảng chờ tăng gấp đôi (100 ms, 200 ms, 400 ms…) tới một số lần tối đa, và ngẫu nhiên hoá mỗi khoảng chờ (<i>jitter</i>) để các client lỗi cùng lúc không retry cùng lúc. Chỉ retry lỗi tạm thời (timeout, 503, connection reset), không bao giờ retry 4xx." },
        { term: "Retry budget", def: "Giới hạn lượng tải thêm mà retry được phép tạo ra, ví dụ \"retry ≤ 10% số request\" hoặc chỉ một tầng retry trong chuỗi call. Ba tầng mà mỗi tầng retry 3 lần biến một cú click thành tối đa 64 call ở tầng dưới cùng." },
        { term: "Circuit breaker", def: "Bọc các call tới một dependency và đếm lỗi. <b>CLOSED</b>: call đi qua. Tỉ lệ lỗi trong cửa sổ ≥ ngưỡng → <b>OPEN</b>: call lỗi ngay mà không chạm tới dependency. Sau một khoảng chờ → <b>HALF_OPEN</b>: vài trial call quyết định quay về CLOSED hay OPEN lại.", analogy: "cầu dao điện trong nhà" },
        { term: "Bulkhead", def: "Tài nguyên tách riêng và có giới hạn (thread pool, connection pool, semaphore) cho từng dependency, để một dependency chậm chỉ làm cạn phần của nó thay vì toàn bộ thread xử lý request.", analogy: "các khoang kín nước trên tàu" },
        { term: "Rate limiting & fallback", def: "<b>Rate limiting</b> giới hạn số call mỗi khoảng thời gian mà một client được gọi (bảo vệ bên được gọi). <b>Fallback</b> là câu trả lời khi không gọi được: dữ liệu cache, giá trị mặc định, tính năng giảm cấp, hoặc một câu \"thử lại sau\" rõ ràng." },
        { term: "Idempotency key", def: "Một id duy nhất cho một thao tác <i>dự định</i>, gửi kèm mọi lần thử (ví dụ header <code>Idempotency-Key</code>): một UUID do client sinh ra, hoặc một business key xác định như mã hoá đơn. Scope nó theo client và thao tác, để hai client không đụng nhau." },
        { term: "Request fingerprint", def: "Hash của các field có ý nghĩa trong request, lưu cùng key. Cùng key + fingerprint khác nghĩa là client dùng lại key cho một request khác → từ chối (422) thay vì replay câu trả lời sai." },
        { term: "Atomic claim", def: "Giữ chỗ cho key bằng một câu lệnh mà database làm trọng tài: <code>INSERT … ON CONFLICT DO NOTHING</code> trên một unique constraint. Đúng một request đồng thời nhận về 1 dòng và sở hữu công việc. SELECT rồi INSERT là một race." },
        { term: "Lease (kèm fencing)", def: "Owner của một key IN_PROGRESS chỉ giữ nó tới <code>locked_until</code>. Nếu nó crash, request sau có thể tiếp quản khi lease hết hạn. Id của owner mới đóng vai trò fencing token: câu UPDATE cuối <code>… WHERE owner = me</code> của owner cũ khớp 0 dòng và bị rollback." },
        { term: "Delivery semantics", def: "<b>At-most-once</b>: không bao giờ retry, có thể mất. <b>At-least-once</b>: retry tới khi được xác nhận, có thể trùng — mặc định cho mọi thứ cần đáng tin. <b>Exactly-once</b> end-to-end không tồn tại trên network không đáng tin; bạn có <i>effectively-once</i> = at-least-once delivery + xử lý idempotent." },
        { term: "Dual write", def: "Ghi vào hai hệ thống (ví dụ Postgres và Kafka) lần lượt mà không có transaction nào bao cả hai. Một crash ở giữa khiến chúng lệch nhau: event bị mất hoặc event ma." },
        { term: "Transactional outbox", def: "Chèn event vào bảng <code>outbox</code> trong <i>cùng local transaction</i> với thay đổi nghiệp vụ. Một relay (poller dùng <code>FOR UPDATE SKIP LOCKED</code>, hoặc CDC đọc WAL) publish các dòng chưa gửi và đánh dấu đã gửi. Không bao giờ mất event; có thể publish một event hai lần." },
        { term: "Inbox / bảng processed-message", def: "Cặp song sinh phía consumer của outbox: trước khi áp dụng một message, chèn id của nó vào <code>processed_messages</code> có primary key, trong cùng transaction với effect. Chèn 0 dòng = đã xử lý rồi → bỏ qua." },
        { term: "Two-phase commit (2PC / XA)", def: "Một coordinator yêu cầu mọi participant <i>prepare</i>, rồi bảo tất cả <i>commit</i>. Atomic giữa các hệ thống, nhưng participant giữ lock trong lúc chưa chắc kết quả, coordinator lỗi có thể chặn họ, và nhiều broker cùng cloud service không hỗ trợ — nên microservice phần lớn tránh nó." },
        { term: "Saga & compensating action", def: "Một giao dịch nghiệp vụ dài được chia thành các local transaction, mỗi service một cái. Nếu bước N lỗi, các bước đã xong được hoàn tác bằng <b>compensation</b> chạy theo thứ tự ngược (hoàn tiền, nhả hàng, huỷ đơn). Compensation phải idempotent và được retry tới khi thành công." },
        { term: "Choreography và orchestration", def: "<b>Choreography</b>: các service phản ứng với event của nhau; không có bộ não trung tâm, nhưng luồng xử lý rải rác qua nhiều listener và khó nhìn thấy. <b>Orchestration</b>: một orchestrator gửi command và giữ trạng thái saga; luồng rõ ràng, dễ theo dõi, đổi lại có một thành phần trung tâm." },
        { term: "Bounded context & database per service", def: "Tách theo năng lực nghiệp vụ sở hữu dữ liệu và ngôn ngữ riêng (Payments, Orders), mỗi cái có database riêng. Bắt đầu bằng một monolith được module hoá tốt; chỉ tách khi nhu cầu về team, scale hoặc deploy đủ bù cho chi phí network, consistency và vận hành." },
        { term: "Distributed monolith / chatty services", def: "Anti-pattern: các service phải deploy cùng nhau, dùng chung database, hoặc cần nhiều call đồng bộ cho mỗi request của người dùng. Bạn trả mọi chi phí của hệ phân tán mà vẫn giữ nguyên sự ràng buộc của monolith." },
        { term: "gRPC và REST", def: "REST: JSON qua HTTP, người đọc được, công cụ ở khắp nơi, có HTTP caching. gRPC: Protobuf qua HTTP/2, client có kiểu được sinh tự động, streaming, deadline được truyền qua các call — hiệu quả cho traffic nội bộ giữa các service, nhưng khó debug bằng tay và khó mở ra cho trình duyệt." },
        { term: "CQRS (biết tên)", def: "Command Query Responsibility Segregation: tách model ghi và (các) model đọc, phía đọc thường được cập nhật bất đồng bộ từ event. Hữu ích khi đọc và ghi có hình dạng hoặc tải rất khác nhau." },
        { term: "Event sourcing (biết tên)", def: "Lưu chuỗi event làm nguồn sự thật và suy ra trạng thái hiện tại bằng cách replay. Cho audit trail đầy đủ và khả năng replay; cái giá là phải tiến hoá schema của event, snapshot, và một mô hình tư duy khó hơn." },
        { term: "Strangler fig (biết tên)", def: "Chuyển đổi một hệ thống cũ từng phần: lần lượt định tuyến từng năng lực sang bản cài đặt mới phía sau một facade cho tới khi hệ thống cũ có thể tắt hẳn." }
      ],

      ddiaFoundations: {
        chapter: "Ch 8, 9, 11, 12",
        ideas: [
          "Trong một network bất đồng bộ, không nhận được reply thì không phân biệt được với request bị mất, phía bên kia chậm hay chết, hay reply bị mất. Vì thế timeout là một phỏng đoán: quá ngắn thì bạn tuyên bố node còn sống là đã chết và lặp lại công việc, quá dài thì người dùng chờ một node đã biến mất. Đây là lý do mọi retry đều cần idempotency bên dưới (Ch 8).",
          "Một process tin rằng mình đang giữ lease có thể bị dừng (GC, di chuyển VM) và tỉnh dậy sau khi lease đã hết hạn, vẫn hành xử như owner. Cách sửa là fencing token — một con số tăng dần với mỗi lease mới và được storage kiểm tra ở mỗi lần ghi — đúng như cột <code>owner</code> của chúng ta làm cho một key IN_PROGRESS bị kẹt (Ch 8).",
          "Atomic commit giữa nhiều node cần two-phase commit. Khi một participant đã vote yes thì nó phải chờ coordinator, trong khi vẫn giữ lock; nếu mất coordinator, participant bị kẹt \"in doubt\". Hành vi chặn này cùng chi phí vận hành của XA là lý do các service chuộng một local transaction cộng với lan truyền bất đồng bộ — tức outbox (Ch 9).",
          "Change data capture coi write log của database là một stream: các thay đổi đã commit được trích ra và publish theo thứ tự, nên các hệ thống phái sinh đi theo một nguồn sự thật duy nhất. Một bảng outbox được đọc qua CDC (ví dụ Debezium đọc WAL) chính là ý tưởng này áp dụng cho event (Ch 11).",
          "End-to-end argument: dedup trong TCP hay trong broker không chặn được bản trùng do client tạo ra khi retry. Chỉ một operation id sinh ra ở rìa hệ thống và được kiểm tra ngay nơi effect được áp dụng — tốt nhất trong cùng transaction với effect — mới chặn được bản trùng từ đầu tới cuối (Ch 12)."
        ],
        read: "Ch 8 \"Unreliable Networks\" và \"The leader and the lock / Fencing tokens\"; Ch 9 \"Atomic Commit and Two-Phase Commit (2PC)\" và \"Distributed Transactions in Practice\"; Ch 11 \"Change Data Capture\"; Ch 12 \"The End-to-End Argument for Databases\" (duplicate suppression, operation identifiers)"
      },

      labs: [
        {
          title: "Dependency chập chờn: tự viết retry, retry storm, rồi circuit breaker",
          goal: "Tự viết retry với backoff, quan sát các retry đồng bộ dội vào một dependency đang hồi phục, sửa bằng jitter, rồi thêm circuit breaker của Resilience4j và xem nó mở và đóng.",
          setup: {
            desc: "Dùng app mẫu trong <code>labs/starter</code> (Spring Boot 3.5, Java 17+). Cả \"service A\" (bên gọi) và \"service B\" (dependency chập chờn) nằm chung một app để lab gọn — HTTP call giữa chúng là thật. Tạo các class dưới đây trong <code>com.banking.app.reliability</code>, mỗi class một file.",
            steps: [
              { text: "Service B — một endpoint bạn có thể chuyển sang 503, đồng thời đếm số call tới trong mỗi bucket 100 ms:" },
              { text: "Từ thư mục gốc của repo, bật Postgres và Kafka rồi chạy app (xoá các listener tuần 18 trước; sau mỗi lần sửa code, Ctrl-C rồi chạy lại lệnh cuối). Windows: <code>.\\labs\\lab.ps1</code>, đặt <code>\"db,kafka\"</code> trong dấu nháy. Không có lab kit: tự chạy Postgres và Kafka, rồi <code>./mvnw spring-boot:run -Dspring-boot.run.profiles=db,kafka</code> trong <code>labs/starter</code>." }
            ]
          },
          explore: [
            {
              text: "Viết <code>CallerController</code> (service A): <code>GET /call</code> gọi <code>/flaky</code> qua một <code>RestClient</code> với connect timeout 500 ms và read timeout 1 s. Khi gặp 5xx hoặc lỗi I/O, retry tối đa tổng cộng 4 lần thử, chờ 100, 200, 400 ms. Không bao giờ retry 4xx. Đọc công tắc jitter từ property <code>retry.jitter</code> (mặc định false); khi có jitter, chờ một khoảng ngẫu nhiên từ 0 tới giá trị backoff (\"full jitter\").",
              note: "Thứ tự các khối catch quan trọng: <code>HttpClientErrorException</code> (4xx) là lớp con của <code>RestClientException</code>, nên phải đứng trước. 4xx nghĩa là bản thân request sai — retry không giúp được gì."
            },
            {
              text: "Cho B chết, rồi bắn 50 request cùng một lúc và đọc histogram theo bucket 100 ms của B.",
              predict: {
                ask: "50 người dùng, B đang chết, mỗi người 4 lần thử, không có jitter. Tổng cộng bao nhiêu call tới B, và chúng phân bố theo thời gian thế nào?",
                answer: "Khoảng 200 call (khuếch đại 4×) tới thành bốn đỉnh, mỗi đỉnh khoảng 50, ở quanh 0, 100, 300 và 700 ms. Mọi người lỗi cùng lúc, nên ai cũng chờ cùng một backoff và quay lại cùng lúc."
              },
              note: "Lần gọi <code>/flaky/hits</code> đầu tiên chỉ để xoá bộ đếm. Bản Windows cần PowerShell 7 (<code>-Parallel</code>, <code>-SkipHttpErrorCheck</code>). Các process curl không khởi động đúng cùng một mili giây, nên một đỉnh có thể trải qua hai bucket."
            },
            {
              text: "Khởi động lại app với jitter bật và lặp lại đúng các lệnh trên.",
              note: "Cùng tổng số (~200 call — jitter không giảm số lần retry), nhưng các retry giờ trải ra nhiều bucket thay vì dồn thành đỉnh. Với một dependency đang hồi phục, chính các đỉnh mới đánh gục nó lần nữa; tải được dàn ra cho nó cơ hội sống lại. Muốn giảm tổng số, bạn cần retry budget hoặc breaker. PowerShell: <code>$env:RETRY_JITTER=\"true\"</code>, rồi chạy lệnh app."
            },
            {
              text: "Cho B sống lại (<code>on=false</code>) và xác nhận một call thành công mà không cần retry. Rồi nghĩ xem vòng retry sẽ làm gì với <code>POST /payments</code> nếu read timeout xảy ra <i>sau khi</i> B đã charge thẻ.",
              note: "Timeout sau khi effect đã xảy ra cộng với một lần retry mù quáng bằng một bản trùng. Đó là lý do Lab 2 tồn tại: retry chỉ an toàn khi đặt trên idempotency."
            },
            {
              text: "Thêm Resilience4j vào <code>labs/starter/pom.xml</code> (<code>spring-boot-starter-aop</code> đã có sẵn). Bước sau bạn cấu hình một breaker tên <code>flaky</code>, rồi khởi động lại app.",
              note: "Giá trị mặc định của Resilience4j được tính cho traffic production (cửa sổ 100 call, tối thiểu 100 call, open 60 s): trong lab bạn sẽ không bao giờ thấy breaker chuyển trạng thái. Cấu hình ở bước sau thu nhỏ chúng lại."
            },
            {
              text: "Cấu hình breaker — cửa sổ đếm 10 call gần nhất, bắt đầu đánh giá sau 5 call, mở khi lỗi 50 % trong 5 s, rồi cho 3 trial call. 4xx không được tính là lỗi. Dán vào cuối cùng của <code>application.yml</code>, kể cả dòng <code>---</code>: file được chia thành các phần theo profile, thiếu dòng ngăn cách thì khối này sẽ thuộc phần <code>obs</code>:"
            },
            {
              text: "Đặt remote call sau breaker trong một bean riêng (annotation hoạt động qua Spring proxy — self-invocation sẽ đi vòng qua nó, như ở Tuần 8), và thêm <code>GET /call-cb</code>, vẫn giữ retry có jitter của bạn nhưng dừng ngay khi breaker từ chối call.",
              note: "<code>CallNotPermittedException</code> nghĩa là \"breaker đang OPEN, không có gì được gửi đi\" — retry nó chỉ quay vòng vô ích. Import: <code>io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker</code> và <code>io.github.resilience4j.circuitbreaker.CallNotPermittedException</code>."
            },
            {
              text: "Cho B chết, gửi lần lượt 20 request, và theo dõi trạng thái breaker cùng số hit của B.",
              predict: {
                ask: "Bao nhiêu call tới được B trước khi breaker mở, và các request còn lại trả về gì?",
                answer: "Khoảng 5 call (minimum number of calls; tất cả đều lỗi, 100 % ≥ 50 %). Sau đó mọi request nhận fallback trong vài micro giây và số hit của B ngừng tăng — breaker đang cắt tải cho một dependency không trả lời được."
              }
            },
            {
              text: "Cho B sống lại, chờ hơn 5 s, gọi <code>/call-cb</code> vài lần rồi kiểm tra trạng thái lần nữa. Xem cả lịch sử chuyển trạng thái.",
              note: "Endpoint events cho thấy các chuyển trạng thái OPEN → HALF_OPEN (sau khoảng chờ) → CLOSED (3 trial thành công); <code>/actuator/circuitbreakers</code> liệt kê từng breaker và chi tiết hiện tại. banking-app đã mở mọi actuator endpoint. Retry và breaker cũng có thể khai báo cùng bằng annotation; thứ tự aspect mặc định của Resilience4j là Retry(CircuitBreaker(…)), nên mỗi lần retry đều đi qua breaker."
            }
          ],
          hints: [
            { label: "Import cho CallerController", body: "<code>org.springframework.web.client.RestClient</code>, <code>RestClientException</code>, <code>HttpClientErrorException</code>, <code>org.springframework.http.client.SimpleClientHttpRequestFactory</code>, <code>org.springframework.beans.factory.annotation.Value</code>, <code>java.util.concurrent.ThreadLocalRandom</code>. <code>RestClient</code> cần Spring Boot 3.2+ (app mẫu dùng 3.5)." },
            { label: "Histogram của tôi chỉ có một bucket", body: "Kiểm tra B có thật sự đang chết không (<code>curl -i localhost:8080/flaky</code> → 503) và vòng retry có catch <code>RestClientException</code> không. 503 được ném ra dưới dạng <code>HttpServerErrorException</code>, là một <code>RestClientException</code>." },
            { label: "Breaker không bao giờ mở", body: "Annotation phải nằm trên một method public của một bean <i>khác</i> với bên gọi, <code>spring-boot-starter-aop</code> phải có trên classpath, và tên instance trong annotation phải khớp key YAML (<code>flaky</code>). Tìm <code>flaky</code> trong <code>/actuator/circuitbreakers</code>." },
            { label: "Bulkhead ở đâu?", body: "Resilience4j có <code>@Bulkhead(name = \"flaky\")</code> với <code>resilience4j.bulkhead.instances.flaky.max-concurrent-calls</code>. Thử với 5 call đồng thời khi B chậm: call thứ 6 bị từ chối ngay thay vì chiếm một thread của Tomcat." }
          ]
        },

        {
          title: "Endpoint thanh toán idempotent với Spring + SQL thuần",
          goal: "Chứng minh check-then-act charge hai lần khi chạy đồng thời, rồi xây POST /payments với claim atomic bằng unique constraint, kiểm tra fingerprint, replay response đã lưu, quy tắc 409/422 và phục hồi bằng lease sau một crash cứng.",
          setup: {
            desc: "Vẫn banking-app đó. Bạn sẽ dùng <code>JdbcTemplate</code> và <code>TransactionTemplate</code> (cả hai đều được auto-configure) — không dùng thư viện idempotency nào. Liquibase quản lý các bảng của app; các bảng cho lab này hãy tạo bằng tay.",
            steps: [
              { text: "Mở psql trên database của lab (không dùng kit: <code>docker exec -it pg-lab psql -U postgres</code>):" },
              { text: "Tạo các bảng. Primary key trên <code>(client_id, idem_key)</code> chính là toàn bộ mẹo:" },
              { text: "Kiểu dữ liệu cho body của request:" }
            ]
          },
          explore: [
            {
              text: "Bắt đầu với phiên bản ngây thơ: tìm payment đã có với key này, nếu chưa có thì \"gọi bộ xử lý\" (đoạn sleep) rồi insert. Thêm nó vào một <code>PaymentController</code> mới."
            },
            {
              text: "Bắn 10 request đồng thời với cùng một key, rồi đếm số payment của key đó.",
              predict: {
                ask: "Key K-naive sẽ có bao nhiêu dòng payment?",
                answer: "Thường là 10 (ít nhất cũng vài dòng). Mọi request chạy SELECT trước khi bất kỳ request nào kịp insert, nên tất cả đều qua bước kiểm tra. Câu SELECT không lock cũng không giữ chỗ gì cả."
              },
              note: "Sau đó trong psql: <code>SELECT count(*) FROM payments WHERE idem_key = 'K-naive';</code>"
            },
            {
              text: "Giờ viết endpoint thật <code>POST /payments</code>. (1) Tính fingerprint của body. (2) Claim key bằng <code>INSERT … ON CONFLICT DO NOTHING</code> (status IN_PROGRESS, một owner id ngẫu nhiên, lease 15 s). (3) Nếu nhận về 0 dòng, đọc dòng đang có: fingerprint khác → 422; COMPLETED → replay code và body đã lưu; IN_PROGRESS với lease còn hạn → 409; lease hết hạn → tiếp quản bằng một UPDATE có điều kiện. (4) Khi là owner, sleep 3 s (\"bộ xử lý chậm\"), rồi trong MỘT transaction insert payment và đánh dấu key COMPLETED kèm response — có điều kiện <code>owner = ?</code>.",
              note: "Bước claim chạy ngoài mọi transaction, nên nó auto-commit ngay và các request khác thấy IN_PROGRESS lập tức. Insert payment và update COMPLETED commit cùng nhau: sau một crash bạn có hoặc (không payment, IN_PROGRESS) hoặc (có payment, COMPLETED) — không bao giờ có một payment mà retry không nhìn thấy."
            },
            {
              text: "Bắn cùng 10 request đồng thời vào <code>/payments</code> với một key mới, rồi chạy lại khi chúng đã xong.",
              predict: {
                ask: "Bạn kỳ vọng những status code nào ở lượt đầu và lượt thứ hai, và có bao nhiêu dòng payment?",
                answer: "Lượt đầu: một 201 (sau ~3 s) và chín 409 ngay lập tức — chúng thua claim khi owner vẫn đang làm việc. Lượt hai: mười 201, tất cả được replay từ response đã lưu. Đúng một dòng payment."
              },
              note: "Kiểm tra trong psql: <code>SELECT count(*) FROM payments WHERE idem_key = '&lt;key&gt;';</code> → 1. Trên Windows, dùng lại khối PowerShell ở bước 2 với URL <code>/payments</code> và <code>[guid]::NewGuid()</code> làm key."
            },
            {
              text: "Gửi cùng key nhưng với số tiền khác.",
              note: "422 — nếu không có fingerprint, bạn sẽ replay \"PAID\" cho €100 và client tưởng €200 đã đi. Dùng cùng key từ một <code>Client-Id</code> khác là một key riêng và sẽ tạo payment riêng: đó là ý nghĩa của việc scope theo client."
            },
            {
              text: "Crash giữa request: gửi một payment với key mới, và trong vòng 3 s kill JVM một cách cứng. Rồi xem dòng dữ liệu.",
              note: "Dùng <code>kill -9</code>, không dùng Ctrl+C: với graceful shutdown, Spring sẽ để request đang chạy hoàn tất. Trong psql, key ở trạng thái IN_PROGRESS và không có dòng payment — transaction effect chưa từng bắt đầu. Trên Windows, dừng process trong Task Manager hoặc bằng <code>Stop-Process -Force</code>. Terminal chạy app sẽ báo <code>BUILD FAILURE</code>: đó là do bị kill."
            },
            {
              text: "Khởi động lại app và retry với <code>$KEY2</code> ngay lập tức, rồi lại retry sau khi đã qua <code>locked_until</code>.",
              predict: {
                ask: "Mỗi lần retry trả về gì, và cuối cùng KEY2 có bao nhiêu payment?",
                answer: "Khi lease còn hạn: 409 (ta không phân biệt được owner đã chết hay chỉ chậm). Khi <code>locked_until &lt; now()</code>: UPDATE có điều kiện thành công, request retry trở thành owner, chờ 3 s và trả 201. Đúng một dòng payment."
              },
              note: "Nếu hai retry cùng tranh nhau sau khi hết hạn, chỉ một UPDATE có điều kiện khớp. Nếu owner cũ chỉ bị dừng và tỉnh lại, câu <code>UPDATE … AND owner = ?</code> cuối cùng của nó trả 0, nó ném exception, và insert payment của nó bị rollback: owner id là một fencing token."
            },
            {
              text: "Thêm job dọn dẹp: key chỉ cần sống bằng khoảng thời gian client có thể retry (Stripe ghi 24 giờ). Bật scheduling bằng <code>@EnableScheduling</code> trên một class cấu hình.",
              note: "Sau TTL, một key được retry sẽ bị coi là mới. Chọn TTL dựa trên việc client của bạn thực sự retry trong bao lâu, và ghi rõ trong tài liệu API."
            }
          ],
          hints: [
            { label: "Nên lưu kết quả nào?", body: "Lưu kết quả xác định: thành công và từ chối nghiệp vụ (không đủ số dư, vượt hạn mức) — một lần retry phải nhận cùng câu trả lời. Đừng lưu lỗi tạm thời (timeout, 503 từ dependency): nhả claim (<code>DELETE … WHERE owner = ?</code>) hoặc để lease hết hạn, để lần retry làm được việc. Một số API cũng lưu cả 500 để tránh chạy lại một thao tác có thể đã làm dở; khi đó client phải dùng key mới." },
            { label: "Sao không bọc @Transactional quanh tất cả?", body: "Nếu claim nằm trong cùng transaction đang mở với một thao tác 3 s, các request đồng thời sẽ bị chặn trên unique index tới khi nó commit, thay vì nhận 409 nhanh, và không ai khác thấy được IN_PROGRESS. Với effect thuần cục bộ thì vẫn đúng (bên chờ sau đó thấy COMPLETED); với một external call thì nó giữ một DB connection suốt cả call. Claim ngắn + transaction effect atomic là pattern tổng quát." },
            { label: "Effect là một lần charge thẻ ở bên ngoài — giờ sao?", body: "Dòng payment và COMPLETED không còn commit atomic cùng việc chuyển tiền được nữa. Hãy mô hình hoá một state machine (CLAIMED → CHARGE_SENT → COMPLETED/FAILED), gửi một mã tham chiếu duy nhất cho bộ xử lý (và idempotency key riêng của họ nếu có hỗ trợ), và trước khi charge lại một CHARGE_SENT bị kẹt, <b>hãy hỏi bộ xử lý</b> xem mã tham chiếu đó đã đi qua chưa. Một lần reconciliation hằng ngày với báo cáo của bộ xử lý bắt nốt phần còn lại." },
            { label: "queryForMap ném EmptyResultDataAccessException", body: "Dòng dữ liệu biến mất giữa lúc INSERT thất bại và lúc SELECT (claim đã được nhả hoặc bị dọn dẹp). Xử lý như \"thử claim lại\", hoặc đơn giản trả 409 và để client retry." }
          ]
        },

        {
          title: "Làm mất event bằng dual write, rồi sửa bằng outbox và inbox",
          goal: "Cho app commit một order rồi chết trước khi publish, thấy event mất vĩnh viễn, rồi thay dual write bằng transactional outbox + relay dùng SKIP LOCKED và làm consumer idempotent bằng bảng processed-message.",
          setup: {
            desc: "Vẫn app đó. Kafka đã chạy nếu bạn làm lab 1, app mẫu có sẵn spring-kafka và cấu hình; topic được tự tạo. Bạn chỉ cần một producer, một listener và vài bảng.",
            steps: [
              { text: "Đảm bảo cả hai service đang chạy, và mở psql bằng <code>./labs/lab.sh psql</code>:" },
              { text: "Tạo các bảng trong psql:" }
            ]
          },
          explore: [
            {
              text: "Thêm endpoint dual write và một consumer ngây thơ. Message có dạng <code>&lt;messageId&gt;|&lt;orderId&gt;</code>. <code>?crash=true</code> dừng JVM đúng giữa COMMIT và publish."
            },
            {
              text: "Chạy happy path trước, rồi tới crash. Sau crash, khởi động lại app và chờ khoảng 45 giây: consumer bị kill vẫn nằm trong group cho tới khi hết session timeout, sau đó consumer mới mới nhận message.",
              predict: {
                ask: "Sau crash và khởi động lại: order có trong database không? Có message trong topic không? Có notification không?",
                answer: "Order đã commit. Không có message và không có notification — mãi mãi. Sau khi khởi động lại, không gì trong hệ thống nhớ rằng còn nợ một event, nên không gì có thể retry nó. Đây là một sự bất nhất lặng lẽ, không phải một lỗi."
              },
              note: "So sánh <code>SELECT id FROM orders;</code> với <code>SELECT order_id FROM notifications;</code> và với topic: <code>docker exec kafka-lab /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --from-beginning --timeout-ms 5000</code>. Chuyển publish lên trước commit chỉ đổi bug này sang bug khác: khi đó crash trước COMMIT sẽ publish event cho một order chưa từng tồn tại."
            },
            {
              text: "Viết phiên bản outbox: <code>POST /orders</code> chèn order và một dòng outbox trong một transaction. Một relay poll các dòng chưa gửi bằng <code>FOR UPDATE SKIP LOCKED</code>, publish chúng và đánh dấu đã gửi. Một cờ static cho phép bạn làm relay crash sau khi publish nhưng trước khi đánh dấu.",
              note: "Thêm <code>@EnableScheduling</code> vào một class cấu hình. Giữ DB transaction mở trong lúc publish khiến các dòng bị lock, nên instance relay thứ hai sẽ bỏ qua chúng; cái giá là transaction kéo dài bằng thời gian gửi. CDC (ví dụ Debezium đọc WAL) bỏ được việc poll và transaction dài, đổi lại phải vận hành một connector."
            },
            {
              text: "Tạo hai order qua <code>/orders</code>, rồi bật cờ crash của relay và tạo thêm một order. Khởi động lại app và lại chờ khoảng 45 giây.",
              predict: {
                ask: "Sau khi khởi động lại, topic có bao nhiêu bản message của order cuối cùng, và consumer ngây thơ ghi bao nhiêu notification cho nó?",
                answer: "Hai bản, hai notification. Relay đã publish, chết trước <code>UPDATE … sent_at</code>, transaction của nó rollback, nên sau khi khởi động lại dòng đó vẫn chưa gửi và được publish lần nữa. Outbox đảm bảo at-least-once — không mất, có thể trùng."
              },
              note: "Kiểm tra: <code>SELECT order_id, count(*) FROM notifications GROUP BY order_id ORDER BY order_id;</code>"
            },
            {
              text: "Làm consumer idempotent: ghi message id vào <code>processed_messages</code> trong cùng transaction với effect, và bỏ qua message khi câu insert đụng primary key.",
              note: "Inject một <code>TransactionTemplate</code> vào <code>Notifier</code>. Lặp lại relay crash ở bước trước: bản thứ hai giờ chèn 0 dòng và bị bỏ qua. Nếu effect là gửi email qua một API bên ngoài, dòng inbox và email không thể atomic — bạn sẽ truyền message id cho nhà cung cấp mail làm idempotency key của họ, hoặc chấp nhận một bản trùng hiếm hoi."
            },
            {
              text: "Tận mắt xem SKIP LOCKED. Chèn tay hai dòng chưa gửi (dừng app trước để relay không lấy mất), rồi mở hai session psql và chạy câu query của relay trong mỗi session bên trong một transaction đang mở.",
              note: "Chạy INSERT một lần, rồi BEGIN + SELECT ở session 1 và session 2. Session 2 nhận dòng <i>tiếp theo</i> thay vì chờ lock của session 1. Không có SKIP LOCKED thì nó bị chặn; với SELECT thường thì cả hai sẽ publish cùng một dòng. Chạy <code>ROLLBACK;</code> ở cả hai khi xong. Lưu ý cái giá: với nhiều relay, event của cùng một aggregate có thể bị publish sai thứ tự — hãy chia việc theo aggregate nếu thứ tự quan trọng."
            }
          ],
          hints: [
            { label: "Về KafkaTemplate.send(...).join()", body: "Trong Spring Kafka 3.x, <code>send</code> trả về một <code>CompletableFuture</code>; <code>join()</code> chờ broker xác nhận và ném unchecked exception khi lỗi, làm transaction của relay rollback nên các dòng vẫn ở trạng thái chưa gửi." },
            { label: "Consumer không bao giờ thấy message cũ", body: "<code>auto-offset-reset: earliest</code> chỉ có tác dụng khi group chưa có offset đã commit. Nếu bạn đã thử nghiệm với group id khác, hãy đổi nó hoặc reset: <code>kafka-consumer-groups.sh --reset-offsets --to-earliest --group notifier --topic orders --execute</code> (khi app đã dừng)." },
            { label: "Bản trùng cũng đến từ phía consumer", body: "Spring Kafka commit offset sau khi listener return. Nếu app chết sau khi chèn notification nhưng trước khi commit, message được giao lại sau khi khởi động — thêm một lý do cần inbox ngay cả khi producer hoàn hảo. Kafka transaction chỉ cho exactly-once với xử lý Kafka-sang-Kafka, không áp dụng cho lần ghi vào Postgres của bạn." },
            { label: "Dọn dẹp outbox", body: "Thường xuyên xoá hoặc lưu trữ các dòng đã gửi (<code>DELETE FROM outbox WHERE sent_at &lt; now() - interval '7 days'</code>) và alert theo tuổi của dòng chưa gửi lâu nhất — đó là \"consumer lag\" của outbox." }
          ]
        }
      ],

      refs: [
        { desc: "Các trạng thái, sliding window và mọi property cấu hình kèm giá trị mặc định." },
        { name: "Bắt đầu với Spring Boot 3 (Resilience4j)", desc: "Annotation, cấu hình YAML, actuator endpoint và thứ tự aspect." },
        { name: "Timeout, retry và backoff có jitter", desc: "Cách Amazon đặt timeout, chỉ cho retry ở một tầng và vì sao jitter quan trọng." },
        { name: "Exponential backoff và jitter", desc: "Mô phỏng so sánh không jitter, full jitter và decorrelated jitter." },
        { name: "Làm retry an toàn bằng API idempotent", desc: "Client request token, xử lý tham số không khớp và câu trả lời tương đương về ngữ nghĩa." },
        { name: "Thiết kế API vững và dễ đoán bằng idempotency", desc: "Thiết kế idempotency key từ một API thanh toán, kèm hướng dẫn retry và backoff." },
        { name: "Header HTTP Idempotency-Key (bản nháp IETF)", desc: "Nỗ lực chuẩn hoá: tính duy nhất của key, fingerprint, 409 khi dùng đồng thời, 422 khi payload không khớp." },
        { desc: "Ngữ nghĩa ON CONFLICT DO NOTHING / DO UPDATE — chính là atomic claim." },
        { name: "SELECT — mệnh đề khoá (SKIP LOCKED)", desc: "FOR UPDATE, NOWAIT và SKIP LOCKED, được relay của outbox sử dụng." },
        { name: "Pattern: transactional outbox", desc: "Vấn đề, lời giải, polling publisher và transaction log tailing." },
        { desc: "Choreography và orchestration với ví dụ order/customer." },
        { name: "Ứng dụng Strangler Fig", desc: "Pattern chuyển đổi dần dần đứng sau mục \"biết tên\"." },
        { name: "Designing Data-Intensive Applications — Chương 8, 9, 11, 12", desc: "Network không đáng tin và fencing, 2PC, change data capture, end-to-end argument." }
      ],

      qa: [
        { q: "Vì sao retry một call không idempotent là nguy hiểm, và điều gì khiến retry an toàn?", a: "Timeout không có nghĩa là thao tác thất bại — nó có thể đã thành công mà reply bị mất, nên retry mù quáng có thể áp dụng effect hai lần (charge hai lần). Retry an toàn khi thao tác idempotent: tự nhiên (PUT toàn bộ trạng thái, DELETE) hoặc được làm cho idempotent bằng idempotency key mà server kiểm tra trước khi hành động. Thêm backoff có jitter và giới hạn số lần retry, và chỉ retry lỗi tạm thời, để chính retry không biến thành một sự cố." },
        { q: "Vì sao claim idempotency phải là một INSERT trên unique constraint thay vì SELECT rồi INSERT?", a: "SELECT-rồi-INSERT là check-then-act: hai request đồng thời đều thấy \"không có\" trước khi bên nào kịp insert, và cả hai đều tiếp tục. <code>INSERT … ON CONFLICT DO NOTHING</code> trên một primary key để database làm trọng tài — đúng một request nhận 1 dòng và sở hữu công việc; các request khác nhận 0 và đọc dòng đang có. Bạn cũng có thể lock bằng SERIALIZABLE hoặc advisory lock, nhưng unique constraint là cách đơn giản nhất, rẻ nhất và khó làm sai nhất." },
        { q: "Một request crash sau khi claim key; dòng bị kẹt ở IN_PROGRESS. Phục hồi thế nào?", a: "Cho claim một lease (<code>locked_until</code>). Tới khi nó hết hạn, các retry nhận 409 vì owner có thể chỉ đang chậm. Sau khi hết hạn, một retry tiếp quản bằng UPDATE có điều kiện (<code>WHERE status = 'IN_PROGRESS' AND locked_until &lt; now()</code>) mà chỉ một request thắng được. Lần ghi cuối có điều kiện <code>owner = me</code>, một fencing token, nên owner cũ bị dừng không thể hoàn tất thêm lần nữa. Cách này chỉ an toàn nếu effect commit atomic cùng COMPLETED; với effect bên ngoài, bạn phải hỏi nhà cung cấp chuyện gì đã xảy ra trước khi làm lại." },
        { q: "Outbox hay two-phase commit: vì sao microservice chuộng outbox?", a: "2PC cho atomic commit giữa DB và broker, nhưng participant giữ lock trong lúc chưa chắc kết quả, coordinator lỗi có thể chặn họ, nó thêm latency cho mọi transaction, và nhiều broker cùng managed service không hỗ trợ XA. Outbox chỉ dùng một local transaction và publish bất đồng bộ, nên đơn giản và vững; cái giá là eventual consistency (event tới muộn một chút) và at-least-once delivery, mà consumer phải xử lý idempotent." },
        { q: "Saga đánh đổi những gì, và khi nào chọn choreography hay orchestration?", a: "Saga cho bạn một giao dịch nghiệp vụ qua nhiều service mà không cần distributed lock, nhưng không có isolation: giao dịch khác thấy trạng thái trung gian (đã charge nhưng chưa giao), và \"undo\" là một compensation phải được thiết kế, idempotent và retry tới khi thành công; các biện pháp đối phó gồm semantic lock (trạng thái PENDING) và sắp xếp để bước rủi ro nhất đi trước. Choreography hợp với luồng ngắn, ít bên tham gia — không có thành phần trung tâm, nhưng luồng bị giấu trong các listener và dễ sinh phụ thuộc vòng. Orchestration hợp với luồng dài hoặc nhiều bước — trạng thái rõ ràng, dễ giám sát và đặt timeout, đổi lại có một orchestrator trung tâm mà bản thân nó cũng phải đáng tin." },
        { q: "Mô tả các trạng thái của circuit breaker và mỗi trạng thái bảo vệ điều gì.", a: "CLOSED: call đi qua và kết quả được ghi vào một sliding window. Khi tỉ lệ lỗi (hoặc call chậm) trên ít nhất minimum number of calls vượt ngưỡng, nó chuyển OPEN: call lỗi ngay lập tức, bảo vệ dependency khỏi thêm tải và bảo vệ thread của bên gọi khỏi phải chờ timeout. Sau wait duration nó chuyển HALF_OPEN và cho vài trial call đi qua; tỉ lệ lỗi của chúng quyết định quay về CLOSED hay OPEN. Tinh chỉnh là một sự đánh đổi: breaker nhạy thì cắt tải sớm nhưng dễ nhảy vì nhiễu." },
        { q: "Vì sao cần thêm jitter vào exponential backoff?", a: "Khi nhiều client lỗi cùng một lúc (dependency restart, network chập chờn), riêng exponential backoff khiến tất cả retry vào cùng những thời điểm — các đỉnh đồng bộ có thể đánh gục service đang hồi phục lần nữa. Jitter ngẫu nhiên hoá mỗi khoảng chờ nên cùng số retry đó được trải ra theo thời gian. Jitter không giảm số lần retry; muốn vậy bạn cần giới hạn retry, retry budget hoặc circuit breaker." },
        { q: "Idempotency có giống exactly-once không?", a: "Không. Trên một network không đáng tin, bạn không thể đảm bảo một message được giao đúng một lần: bạn chọn at-most-once (có thể mất) hoặc at-least-once (có thể trùng). Idempotency làm cho việc xử lý bản trùng trở nên vô hại, nên at-least-once delivery + xử lý idempotent cho kết quả <i>effectively-once</i>. Exactly-once của Kafka chỉ bao read-process-write từ Kafka sang Kafka, không bao database của bạn hay một API bên ngoài." },
        { q: "Tầng idempotency nên lưu và replay những kết quả nào?", a: "Lưu kết quả xác định: thành công và từ chối nghiệp vụ như không đủ số dư — một lần retry phải nhận cùng câu trả lời, không phải câu khác vì số dư đã đổi. Đừng lưu lỗi tạm thời (timeout, 503, lỗi kết nối) khi chưa có effect nào xảy ra; hãy nhả claim để lần retry làm được việc. 5xx không rõ nguyên nhân giữa chừng một effect là trường hợp khó: hoặc làm effect atomic cùng kết quả được lưu, hoặc lưu lỗi và yêu cầu key mới, như một số API thanh toán làm." },
        { q: "Inbox (bảng processed-message) là gì và vì sao chỉ outbox thôi là chưa đủ?", a: "Outbox ngăn mất event nhưng giao ít nhất một lần: relay crash, producer retry hoặc consumer chết trước khi commit offset đều gây bản trùng. Inbox là lớp bảo vệ phía consumer: chèn message id có primary key trong cùng transaction với effect, và bỏ qua khi nó đã tồn tại. Kết hợp lại, chúng cho không mất và không effect kép, miễn là effect nằm trong cùng database với inbox." },
        { q: "Cùng idempotency key, payload khác — server nên làm gì?", a: "Từ chối, thường bằng 422 Unprocessable Content, như bản nháp Idempotency-Key của IETF đề xuất. Replay response đã lưu sẽ báo cho client rằng request mới đã thành công trong khi nó chưa từng chạy. Phát hiện bằng cách lưu một fingerprint (hash của các field quan trọng) cùng key và so sánh ở mọi lần thử." },
        { q: "Effect thanh toán của bạn là một call tới bộ xử lý thẻ bên ngoài. Làm sao để retry an toàn?", a: "Bạn không thể commit lần charge bên ngoài và dòng dữ liệu của mình một cách atomic, nên hãy làm cho sự không chắc chắn trở nên tường minh: một state machine (ví dụ CLAIMED → CHARGE_SENT → COMPLETED / FAILED), một mã tham chiếu duy nhất gửi kèm lần charge (và idempotency key riêng của bộ xử lý nếu họ có), và một lần hỏi trước bất kỳ lần charge lại nào cho CHARGE_SENT bị kẹt — \"mã X đã đi qua chưa?\". Reconcile với báo cáo settlement của bộ xử lý để bắt những gì còn sót. Đừng bao giờ \"cứ retry lần charge\" sau một timeout." },
        { q: "Khi nào tách một monolith thành service là ý hay, và distributed monolith là gì?", a: "Tách khi một bounded context có team sở hữu rõ ràng, dữ liệu riêng và nhu cầu thật sự phải deploy hoặc scale độc lập; bắt đầu bằng một monolith được module hoá và tách theo các ranh giới đó. Cái giá là lỗi network, eventual consistency, debug phân tán và vận hành. Distributed monolith là tệ nhất của cả hai: các service dùng chung database, phải release cùng nhau, hoặc cần một chuỗi call đồng bộ cho mỗi request — đủ mọi chi phí của hệ phân tán, không có chút độc lập nào." }
      ],

      checklist: [
        "Tôi giải thích được ba điều mà một timeout có thể có nghĩa và vì sao điều đó bắt buộc phải có idempotency trước khi retry",
        "Retry tự viết của tôi dùng exponential backoff có jitter, giới hạn số lần thử, và chỉ retry lỗi tạm thời",
        "Tôi đã thấy các đỉnh retry đồng bộ khi không có jitter và tải được trải đều khi có jitter",
        "Tôi đã xem circuit breaker đi CLOSED → OPEN → HALF_OPEN → CLOSED trong actuator",
        "10 request đồng thời với cùng key tạo ra đúng một dòng payment (một 201, còn lại 409, sau đó là replay)",
        "Dùng lại một key với payload khác trả về 422",
        "Tôi đã kill app giữa request và phục hồi key IN_PROGRESS bị kẹt nhờ lease",
        "Tôi đã làm mất một event bằng dual write, rồi sửa bằng outbox và relay dùng SKIP LOCKED",
        "Consumer của tôi bỏ qua message trùng nhờ bảng processed_messages",
        "Tôi phác thảo được saga order → payment → inventory → shipping kèm compensation, cả theo choreography lẫn orchestration"
      ]
    }
  }
};
