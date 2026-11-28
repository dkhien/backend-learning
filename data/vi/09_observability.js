
export default {
  id: "obs",
  title: "Observability",
  desc: "Tìm ra hệ thống production chậm hoặc lỗi ở đâu: metric, log và trace, percentile thay vì trung bình, SLO, cùng một stack thực hành (Micrometer, OpenTelemetry, Prometheus, Loki, Tempo, Grafana).",
  weeks: {
    "obs-w20": {
      num: "Tuần 20",
      title: "Observability: Metric, Log & Trace",
      subtitle: "Trả lời 'có hỏng không, ở đâu, vì sao' trong vài phút",
      tagLabels: ["Observability", "~12 giờ"],
      objectives: [
        "Ghép mỗi tín hiệu với câu hỏi của nó: metrics, traces, logs",
        "Viết PromQL cho error ratio và p99 mỗi endpoint",
        "Nối metrics, traces, logs bằng trace_id trong Grafana",
        "Lần từ error spike và N+1 đến nguyên nhân gốc"
      ],
      story: "10:40 sáng thứ Hai: checkout chậm, nhưng CPU 20% và mọi pod đều up. Chín mươi phút grep sau, một trace cho thấy 40 query giống hệt. Thử các mô phỏng bên dưới.",
      intuition: {
        analogy: "Một bệnh viện: metrics là máy theo dõi sinh hiệu, trace là hồ sơ một bệnh nhân, log là ghi chú của bác sĩ. Đọc theo thứ tự đó.",
        breaks: "Giữ mọi hồ sơ và ghi chú rất tốn tiền, nên production sample trace và bỏ log ồn."
      },
      terms: [
        {
          term: "metric (và label)",
          def: "Một con số theo thời gian. Label tách nó theo chiều, như uri hay status."
        },
        {
          term: "cardinality",
          def: "Số tổ hợp label khác nhau. Label user_id tạo hàng triệu series và làm sập backend."
        },
        {
          term: "histogram và percentile",
          def: "Đếm request theo bucket độ trễ. p99: 99% nhanh hơn. Cộng bucket, đừng lấy trung bình percentile."
        },
        {
          term: "span và trace",
          def: "Span là một bước có đo thời gian; trace gồm các span của một request.",
          analogy: "đồng hồ bấm giờ lồng nhau"
        },
        { term: "context propagation", def: "Trace id đi trong header; hop nào làm rơi nó thì trace bị đứt." },
        {
          term: "golden signals, RED, USE",
          def: "Latency, traffic, errors, saturation. RED theo service; USE theo resource."
        },
        {
          term: "SLI, SLO, SLA và error budget",
          def: "SLI là số đo, SLO là mục tiêu, error budget là phần được phép lỗi."
        },
        { term: "sampling (head vs tail)", def: "Giữ một phần trace. Head quyết sớm; tail giữ mọi lỗi." }
      ],
      ddiaFoundations: {
        chapter: "Ch 1, 8, 11",
        ideas: [
          "Response time là một phân phối, nên báo percentile, không báo trung bình.",
          "Fan-out làm lời gọi chậm hiếm gặp ảnh hưởng nhiều thao tác: tail latency bị khuếch đại.",
          "Không lấy trung bình percentile giữa các máy; cộng bucket histogram."
        ],
        read: "Chương 1, 8 và 11"
      },
      labs: [
        {
          title: "Instrument app Spring Boot và xem metric, trace, log",
          goal: "Tìm một request trong metric, trace và log qua trace_id.",
          setup: {
            desc: "Một container <code>grafana/otel-lgtm</code> cho Grafana, Prometheus, Loki và Tempo.",
            steps: [
              {
                text: "Chạy stack. Grafana ở http://localhost:3000 (admin / admin); nếu gửi log lỗi, xem <code>docker logs lgtm</code> cho port 3100:"
              },
              { text: "Chạy PostgreSQL với pg_stat_statements nạp sẵn (dùng ở lab 3):" },
              {
                text: "Tạo project Spring Boot 3.2–3.5 (Java 17+; Boot 4 đổi tên property OTLP) với web, data-jpa, actuator, postgresql, và thêm vào <code>pom.xml</code>:"
              },
              {
                text: "<code>src/main/resources/application.yml</code>: metrics đi qua OTLP, endpoint Prometheus vẫn giữ để kiểm tra:"
              },
              { text: "<code>src/main/resources/logback-spring.xml</code>: appender thứ hai gửi log tới Loki:" },
              { text: "Domain: Order, OrderItem và repository (one-to-many lazy tạo ra N+1):" },
              { text: "Controller có endpoint liệt kê và endpoint thanh toán có thể lỗi theo ý muốn:" }
            ]
          },
          explore: [
            {
              text: "Chạy app, gọi endpoint liệt kê vài lần, rồi đọc metric thô nó phát ra.",
              note: "Prometheus scrape định dạng này; ở đây số được đẩy qua OTLP mỗi 10 giây, nên chờ 20 giây."
            },
            {
              text: "Trong Grafana Explore, chọn nguồn Prometheus và chạy query bên dưới.",
              predict: {
                ask: "Sau 10 lần gọi GET /orders, label nào và giá trị bao nhiêu?",
                answer: "Một series cho mỗi tổ hợp label, như uri=/orders status=200, giá trị khoảng 10. Label tách một metric thành nhiều series."
              },
              note: "Không thấy? Tìm trong metric browser http_server_requests; tên khác nhau theo phiên bản."
            },
            {
              text: "Mở Tempo Explore, tìm service name = orders-app, và mở trace GET /orders mới nhất.",
              predict: {
                ask: "Một GET /orders với 200 order có bao nhiêu span?",
                answer: "Khoảng 400: mỗi query một span (201 query), cộng span result-set và connection cho mỗi query."
              },
              note: "Bấm một span query: <code>jdbc.query[0]</code> giữ câu SQL; mỗi query là một thanh ngắn."
            },
            {
              text: "Tìm cùng request trong log: đọc dòng console, rồi query Loki theo trace id.",
              note: "Console tự hiện [traceId-spanId]; Loki có cùng id, gắn một log với một request."
            },
            {
              text: "Chạy <code>docker stop lgtm</code>, gọi GET /orders lần nữa, và xem console của app.",
              note: "App vẫn trả 200; xuất telemetry là best-effort. Chạy lại lệnh docker run trước lab sau."
            }
          ],
          hints: [
            {
              label: "Không có metric trong Grafana",
              body: "Chờ hai chu kỳ export (10 giây). Kiểm tra lỗi kết nối tới localhost:4318 và tìm trong metric browser tên chứa http_server. Nếu hậu tố đơn vị khác, đặt base-time-unit: seconds."
            },
            {
              label: "Không có span query trong trace",
              body: "Spring Boot thuần không trace JDBC. Thêm datasource-micrometer-spring-boot, nó bọc DataSource và tạo span query, rồi build lại."
            },
            {
              label: "Không có traceId trong dòng log",
              body: "Trace id chỉ xuất hiện khi có span đang hoạt động và tracing bridge có trên classpath. Nếu bạn thay pattern console của Boot, hãy thêm lại các field correlation."
            },
            {
              label: "Loki không có gì",
              body: "Xem <code>docker logs lgtm</code> tìm lỗi ở port 3100 và port đã được map. Nếu không, đọc dòng console: cùng trace id."
            }
          ]
        },
        {
          title: "Lần theo một lỗi được inject từ alert tới dòng log",
          goal: "Bắt đầu từ query error ratio, tìm trace lỗi, span và dòng log.",
          setup: {
            desc: "Cùng app và stack; endpoint pay lỗi với xác suất bạn chọn.",
            steps: [
              { text: "Ở terminal thứ hai, tạo hai phút traffic với khoảng 30% thanh toán lỗi:" }
            ]
          },
          explore: [
            {
              text: "Tính error ratio theo uri, như một alert rule, trong Prometheus Explore.",
              predict: {
                ask: "Giá trị của /orders/{id}/pay là bao nhiêu, và vì sao uri là template?",
                answer: "Khoảng 0.3, tỉ lệ lỗi đã chèn. Spring ghi route template, nên label uri vẫn ít giá trị."
              },
              note: "Đây là triệu chứng. Alert theo nguyên nhân như 'CPU trên 80%' không bao giờ kêu."
            },
            {
              text: "Trong Tempo Explore, dùng tab TraceQL lọc theo lỗi, rồi mở một kết quả.",
              note: "Metrics nói có gì sai và nặng đến đâu; trace nói ở đâu."
            },
            {
              text: "Trong waterfall, tìm span đỏ sâu nhất và đọc attribute và event của nó.",
              predict: {
                ask: "Span nào là lỗi, và span nào là gốc?",
                answer: "payment.charge là gốc; span HTTP cha chỉ thừa hưởng 500. Hãy nhìn span đỏ sâu nhất."
              }
            },
            {
              text: "Copy trace id đó, query Loki theo nó, và đọc dòng ERROR.",
              note: "Metrics nói nặng đến đâu, trace nói ở đâu, log nói vì sao."
            },
            {
              text: "Viết mỗi thứ một câu: alert bạn sẽ page và các panel bên cạnh nó.",
              note: "Page theo error ratio của POST /orders/{id}/pay trên 5% trong 5 phút. Thêm RED, saturation và mốc deploy."
            }
          ],
          hints: [
            {
              label: "TraceQL không trả về gì",
              body: "Mở rộng khoảng thời gian; service.name lấy từ spring.application.name nên là orders-app. Cũng có thể dùng Search với Status = error."
            },
            {
              label: "Error ratio không có dữ liệu",
              body: "rate() cần hai mẫu trong cửa sổ. Dùng [5m] trước, hoặc cứ tạo traffic trong lúc query."
            },
            {
              label: "Span không đỏ",
              body: "Lỗi được ghi vì exception lan ra khỏi observe(). Nếu bạn bắt nó trong lambda, span kết thúc thành công."
            }
          ]
        },
        {
          title: "Tìm endpoint chậm (N+1) bằng p99, trace và metric Hikari",
          goal: "Từ p99 xấu đến các span query lặp, sửa bằng JOIN FETCH, kiểm chứng.",
          setup: {
            desc: "Pool cố tình nhỏ (5) và tải chạy 10 request song song; giữ nó chạy.",
            steps: [
              { text: "Bật pg_stat_statements trong database shop và xóa bộ đếm của nó:" },
              { text: "Chạy tải vào endpoint liệt kê:" }
            ]
          },
          explore: [
            {
              text: "Khi tải đang chạy, tính p99 mỗi uri từ bucket histogram trong Grafana.",
              note: "Cộng bucket theo le trước, rồi lấy quantile; lấy trung bình p99 của các pod vô nghĩa."
            },
            {
              text: "Xem Hikari pool khi tải đang chạy.",
              predict: {
                ask: "10 request, pool 5: pending hiện gì, và vì sao?",
                answer: "Trên 0, tới khoảng 5. Request giữ connection trong khi người khác chờ, nên độ trễ tăng trước khi SQL nào chạy."
              },
              note: "Pending kéo dài nghĩa là xếp hàng. Pool lớn hơn chưa chắc là cách sửa: Postgres nhận thêm việc đồng thời."
            },
            {
              text: "Mở một trace GET /orders chậm từ Tempo (query TraceQL bên dưới) và đọc waterfall.",
              note: "Một span query rồi một bậc thang các span giống hệt, ngắn: dấu hiệu của N+1."
            },
            {
              text: "Xác nhận từ phía database câu lệnh nào chiếm ưu thế.",
              note: "order_items có số calls rất lớn và thời gian trung bình rất nhỏ: query nhanh nhưng gọi quá nhiều."
            },
            {
              text: "Sửa: thêm method này vào <code>OrderRepository</code>, gọi nó thay findByUserId, restart, reset pg_stat_statements, chạy lại tải.",
              note: "Import Query từ <code>org.springframework.data.jpa.repository</code>. Với collection lớn nên dùng batch fetching hoặc projection."
            },
            {
              text: "Kiểm chứng bằng chính các tín hiệu bạn dùng để tìm ra vấn đề.",
              predict: {
                ask: "Sau khi sửa, p99, trace, pg_stat_statements và pending đổi thế nào?",
                answer: "p99 giảm, trace chỉ còn một span query, tổng calls giảm, và pending giảm vì connection được giữ ngắn hơn."
              }
            }
          ],
          hints: [
            {
              label: "p99 trông phẳng hoặc thiếu span",
              body: "Trên laptop nhanh 201 query nhỏ vẫn có thể nhanh: seed 500 order. Cái quan trọng là thay đổi trước và sau. Với sampling 100%, hàng đợi exporter có thể rơi span."
            },
            {
              label: "Pending luôn bằng 0",
              body: "Dùng <code>xargs -P 20</code> và giữ maximum-pool-size là 5. Pending chỉ xuất hiện khi request đồng thời vượt pool."
            },
            {
              label: "Không thấy query trong pg_stat_statements",
              body: "Tạo extension trong database bạn kết nối, khởi động server với shared_preload_libraries=pg_stat_statements, reset, chạy lại tải, query lại."
            }
          ]
        }
      ],
      refs: [
        { desc: "Cộng bucket rồi tính quantile; đừng lấy trung bình percentile." },
        { desc: "Micrometer Tracing, OpenTelemetry bridge và property tracing." },
        { desc: "Image gộp Loki, Grafana, Tempo, Prometheus dùng ở đây." },
        { desc: "Tìm trace theo attribute, status và duration của span." }
      ],
      qa: [
        {
          q: "Alert p99 latency kêu. Bạn điều tra thế nào?",
          a: "Tách p99 theo endpoint, xem dashboard RED và USE cùng mốc deploy. Mở một trace chậm, so self time của các span, rồi xác nhận bằng tín hiệu saturation và log của trace."
        },
        {
          q: "Vì sao dùng p99 thay vì trung bình?",
          a: "Trung bình giấu đuôi: vài request chậm gần như không làm nó nhúc nhích, nhưng với fan-out chúng làm chậm cả thao tác. Percentile tốn hơn và không lấy trung bình được; cộng bucket rồi tính quantile."
        },
        {
          q: "RED so với USE: dùng mỗi cái khi nào?",
          a: "RED (rate, errors, duration) mô tả service theo request, nên alert theo nó. USE (utilization, saturation, errors) mô tả một resource, nên dùng để tìm nguyên nhân."
        },
        {
          q: "SLI, SLO và error budget là gì?",
          a: "SLI là tỉ lệ đo được, SLO là mục tiêu (99,5% trong 30 ngày), budget là phần còn được phép. Còn budget thì ship; cháy nhanh thì sửa độ tin cậy."
        },
        {
          q: "Head so với tail sampling: đánh đổi là gì?",
          a: "Head quyết lúc request bắt đầu: rẻ nhưng mù, có thể bỏ đúng trace lỗi. Tail quyết sau khi trace kết thúc và giữ lỗi cùng trace chậm, nhưng cần collector có buffer."
        },
        {
          q: "Metric cardinality là gì và vì sao nguy hiểm?",
          a: "Mỗi tổ hợp label khác nhau là một series riêng nằm trong bộ nhớ. Label không giới hạn như user_id tạo hàng triệu và làm sập backend. Đừng đưa id vào label."
        },
        {
          q: "Vì sao trace đứt ở Kafka consumer?",
          a: "Context đi trong header: HTTP dùng traceparent, messaging cần cùng context trong message header. Hop nào không chuyển tiếp thì một request thành hai trace rời nhau."
        },
        {
          q: "Làm sao tránh alert fatigue?",
          a: "Chỉ page cho triệu chứng cần người xử lý ngay, gắn với SLO, như error ratio hoặc budget burn. Mọi thứ khác đưa vào ticket hoặc dashboard."
        },
        {
          q: "Vì sao không ghi PII và secret vào log?",
          a: "Log bị sao chép rộng và giữ lâu, nên dữ liệu cá nhân thành điểm rò rỉ. Hãy log id, không log giá trị, và che ngay tại nguồn."
        }
      ],
      checklist: [
        "Nói được metrics, traces, logs trả lời câu hỏi nào",
        "Viết được PromQL error ratio và p99 mỗi uri",
        "Giải thích vì sao không lấy trung bình percentile",
        "Tìm một request trong metric, trace và log",
        "Lần lỗi đã chèn đến dòng log của nó",
        "Phát hiện N+1 trong waterfall và sửa xong"
      ]
    }
  }
}
