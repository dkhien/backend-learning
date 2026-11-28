export default {
  id: "obs",
  title: "Observability",
  desc: "Tìm ra hệ thống production chậm hoặc lỗi ở đâu: metric, log và trace, percentile thay vì trung bình, SLO, cùng một stack thực hành (Micrometer, OpenTelemetry, Prometheus, Loki, Tempo, Grafana).",
  weeks: {
    "obs-w20": {
      num: "Tuần 20",
      title: "Observability: Metric, Log & Trace",
      subtitle: "Trả lời 'có hỏng không, hỏng ở đâu, vì sao' trong vài phút thay vì vài giờ",
      tagLabels: ["Observability", "~12 giờ"],
      objectives: [
        "Giải thích mỗi loại tín hiệu trả lời câu hỏi nào: metric (có gì sai không, nặng cỡ nào), trace (ở đâu), log (tại sao)",
        "Chọn alert và dashboard từ golden signals, RED cho service và USE cho resource; phát biểu một SLO cùng error budget của nó",
        "Giải thích vì sao p99 tốt hơn trung bình, và viết PromQL tính p99 theo endpoint từ histogram",
        "Instrument một app Spring Boot để metric, trace và log dùng chung trace_id, rồi xem chúng trong Grafana",
        "Đi từ alert tới root cause cho một đợt error tăng vọt và một endpoint chậm, và nhận ra N+1 trong waterfall của trace",
        "Gọi tên các cạm bẫy chính: label high-cardinality, sampling, mất propagation qua các hop async, PII trong log, alert fatigue"
      ],
      story: "Sáng thứ Hai, 10:40. Bộ phận hỗ trợ báo checkout đang chậm. Dashboard cho thấy CPU 20% và mọi pod đều <i>up</i>, nên trông chẳng có gì hỏng. Một kỹ sư grep log của sáu pod, người khác restart service, người thứ ba đổ lỗi cho database. Chín mươi phút sau mới có người nhận ra việc liệt kê đơn hàng chạy một vòng lặp bắn 40 query nhỏ, và những khách có đơn lớn là người phải chờ. Latency trung bình không hề nhúc nhích, nhưng <span class=\"term\" data-def=\"Thời gian phản hồi mà 99 trên 100 request nhanh hơn. 1% request chậm nhất mất ít nhất chừng đó.\">p99</span> vốn đã rất tệ từ đầu. Nếu <i>trace</i> được một request từ gateway tới database thì cùng phát hiện đó chỉ mất năm phút: waterfall cho thấy 40 span query giống hệt nhau nối đuôi, và log của đúng request đó nằm cách một cú click nhờ <span class=\"term\" data-def=\"Một id sinh ra tại điểm vào và được chép vào mọi span, dòng log và lời gọi downstream của một request, để sau này nối được mọi thứ về request đó.\">trace_id</span>.",
      intuition: {
        analogy: "Một bệnh viện. Metric là màn hình sinh hiệu ở quầy y tá: liếc một cái là biết bệnh nhân có nguy kịch không và nặng cỡ nào (nhịp tim, nhiệt độ). Trace là bệnh án của một lần khám: bệnh nhân đi qua những khoa nào, chờ ở mỗi nơi bao lâu. Log là ghi chú của bác sĩ: văn bản tự do, chi tiết, và giải thích vì sao. Bạn không bao giờ bắt đầu bằng việc đọc mọi ghi chú của cả bệnh viện; bạn bắt đầu từ màn hình, rồi rút một bệnh án, rồi đọc ghi chú của đúng bệnh nhân đó.",
        breaks: "Bệnh viện có một hồ sơ cho mỗi người và nhân viên biết tìm ở đâu. Trong phần mềm, một request đi qua nhiều service, 'bệnh nhân' được tạo ra và biến mất trong vài mili giây, và màn hình chỉ thấy số liệu tổng hợp. Ngoài ra, màn hình thì rẻ còn giữ mọi bệnh án và mọi ghi chú thì tốn tiền thật, nên ở production bạn sample trace, giới hạn label và bỏ bớt log nhiễu. Observability cũng là quyết định không giữ cái gì."
      },
      terms: [
        { term: "telemetry signal", def: "Dữ liệu mà hệ thống đang chạy phát ra về chính nó. Ba loại kinh điển là metric, log và trace. Observability nghĩa là bạn trả lời được những câu hỏi mới về hệ thống từ dữ liệu này mà không cần ship thêm code.", analogy: "Đồng hồ trên taplo xe cộng với hộp đen." },
        { term: "metric (và label)", def: "Một con số được tổng hợp theo thời gian, như số request mỗi giây hay kích thước pool hiện tại. Lưu rẻ và alert dễ. <b>Label</b> (tag) tách metric theo một chiều (uri, status). Mỗi tổ hợp giá trị label khác nhau là một time series riêng.", analogy: "Một chiếc đồng hồ tốc độ; label là mỗi làn đường một đồng hồ." },
        { term: "cardinality", def: "Số tổ hợp giá trị label khác nhau của một metric. Label như <code>uri</code> (vài chục giá trị) thì ổn; label như <code>user_id</code> hay URL thô chứa id (hàng triệu) tạo ra hàng triệu series và có thể làm sập backend metric. Đừng đưa giá trị không giới hạn vào label." },
        { term: "histogram và percentile", def: "Histogram đếm số quan sát trong từng bucket latency. Từ các bucket bạn ước lượng percentile: p50 là trung vị, p99 là giá trị mà 99% request nhanh hơn. Bucket của nhiều instance cộng lại được, còn bản thân percentile thì không bao giờ lấy trung bình được." },
        { term: "span và trace", def: "<b>Span</b> là một thao tác có đo thời gian (HTTP handler, một câu SQL, một lời gọi đi ra) với thời điểm bắt đầu, thời lượng, attribute và span cha. <b>Trace</b> là cây gồm mọi span của một request, hiển thị dạng waterfall. <b>Self time</b> của một span là thời lượng của nó trừ đi thời gian nằm ở các span con.", analogy: "Một chồng đồng hồ bấm giờ lồng nhau." },
        { term: "context propagation", def: "Cách trace_id và span id đi cùng request: trong HTTP header <code>traceparent</code> (W3C Trace Context) và, với messaging, trong header của message. Nếu một hop không chuyển tiếp chúng thì trace bị tách thành hai trace không liên quan." },
        { term: "structured logging và correlation", def: "Log dạng key=value hoặc JSON thay vì văn bản tự do, với <code>trace_id</code> và <code>span_id</code> trong mọi dòng (Spring Boot đưa chúng vào log pattern qua MDC). Correlation là thứ cho phép bạn đi từ một span tới đúng các dòng log của nó." },
        { term: "golden signals, RED, USE", def: "Bốn tín hiệu cần theo dõi cho hệ thống hướng người dùng: <b>latency, traffic, errors, saturation</b>. <b>RED</b> (Rate, Errors, Duration) là góc nhìn theo từng service cho ba tín hiệu đầu. <b>USE</b> (Utilization, Saturation, Errors) dành cho resource như CPU, connection pool hay thread pool." },
        { term: "SLI, SLO, SLA và error budget", def: "<b>SLI</b> là một tỉ lệ đo được (ví dụ phần trăm request dưới 300 ms). <b>SLO</b> là mục tiêu cho nó (99,5% trong 30 ngày). <b>SLA</b> là hợp đồng có hậu quả nếu vi phạm. <b>Error budget</b> là phần SLO cho phép lỗi (0,5%); nó biến độ tin cậy thành thứ bạn có thể tiêu cho các lần release rủi ro hoặc để dành." },
        { term: "sampling (head vs tail)", def: "Chỉ giữ một phần trace. <b>Head</b> sampling quyết định ngay khi request bắt đầu (rẻ, nhưng mù: có thể vứt đúng trace bị lỗi). <b>Tail</b> sampling quyết định sau khi trace hoàn tất (giữ được mọi trace lỗi và chậm, nhưng cần collector đệm cả trace).", analogy: "Quyết định quay phim mỗi khách thứ 10, so với quay tất cả rồi chỉ giữ những cuốn băng thú vị." },
        { term: "open observability stack", def: "Ví dụ thực hành của tuần này. App được instrument bằng <b>Micrometer</b> và <b>OpenTelemetry</b>; metric đi vào <b>Prometheus</b> (query bằng PromQL), log vào <b>Loki</b>, trace vào <b>Tempo</b>, và <b>Grafana</b> hiển thị cả ba và liên kết chúng. OTLP là giao thức truyền telemetry. Mỗi mảnh đều thay được, và bạn tự vận hành tất cả." },
        { term: "exemplar", def: "Một trace_id mẫu gắn vào một bucket của histogram, để trên đồ thị latency bạn nhảy thẳng từ 'đợt tăng này' tới một trace nằm trong đợt tăng đó." }
      ],
      ddiaFoundations: {
        chapter: "Chương 1 (Describing Performance), Chương 8 (Unreliable Networks, Detecting Faults), Chương 11 (consumer offset trong Partitioned Logs)",
        ideas: [
          "Thời gian phản hồi là một phân phối chứ không phải một con số. Cùng một request lặp lại cho thời gian khác nhau, nên hãy báo cáo percentile: trung vị (p50) cho thấy request điển hình, p95/p99/p999 cho thấy cái đuôi. Trung bình không cho biết bao nhiêu người dùng bị ảnh hưởng.",
          "Tail latency quan trọng hơn vẻ ngoài vì fan-out: nếu một thao tác của người dùng gọi nhiều backend song song thì nó chậm bằng lời gọi chậm nhất, nên một request backend chậm dù hiếm (1%) cũng ảnh hưởng một phần lớn thao tác người dùng. Đó là tail latency amplification.",
          "Percentile từ nhiều máy không lấy trung bình được. Để gộp, bạn phải cộng các histogram gốc (số đếm bucket) rồi tính percentile trên tổng. Đó chính xác là việc histogram_quantile trên các bucket đã cộng làm.",
          "Trên network, không có phản hồi có thể nghĩa là request bị mất, node đã chết, node chậm, hoặc chỉ phản hồi bị mất, và bạn không phân biệt được. Công cụ thực tế duy nhất là timeout, và giá trị đúng là sự đánh đổi giữa phát hiện lỗi nhanh và việc tuyên bố nhầm một node chậm là đã chết. Không có metric và trace thì bạn không tune được nó.",
          "Consumer đọc một log theo dõi vị trí của mình bằng offset, nên khoảng cách giữa offset mới nhất và offset của consumer (lag) là thước đo trực tiếp, rẻ, cho biết consumer có theo kịp không. Lag tăng là tín hiệu saturation của mọi pipeline streaming."
        ],
        read: "Ch 1: 'Describing Performance' (percentile, tail latency amplification). Ch 8: 'Unreliable Networks' và 'Timeouts and Unbounded Delays'. Ch 11: 'Consumer offsets' (partitioned logs)."
      },
      labs: [
        {
          title: "Instrument app Spring Boot và xem metric, trace, log",
          goal: "Chạy một app Spring Boot xuất metric và trace sang Grafana, rồi tìm cùng một request trong metric, trace và dòng log thông qua trace_id.",
          setup: {
            desc: "Phiên bản mục tiêu: Spring Boot 3.2 tới 3.5 (tên property bên dưới dành cho Boot 3.x; Boot 4 đổi tên các property tracing OTLP và các starter, nên hãy theo tài liệu của nó). Java 17+. Một container all-in-one cho bạn Grafana, Prometheus, Loki và Tempo. Port được tài liệu hóa của grafana/otel-lgtm: 3000 (Grafana UI), 4317 (OTLP gRPC), 4318 (OTLP HTTP). Port 3100 (port HTTP của Loki, dùng cho log appender trong lab này) được đặt trong config Loki của image nhưng không được liệt kê trong README, nên nếu việc đẩy log lỗi hãy xem 'docker logs lgtm'.",
            steps: [
              { text: "Khởi động stack observability. Grafana: http://localhost:3000 (đăng nhập admin / admin):" },
              { text: "Khởi động PostgreSQL với pg_stat_statements được preload (dùng ở lab 3):" },
              { text: "Tạo project Spring Boot 3.x (web, data-jpa, actuator, postgresql) và thêm các dependency này vào pom.xml:" },
              { text: "src/main/resources/application.yml (metric đi ra qua OTLP, endpoint Prometheus vẫn còn để kiểm tra):" },
              { text: "src/main/resources/logback-spring.xml (console giữ pattern mặc định của Boot, có [traceId-spanId] khi bật tracing; một appender thứ hai đẩy các dòng log sang Loki; batchTimeoutMs giúp chúng xuất hiện trong vài giây, mặc định của 1.5.x là 60 s):" },
              { text: "Domain: Order, OrderItem và repository, mỗi cái một file (one-to-many lazy chính là thứ làm N+1 có thể xảy ra):" },
              { text: "Controller có endpoint liệt kê và endpoint thanh toán có thể được cho lỗi theo ý muốn. Observation tạo ra một span (và một metric) tên payment.charge:" }
            ]
          },
          explore: [
            { text: "Chạy app và gọi endpoint liệt kê vài lần. Sau đó xem các metric thô mà chính app phơi ra.", note: "Đây là định dạng pull mà Prometheus scrape. Trong lab này cùng các con số đó được đẩy sang Grafana qua OTLP mỗi 10 giây, nên hãy chờ tới 20 giây để chúng xuất hiện." },
            { text: "Trong Grafana mở Explore, chọn data source Prometheus và chạy query bên dưới.", predict: { ask: "Bạn đã gọi GET /orders 10 lần. Các series sẽ có những label nào, và counter hiện giá trị bao nhiêu?", answer: "Mỗi tổ hợp label là một series, ví dụ uri=\"/orders\", method=\"GET\", status=\"200\" với giá trị khoảng 10 (cộng các series riêng cho uri khác như /actuator/prometheus, có số đếm riêng). Label tách một metric thành nhiều time series, đó là lý do label không giới hạn rất nguy hiểm." }, note: "Nếu không thấy series, hãy tìm 'http_server_requests' trong metric browser của Explore. Việc đổi tên từ OTLP sang Prometheus có thể hơi khác giữa các phiên bản; hãy dùng đúng tên bạn tìm thấy trong các query của tuần này." },
            { text: "Mở Explore với data source Tempo, dùng Search và lọc service name = orders-app, rồi mở trace mới nhất của GET /orders.", predict: { ask: "Bạn kỳ vọng bao nhiêu span cho một request GET /orders khi database có 200 đơn hàng?", answer: "Một span server cho HTTP request, cộng một span query cho SELECT orders, cộng một span query cho mỗi đơn để lấy items: 201 span tên query, vì controller đụng vào items lazy của từng đơn. datasource-micrometer còn thêm một span result-set cho mỗi query và một span connection, nên trace có tổng cộng khoảng 400 span." }, note: "Span server có tên http get /orders. Bấm vào một span tên query: attribute jdbc.query[0] chứa câu SQL, và waterfall hiện mỗi query là một thanh ngắn." },
            { text: "Tìm cùng request đó trong log. Đầu tiên đọc dòng ở console, rồi query Loki trong Explore (data source Loki) theo trace id bạn thấy trong span.", note: "Console tự hiện tên app và [traceId-spanId] vì Micrometer Tracing có trong classpath (pattern mặc định của Boot 3.2+). Dòng trong Loki có cùng trace id, đó là cách một dòng log gắn với đúng một request xuyên qua nhiều service." },
            { text: "Dừng stack bằng docker stop lgtm, rồi gọi lại GET /orders và quan sát console của app.", note: "App vẫn trả 200; bạn thấy warning 'Failed to publish metrics' và error 'Failed to export spans', nhưng không request nào fail. Pipeline observability không bao giờ được làm sập app: việc export telemetry là bất đồng bộ và best-effort, mất nó chỉ nên làm bạn mất khả năng nhìn, không phải mất availability. Container được chạy với --rm, nên hãy chạy lại lệnh docker run của nó trước lab tiếp theo." }
          ],
          hints: [
            { label: "Không có metric trong Grafana", body: "Chờ hai chu kỳ export (step là 10s). Kiểm tra app không log lỗi kết nối tới localhost:4318, container có expose 4318, và tìm trong metric browser các tên chứa http_server. Nếu tên có hậu tố đơn vị khác thì hãy đặt base-time-unit: seconds như đã cho." },
            { label: "Không có span query trong trace", body: "Spring Boot thuần không trace JDBC. Dependency datasource-micrometer-spring-boot bọc DataSource và tạo các span query. Hãy chắc nó có trong classpath và app đã được build lại." },
            { label: "Không có traceId trong dòng log", body: "Trace id chỉ xuất hiện khi có span đang active và khi tracing bridge có trong classpath. Các dòng log lúc khởi động không có trace. Nếu bạn đã thay pattern console của Boot, hãy thêm lại các field correlation." },
            { label: "Loki không có gì", body: "Xem 'docker logs lgtm' để tìm lỗi ở port 3100 và chắc là port đã được map. Không có nó bạn vẫn làm được phần còn lại của tuần: đọc các dòng ở console, chúng mang cùng trace id." }
          ]
        },
        {
          title: "Lần theo một lỗi được inject từ alert tới dòng log",
          goal: "Bắt đầu từ query error rate như một alert sẽ làm, tìm trace lỗi, xác định span lỗi và đọc đúng dòng log của request đó.",
          setup: {
            desc: "Cùng app và stack như lab 1. Endpoint pay sẽ lỗi với xác suất bạn chọn.",
            steps: [
              { text: "Ở terminal thứ hai, tạo khoảng hai phút traffic mà chừng 30% thanh toán bị lỗi, và chạy các query trong lúc nó đang chạy:" }
            ]
          },
          explore: [
            { text: "Tính tỉ lệ lỗi theo uri, đúng như một alert rule sẽ làm, trong Explore với data source Prometheus.", predict: { ask: "Bạn kỳ vọng giá trị nào cho uri /orders/{id}/pay, và label nào cho bạn uri dạng template thay vì id thật?", answer: "Khoảng 0,3 (tỉ lệ lỗi đã inject; trên cửa sổ một phút nó dao động quanh giá trị đó). Spring ghi route template /orders/{id}/pay, không phải /orders/1/pay, nên label uri vẫn có cardinality thấp. Đừng bao giờ đưa id thô vào label của metric." }, note: "Đây là một triệu chứng (người dùng nhận 500). Một alert theo nguyên nhân như 'CPU trên 80%' sẽ không hề kêu." },
            { text: "Nhảy sang trace. Trong Tempo Explore, chuyển sang tab TraceQL và lọc theo lỗi, rồi mở một kết quả.", note: "Metric cho bạn biết có gì đó sai và nặng cỡ nào; giờ trace cho biết sai ở đâu." },
            { text: "Trong waterfall, tìm span đỏ sâu nhất và đọc attribute cùng event của nó.", predict: { ask: "Những span nào được đánh dấu lỗi, và cái nào là nguồn gốc?", answer: "Span payment.charge (nguồn gốc, nó ghi nhận IllegalStateException) và span cha là HTTP server span tên http post /orders/{id}/pay, kết thúc với status 500. Span cha chỉ kế thừa lỗi; span đỏ sâu nhất là nơi cần nhìn." } },
            { text: "Sao chép trace id của trace đó và query Loki theo nó, rồi đọc dòng ERROR.", note: "Bạn sẽ thấy dòng INFO 'paying order' và dòng ERROR 'payment failed' kèm stack trace, cùng trace id. Tại sao thì log trả lời; ở đâu thì trace trả lời; nặng cỡ nào thì metric trả lời." },
            { text: "Viết ra, mỗi cái một câu, alert bạn sẽ dùng để page và các panel dashboard bạn đặt cạnh nó.", note: "Gợi ý: page khi 'tỉ lệ lỗi của POST /orders/{id}/pay trên 5% trong 5 phút' (triệu chứng, gắn với SLO). Panel: RED cho service (rate, tỉ lệ lỗi, p99 theo uri), saturation (Hikari pending, GC pause), và deploy annotation để thấy có release nào đi trước đợt tăng không." }
          ],
          hints: [
            { label: "TraceQL không trả về gì", body: "Mở rộng khoảng thời gian, và kiểm tra đúng resource attribute: nó lấy từ spring.application.name, nên service.name là orders-app. Bạn cũng có thể dùng tab Search và đặt Status = error." },
            { label: "Error ratio không có dữ liệu", body: "rate() cần ít nhất hai mẫu trong cửa sổ. Dùng [5m] cho lần xem đầu, hoặc cứ tạo traffic trong khi query." },
            { label: "Span không đỏ", body: "Lỗi được ghi nhận vì exception thoát ra khỏi observe(). Nếu bạn bắt nó bên trong lambda thì span kết thúc thành công." }
          ]
        },
        {
          title: "Tìm endpoint chậm (N+1) bằng p99, trace và metric Hikari",
          goal: "Đi từ p99 tệ của một endpoint tới các span query lặp lại trong trace, xác nhận ở database, fix bằng JOIN FETCH và verify bằng chính các tín hiệu đó.",
          setup: {
            desc: "Cùng app. Pool cố ý nhỏ (maximum-pool-size: 5) và tải chạy 10 request song song. Giữ tải chạy trong lúc bạn xem (metric được export mỗi 10 s); dừng bằng Ctrl+C, hoặc chạy lại nếu nó đã xong.",
            steps: [
              { text: "Bật pg_stat_statements trong database shop và xóa bộ đếm của nó:" },
              { text: "Chạy tải vào endpoint liệt kê:" }
            ]
          },
          explore: [
            { text: "Trong lúc tải đang chạy, tính p99 theo uri từ các bucket histogram trong Grafana.", note: "Cộng các bucket qua các instance trước (sum by le), rồi mới lấy quantile. Lấy trung bình p99 của nhiều pod cho ra một con số không phải percentile thật nào cả." },
            { text: "Xem pool Hikari trong lúc tải chạy.", predict: { ask: "Với 10 request đồng thời và pool 5, hikaricp_connections_pending sẽ hiện gì, và vì sao latency tăng ngay cả trước khi câu SQL đầu tiên chạy?", answer: "Pending vượt 0 (tới khoảng 5): với open-in-view (bật mặc định), Hibernate session, cùng với connection của nó, thường bị giữ từ query đầu tiên tới khi request kết thúc, nên 10 request tranh 5 connection và số còn lại phải chờ. Trong trace, thời gian chờ nằm bên trong span connection: event acquired của nó đến muộn và query đầu tiên chỉ bắt đầu sau đó. Đây không phải query SQL chậm. Pool saturation và N+1 cộng dồn lên nhau: nhiều query hơn mỗi request nghĩa là connection bị giữ lâu hơn." }, note: "Pending lớn hơn không kéo dài là tín hiệu saturation: request đang xếp hàng. Tăng kích thước pool không tự động là cách fix, vì khi đó Postgres nhận nhiều việc đồng thời hơn." },
            { text: "Mở một trace chậm của GET /orders từ Tempo (ví dụ bằng query TraceQL bên dưới) và đọc waterfall.", note: "Chỉnh ngưỡng cho hợp máy của bạn. So sánh self time của span server với các span con. Bạn sẽ thấy một span query rồi tới một bậc thang các span query giống hệt nhau, mỗi cái ngắn. Bậc thang đó là dấu hiệu của N+1." },
            { text: "Xác nhận từ phía database câu lệnh nào chiếm phần lớn.", note: "Kỳ vọng: câu lệnh order_items có số calls rất lớn và thời gian trung bình rất nhỏ. Đó là 'query nhanh nhưng gọi quá nhiều', không index hay tune EXPLAIN nào sửa được." },
            { text: "Sửa: lấy luôn items trong cùng một query. Thêm method này vào OrderRepository, gọi nó trong controller thay cho findByUserId, restart, reset pg_stat_statements và chạy lại đúng tải đó.", note: "Import Query từ org.springframework.data.jpa.repository (không phải jakarta.persistence). Hibernate 6 (Boot 3) tự loại bỏ các dòng cha bị lặp. Với collection lớn nên dùng batch fetching hoặc projection thay vì một join quá béo." },
            { text: "Verify bằng chính các tín hiệu bạn đã dùng để tìm ra vấn đề.", predict: { ask: "Sau khi fix, điều gì đổi ở p99, ở trace, ở pg_stat_statements và ở hikaricp_connections_pending?", answer: "p99 của /orders giảm mạnh; trace chỉ còn một span query thay vì khoảng 201; pg_stat_statements cho thấy tổng số calls ít hơn nhiều; pending giảm vì mỗi request giữ connection ngắn hơn. Nếu thay vào đó self time của span server lớn, công cụ tiếp theo sẽ là CPU profiler / flame graph, vì thời gian nằm trong code của chính bạn." } }
          ],
          hints: [
            { label: "p99 trông phẳng hoặc thiếu span", body: "Trên laptop nhanh, 201 query nhỏ vẫn có thể nhanh: tăng vòng lặp seed lên 500 đơn. Điều quan trọng là mức thay đổi tương đối trước và sau khi fix. Với sampling 100% dưới tải, hàng đợi của exporter cũng có thể làm rơi span, đó là một lý do hệ thống production phải sample; bạn cũng có thể giới hạn loại span JDBC mà datasource-micrometer tạo ra (xem README của nó)." },
            { label: "Pending luôn bằng 0", body: "Dùng xargs -P 20 và giữ maximum-pool-size là 5. Pending chỉ xuất hiện khi số request đồng thời vượt pool." },
            { label: "Không thấy query trong pg_stat_statements", body: "Extension phải được tạo trong đúng database bạn kết nối và server phải khởi động với shared_preload_libraries=pg_stat_statements (như trong lệnh docker của lab 1). Reset, chạy lại tải, query lại." }
          ]
        }
      ],
      refs: [
        { desc: "Vì sao bạn cộng các bucket rồi tính quantile trên tổng, thay vì lấy trung bình percentile." },
        { desc: "Selector, rate(), aggregation, histogram_quantile." },
        { desc: "Micrometer Tracing, cầu nối OpenTelemetry và các property tracing cho phiên bản Boot của bạn." },
        { desc: "Span, context propagation và attribute." },
        { desc: "Image all-in-one gồm Loki, Grafana, Tempo và Prometheus dùng trong các lab." },
        { desc: "Ngôn ngữ query để tìm trace theo attribute của span, status và duration." },
        { desc: "Bốn golden signals và alert theo triệu chứng." },
        { desc: "SLI, SLO và vì sao dùng percentile." },
        { desc: "Utilization, saturation, errors cho mọi resource." },
        { desc: "Percentile hiệu năng, network không đáng tin và consumer offset." },
        { desc: "Layout waterfall và self-time của simulation obs-trace lấy cảm hứng từ các trình xem này (chỉ ý tưởng, không dùng lại code)." }
      ],
      qa: [
        { q: "Alert p99 latency của một service kêu. Bạn điều tra thế nào?", a: "Bắt đầu từ metric để khoanh phạm vi: tách p99 theo endpoint và xem traffic, errors, saturation trên dashboard RED/USE, ghi lại thời điểm bắt đầu và xem có deploy marker nào trùng không. Sau đó mở một trace chậm của endpoint đó và đọc waterfall: so self time của từng span với các span con để thấy thời gian đi đâu (nhiều span DB giống nhau gợi ý N+1, một lời gọi ra ngoài dài là dependency chậm, một khoảng trống trước query đầu tiên là pool bị saturation). Xác nhận bằng các tín hiệu saturation (Hikari pending, GC pause, thread pool, consumer lag) và database (pg_stat_statements), dùng log theo trace_id để giải thích, rồi mitigate và verify bằng chính các tín hiệu đó. Nếu self time nằm trong code của bạn thì công cụ tiếp theo là profiler." },
        { q: "Vì sao nhìn p99 thay vì latency trung bình?", a: "Trung bình che mất cái đuôi: vài phần trăm request rất chậm hầu như không làm nó nhúc nhích, nhưng đó là người dùng thật, và với fan-out một lời gọi chậm làm chậm cả thao tác của người dùng (tail latency amplification). Percentile mô tả phân phối: p50 là request điển hình, p99 là trải nghiệm của 1% kém may. Đánh đổi là percentile tốn kém hơn (histogram), cần đủ traffic mới ổn định, và không lấy trung bình giữa các instance được; bạn cộng các bucket rồi mới tính quantile." },
        { q: "RED và USE: khi nào dùng cái nào?", a: "RED (Rate, Errors, Duration) mô tả một service từ góc nhìn các request của nó, nên khớp với triệu chứng người dùng thấy và là thứ bạn alert. USE (Utilization, Saturation, Errors) mô tả một resource như CPU, connection pool hay thread pool và là thứ bạn kiểm tra khi truy tìm nguyên nhân. Trên thực tế bạn alert theo triệu chứng RED và dùng USE để giải thích chúng. Saturation (hàng đợi, pending connection, consumer lag) là thứ hay bị bỏ sót nhất." },
        { q: "SLI, SLO và error budget là gì, và chúng thay đổi quyết định thế nào?", a: "SLI là tỉ lệ đo được (ví dụ request dưới 300 ms và không phải 5xx), SLO là mục tiêu (99,5% trong 30 ngày), error budget là phần còn được phép lỗi (0,5%). Budget biến độ tin cậy thành một đồng tiền chung: khi còn budget bạn có thể ship các thay đổi rủi ro, khi nó đang cháy nhanh thì bạn chậm lại và sửa độ tin cậy. Alert theo burn rate của budget (cháy nhanh thì page, cháy chậm thì tạo ticket), không alert mọi dao động nhỏ. SLA là phiên bản hợp đồng, thường lỏng hơn SLO nội bộ." },
        { q: "Sampling hoạt động thế nào, và đánh đổi giữa head và tail sampling là gì?", a: "Giữ mọi trace thì đắt, nên bạn giữ một phần. Head sampling quyết định khi request bắt đầu (ví dụ 10%): rẻ và đơn giản, nhưng quyết định trước khi biết request có lỗi hay chậm không, nên có thể vứt đúng những trace bạn cần. Tail sampling quyết định sau khi trace hoàn tất và giữ được mọi trace lỗi và chậm cộng một phần nhỏ trace bình thường, nhưng cần một collector đệm cả trace, tốn thêm bộ nhớ và thêm một thành phần. Nhiều team bắt đầu với head sampling và chuyển sang tail sampling khi trace lỗi bị thiếu." },
        { q: "Cardinality của metric là gì và vì sao nó gây hại?", a: "Mỗi tổ hợp giá trị label khác nhau là một time series riêng được lưu và index trong bộ nhớ. Các label như uri (dạng template), status hay method bị chặn; user_id, session id, URL thô chứa id hay thông điệp lỗi tự do thì không, và có thể tạo hàng triệu series, làm chậm query và cạn tài nguyên backend. Hãy đặt chi tiết không giới hạn vào trace và log, vốn được thiết kế để chứa dữ liệu theo từng request, và giữ label của metric ở các tập liệt kê nhỏ." },
        { q: "Stack Grafana (Prometheus, Loki, Tempo) so với một APM thương mại như Dynatrace?", a: "Stack mở có tính ghép nối và dựa trên chuẩn: instrument bằng OpenTelemetry, không bị khóa vào vendor, kiểm soát hoàn toàn retention và chi phí, nhưng bạn tự vận hành, scale, nối các mảnh và viết logic alert. APM thương mại gói sẵn auto-instrumentation (một agent tự khám phá service và dependency với rất ít code), một UI duy nhất và phân tích root cause có AI hỗ trợ, đổi lại là chi phí license và mô hình dữ liệu độc quyền. Các tín hiệu và quy trình điều tra là như nhau; thứ bạn trả khác nhau là tiền so với công sức vận hành và khả năng di chuyển." },
        { q: "Trace bị đứt ở Kafka consumer: trace của producer và công việc của consumer hiện thành hai trace. Vì sao và sửa thế nào?", a: "Context propagation đi theo request: HTTP dùng header traceparent, còn messaging cần cùng context đó trong header của message. Nếu producer không inject hoặc consumer không extract (hoặc một bước trung gian dựng lại message và làm rơi header), consumer sẽ bắt đầu một trace mới. Sửa bằng cách bật Kafka instrumentation hoặc Micrometer observation ở cả template của producer lẫn listener của consumer, và giữ header khi bạn forward hoặc biến đổi message. Công việc async trên thread pool cũng gặp đúng vấn đề này: context phải được sao chép sang thread khác." },
        { q: "Vì sao không được log PII hay secret, và thay vào đó làm gì?", a: "Log được sao chép tới nhiều nơi, giữ lâu và nhiều người đọc, nên dữ liệu cá nhân hay token trong log trở thành rò rỉ và vấn đề tuân thủ rất khó dọn. Hãy log các định danh an toàn (id nội bộ, trace_id), che hoặc hash các field nhạy cảm, và tránh log nguyên body request. Dùng structured logging để có thể bỏ hoặc che từng field cụ thể một cách tập trung." },
        { q: "Làm sao tránh alert fatigue?", a: "Chỉ page cho các triệu chứng cần người xử lý ngay và gắn với SLO (tỉ lệ lỗi, percentile latency, burn rate của budget), không page theo nguyên nhân như CPU hay một pod restart. Mỗi page cần một runbook và một người chịu trách nhiệm; alert không ai xử lý thì bị xóa hoặc chuyển thành ticket. Dùng for-duration và cửa sổ burn-rate để bỏ qua các dao động nhỏ, và rà soát alert ồn sau mỗi sự cố. Quá nhiều alert tự nó là rủi ro độ tin cậy vì alert thật sẽ bị bỏ qua." }
      ],
      checklist: [
        "Tôi nói được metric, trace và log mỗi loại trả lời câu hỏi nào, và vì sao trace_id thuộc về mọi dòng log",
        "Tôi viết được PromQL cho tỉ lệ lỗi theo uri và cho p99 theo uri từ các bucket histogram",
        "Tôi giải thích được vì sao percentile không lấy trung bình được và vì sao p99 quan trọng khi có fan-out",
        "Tôi phát biểu được một SLO cùng error budget của nó và nói được mình sẽ alert theo cái gì",
        "Tôi đã chạy stack Grafana, instrument app Spring và tìm một request trong metric, trace và log",
        "Tôi đã lần một lỗi được inject từ query tỉ lệ lỗi tới span lỗi rồi tới dòng log",
        "Tôi đã nhận ra N+1 trong waterfall, xác nhận bằng pg_stat_statements, sửa và verify p99 cùng Hikari pending",
        "Tôi gọi tên được bốn cạm bẫy: high cardinality, điểm mù của sampling, mất propagation, PII trong log"
      ]
    }
  }
}
