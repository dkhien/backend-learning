// Vietnamese overlay for data/08_reliability.js — translated strings only (code, urls, ids inherited from EN)
export default {
  id: "rel",
  title: "Reliability",
  desc: "Timeout, retry với backoff và jitter, circuit breaker, idempotency key, transactional outbox và saga — các lời giải ở tầng ứng dụng cho những call và message có thể lỗi, timeout hoặc tới hai lần.",
  weeks: {
    "rel-w19": {
      num: "Tuần 19",
      title: "Reliability: Retry, Idempotency, Outbox & Saga",
      subtitle: "Khi một lời gọi có thể lỗi, timeout hoặc đến hai lần",
      tagLabels: ["Reliability", "~13 giờ"],
      objectives: [
        "Giải thích vì sao timeout buộc mọi retry phải idempotent",
        "Viết retry có jitter và circuit breaker",
        "Xây endpoint POST idempotent với atomic claim",
        "Sửa event bị mất bằng outbox và inbox"
      ],
      story: "Khách bấm <b>Pay €100</b>. Phản hồi mất, app retry, thẻ bị trừ hai lần. Một order commit xong thì pod chết trước khi publish. Thử các mô phỏng bên dưới.",
      intuition: {
        analogy: "Bạn gửi séc rồi không nghe gì. Mất, chậm, hay đã rút tiền? Không biết, nên bạn ghi số hóa đơn lên séc.",
        breaks: "Kiểm tra trong phần mềm phải nguyên tử với thanh toán, không thì hai nhân viên cùng rút séc."
      },
      terms: [
        {
          term: "Timeout",
          def: "Thời gian bên gọi chờ. Nó không phân biệt được mất, chậm hay xong-nhưng-mất-phản-hồi."
        },
        {
          term: "Retry với exponential backoff + jitter",
          def: "Retry lỗi tạm thời, chờ nhân đôi và ngẫu nhiên để client không quay lại cùng lúc."
        },
        {
          term: "Circuit breaker",
          def: "Đếm lỗi: CLOSED cho qua, OPEN fail ngay, HALF_OPEN thử vài lời gọi.",
          analogy: "hộp cầu chì"
        },
        { term: "Idempotency key", def: "Một id duy nhất cho mỗi thao tác, gửi kèm mọi lần thử nên retry an toàn." },
        { term: "Atomic claim", def: "INSERT có unique constraint để đúng một request đồng thời sở hữu key." },
        { term: "Transactional outbox", def: "Lưu event trong transaction nghiệp vụ; một relay publish sau." },
        {
          term: "Inbox / bảng processed-message",
          def: "Insert message id cùng effect; chèn 0 dòng nghĩa là bỏ qua."
        },
        {
          term: "Saga & compensating action",
          def: "Mỗi service một local transaction; lỗi thì chạy compensation ngược lại, và phải idempotent."
        }
      ],
      ddiaFoundations: {
        chapter: "Ch 8, 9, 11, 12",
        ideas: [
          "Timeout không phân biệt được mất, chậm hay xong, nên nó chỉ là phỏng đoán.",
          "Two-phase commit kẹt khi coordinator mất, nên service chọn outbox cộng async.",
          "Chỉ operation id kiểm tra tại nơi có effect mới loại trùng từ đầu đến cuối."
        ],
        read: "Chương 8, 9, 11 và 12"
      },
      labs: [
        {
          title: "Dependency chập chờn: tự viết retry, retry storm, rồi circuit breaker",
          goal: "Tự viết retry có jitter, thấy retry storm, thêm circuit breaker.",
          setup: {
            desc: "Starter app ở <code>labs/starter</code>; service A và B chung một app.",
            steps: [
              {
                text: "Service B, trong package <code>com.banking.app.reliability</code>: endpoint bật được 503 và đếm lời gọi mỗi 100 ms:"
              },
              { text: "Chạy Postgres và Kafka, rồi app (xóa listener tuần 18 trước; chạy lại sau mỗi lần sửa code):" }
            ]
          },
          explore: [
            {
              text: "Viết <code>CallerController</code>: <code>GET /call</code> retry <code>/flaky</code> 4 lần có backoff, không retry 4xx, jitter tùy chọn.",
              note: "Catch 4xx trước <code>RestClientException</code>: nó là lớp con, và 4xx không sửa được bằng retry."
            },
            {
              text: "Tắt B, bắn 50 request cùng lúc, và đọc histogram của B theo mỗi 100 ms.",
              predict: {
                ask: "50 user, B chết, 4 lần thử, không jitter: lời gọi đến B thế nào?",
                answer: "Khoảng 200 lời gọi thành bốn đợt ~50, vì mọi người cùng lỗi và cùng retry."
              },
              note: "Một đợt có thể vắt qua hai bucket; bản Windows cần PowerShell 7."
            },
            {
              text: "Restart với jitter bật và chạy lại cùng các lệnh.",
              note: "Vẫn ~200 lời gọi, nhưng trải đều. PowerShell: đặt <code>$env:RETRY_JITTER=\"true\"</code> trước."
            },
            {
              text: "Bật B lại. Rồi nghĩ retry làm gì với <code>POST /payments</code> nếu timeout xảy ra sau khi đã trừ thẻ.",
              note: "Timeout sau khi effect xảy ra cộng retry mù là trùng. Retry chỉ an toàn trên idempotency."
            },
            {
              text: "Thêm Resilience4j vào <code>labs/starter/pom.xml</code>; bước sau cấu hình breaker tên <code>flaky</code>.",
              note: "Mặc định hợp traffic production, nên bạn không thấy breaker đổi trạng thái; bước sau thu nhỏ chúng."
            },
            {
              text: "Breaker: cửa sổ 10 lời gọi, mở ở 50% lỗi trong 5 giây, 3 lời gọi thử. Thêm vào <code>application.yml</code> sau dòng <code>---</code>.",
              note: "Thiếu dòng <code>---</code> thì khối này rơi vào section profile <code>obs</code>."
            },
            {
              text: "Đặt lời gọi sau breaker trong bean riêng, thêm <code>GET /call-cb</code>: retry có jitter, nhưng dừng khi breaker từ chối.",
              note: "<code>CallNotPermittedException</code> nghĩa là OPEN: chưa gửi gì, retry chỉ quay vô ích. Proxy cần bean riêng."
            },
            {
              text: "Tắt B, gửi tuần tự 20 request, xem trạng thái breaker và số hit của B.",
              predict: {
                ask: "Bao nhiêu lời gọi đến B trước khi nó mở, và phần còn lại nhận gì?",
                answer: "Khoảng 5, mức tối thiểu. Sau đó mọi request nhận fallback ngay và số hit của B ngừng tăng."
              }
            },
            {
              text: "Bật B lại, chờ hơn 5 giây, gọi <code>/call-cb</code> vài lần, rồi xem lịch sử chuyển trạng thái.",
              note: "OPEN sang HALF_OPEN sang CLOSED sau 3 lần thử tốt; <code>/actuator/circuitbreakers</code> liệt kê trạng thái hiện tại."
            }
          ],
          hints: [
            {
              label: "Import cho CallerController",
              body: "<code>org.springframework.web.client.RestClient</code>, <code>RestClientException</code>, <code>HttpClientErrorException</code>, <code>org.springframework.http.client.SimpleClientHttpRequestFactory</code>, <code>org.springframework.beans.factory.annotation.Value</code>, <code>java.util.concurrent.ThreadLocalRandom</code>. <code>RestClient</code> cần Spring Boot 3.2+ (app mẫu dùng 3.5)."
            },
            {
              label: "Histogram của tôi chỉ có một bucket",
              body: "Kiểm tra B đang chết (<code>curl -i localhost:8080/flaky</code> trả 503) và retry bắt <code>RestClientException</code>; 503 là <code>HttpServerErrorException</code>."
            },
            {
              label: "Breaker không bao giờ mở",
              body: "Annotation cần method public ở bean khác, có <code>spring-boot-starter-aop</code>, và tên khớp key YAML <code>flaky</code>. Xem <code>/actuator/circuitbreakers</code>."
            },
            {
              label: "Bulkhead ở đâu?",
              body: "Dùng <code>@Bulkhead(name = \"flaky\")</code> với <code>resilience4j.bulkhead.instances.flaky.max-concurrent-calls</code>: lời gọi đồng thời thứ 6 bị từ chối thay vì chiếm thread Tomcat."
            }
          ]
        },
        {
          title: "Endpoint thanh toán idempotent với Spring + SQL thuần",
          goal: "Chứng minh check-then-act trừ tiền hai lần, rồi xây POST idempotent với atomic claim và lease.",
          setup: {
            desc: "Dùng <code>JdbcTemplate</code> và <code>TransactionTemplate</code> thuần; tự tạo các bảng lab.",
            steps: [
              { text: "Mở psql trên database lab:" },
              { text: "Tạo bảng; primary key <code>(client_id, idem_key)</code> là mấu chốt:" },
              { text: "Kiểu dữ liệu cho body của request:" }
            ]
          },
          explore: [
            {
              text: "Bắt đầu ngây thơ: tra key, nếu chưa có thì sleep (processor) rồi insert. Thêm vào <code>PaymentController</code>."
            },
            {
              text: "Bắn 10 request đồng thời cùng key, rồi đếm payment của key đó.",
              predict: {
                ask: "Key K-naive sẽ có bao nhiêu dòng payment?",
                answer: "Thường 10. Mọi SELECT chạy trước mọi INSERT, nên tất cả qua kiểm tra."
              },
              note: "Rồi chạy trong psql: <code>SELECT count(*) FROM payments WHERE idem_key = 'K-naive';</code>"
            },
            {
              text: "Viết <code>POST /payments</code>: fingerprint body, claim key nguyên tử, rồi replay, từ chối (409/422) hoặc tiếp quản lease hết hạn.",
              note: "Claim tự commit (lease 15 giây, owner id ngẫu nhiên). Rồi sleep 3 giây; insert payment và COMPLETED trong một transaction."
            },
            {
              text: "Bắn cùng 10 request vào <code>/payments</code> với key mới, rồi lại sau khi xong.",
              predict: {
                ask: "Mỗi vòng bạn dự đoán mã status nào, và bao nhiêu dòng?",
                answer: "Vòng một: một 201 và chín 409. Vòng hai: mười 201 replay. Một dòng payment."
              },
              note: "Đếm trong psql cho key phải là 1. Windows: dùng lại khối PowerShell bước 2 với GUID mới làm key."
            },
            {
              text: "Gửi cùng key với số tiền khác.",
              note: "422: nếu không bạn replay PAID €100 trong khi client tưởng đã chi €200."
            },
            {
              text: "Crash giữa request: gửi payment với key mới, giết JVM trong 3 giây, rồi xem dòng đó.",
              note: "Dùng <code>kill -9</code>, không phải Ctrl+C. Key ở IN_PROGRESS không có dòng payment; <code>BUILD FAILURE</code> chính là cú kill."
            },
            {
              text: "Restart, retry với <code>$KEY2</code> ngay, rồi lại sau khi <code>locked_until</code> qua.",
              predict: {
                ask: "Mỗi lần retry trả gì, và cuối cùng có bao nhiêu payment?",
                answer: "Đầu tiên 409: không phân biệt chết hay chậm. Sau hết hạn retry tiếp quản và trả 201. Một dòng payment."
              },
              note: "UPDATE cuối của owner cũ bị tạm dừng khớp 0 dòng và rollback: owner id là fencing token."
            },
            {
              text: "Thêm job dọn dẹp với <code>@EnableScheduling</code>: key chỉ cần sống bằng thời gian client có thể retry.",
              note: "Sau TTL, key retry coi như mới. Chọn TTL theo hành vi retry thật và ghi vào tài liệu API."
            }
          ],
          hints: [
            {
              label: "Nên lưu kết quả nào?",
              body: "Lưu kết quả xác định: thành công và từ chối nghiệp vụ. Đừng lưu lỗi tạm thời; hãy nhả claim (<code>DELETE … WHERE owner = ?</code>) hoặc để lease hết hạn cho retry làm việc."
            },
            {
              label: "Sao không bọc @Transactional quanh tất cả?",
              body: "Claim trong transaction dài làm request đồng thời bị chặn thay vì nhận 409 nhanh và giấu IN_PROGRESS. Dùng claim ngắn cộng transaction effect nguyên tử."
            },
            {
              label: "Effect là một lần charge thẻ ở bên ngoài — giờ sao?",
              body: "Mô hình hóa state machine (CLAIMED, CHARGE_SENT, COMPLETED/FAILED), gửi reference duy nhất cho processor, và hỏi nó CHARGE_SENT bị kẹt đã đi qua chưa trước khi trừ lại."
            },
            {
              label: "queryForMap ném EmptyResultDataAccessException",
              body: "Dòng biến mất giữa INSERT và SELECT (claim bị nhả hoặc dọn dẹp). Claim lại hoặc trả 409."
            }
          ]
        },
        {
          title: "Làm mất event bằng dual write, rồi sửa bằng outbox và inbox",
          goal: "Làm mất event bằng dual write, rồi sửa bằng outbox và inbox.",
          setup: {
            desc: "Cùng app; Kafka chạy từ lab 1 và topic tự tạo.",
            steps: [
              { text: "Đảm bảo cả hai service chạy, rồi mở psql bằng <code>./labs/lab.sh psql</code>:" },
              { text: "Tạo các bảng trong psql:" }
            ]
          },
          explore: [
            {
              text: "Thêm endpoint dual write và consumer ngây thơ; <code>?crash=true</code> dừng JVM giữa COMMIT và publish."
            },
            {
              text: "Chạy luồng bình thường, rồi crash. Restart và chờ khoảng 45 giây cho consumer cũ hết hạn.",
              predict: {
                ask: "Sau crash: order đã lưu chưa, có message không?",
                answer: "Order đã lưu, không message, không notification, mãi mãi. Không ai nhớ còn nợ event: bất nhất âm thầm."
              },
              note: "So sánh <code>orders</code> và <code>notifications</code> với topic qua kafka-console-consumer (tuần 17)."
            },
            {
              text: "Viết outbox: <code>POST /orders</code> lưu order và dòng outbox cùng nhau; relay <code>SKIP LOCKED</code> publish rồi đánh dấu đã gửi.",
              note: "Thêm <code>@EnableScheduling</code>. Một cờ static làm relay crash sau publish, trước khi đánh dấu."
            },
            {
              text: "Tạo hai order, bật crash của relay, tạo thêm một order, restart, và chờ 45 giây nữa.",
              predict: {
                ask: "Sau restart, message đó có mấy bản và có mấy notification?",
                answer: "Hai bản, hai notification: relay publish rồi chết trước khi đánh dấu, nên publish lại. At-least-once."
              },
              note: "Kiểm tra: <code>SELECT order_id, count(*) FROM notifications GROUP BY order_id ORDER BY order_id;</code>"
            },
            {
              text: "Làm consumer idempotent: insert message id vào <code>processed_messages</code> trong transaction của effect; bỏ qua khi xung đột.",
              note: "Lặp lại crash của relay: bản thứ hai chèn 0 dòng và bị bỏ qua."
            },
            {
              text: "Xem SKIP LOCKED: khi app dừng, insert hai dòng chưa gửi, rồi chạy query của relay trong hai transaction psql đang mở.",
              note: "Session 2 lấy dòng kế tiếp thay vì chờ. <code>ROLLBACK;</code> cả hai khi xong."
            }
          ],
          hints: [
            {
              label: "Về KafkaTemplate.send(...).join()",
              body: "<code>send</code> trả CompletableFuture; <code>join()</code> chờ broker ack và ném lỗi khi thất bại, rollback transaction của relay nên các dòng vẫn chưa gửi."
            },
            {
              label: "Consumer không bao giờ thấy message cũ",
              body: "<code>auto-offset-reset: earliest</code> chỉ áp dụng khi chưa có committed offset. Sau khi dùng group id khác, reset bằng <code>kafka-consumer-groups.sh --reset-offsets --to-earliest --group notifier --topic orders --execute</code> (app dừng)."
            },
            {
              label: "Bản trùng cũng đến từ phía consumer",
              body: "Spring commit offset sau khi listener trả về, nên crash sau insert nhưng trước commit sẽ giao lại: cần inbox kể cả khi producer hoàn hảo."
            },
            {
              label: "Dọn dẹp outbox",
              body: "Xóa các dòng đã gửi định kỳ và cảnh báo theo tuổi dòng chưa gửi cũ nhất: đó là consumer lag của outbox."
            }
          ]
        }
      ],
      refs: [
        { desc: "Các trạng thái, sliding window và mọi thuộc tính cấu hình." },
        { name: "Timeout, retry và backoff có jitter", desc: "Amazon về timeout, một tầng retry và jitter." },
        {
          name: "Header HTTP Idempotency-Key (bản nháp IETF)",
          desc: "Tính duy nhất của key, fingerprint, quy tắc 409 và 422."
        },
        { name: "Pattern: transactional outbox", desc: "Polling publisher so với đọc transaction log." }
      ],
      qa: [
        {
          q: "Vì sao retry lời gọi không idempotent nguy hiểm?",
          a: "Timeout có thể che giấu thành công, nên retry mù có thể trừ tiền hai lần. Làm retry an toàn bằng idempotency key, thêm backoff có jitter, giới hạn retry, và chỉ retry lỗi tạm thời."
        },
        {
          q: "Vì sao claim key bằng INSERT, không phải SELECT rồi INSERT?",
          a: "SELECT-rồi-INSERT là check-then-act: các request đồng thời đều thấy 'chưa có'. INSERT với unique constraint để database chọn đúng một owner; còn lại đọc dòng đã có."
        },
        {
          q: "Request crash khi đang giữ key. Phục hồi thế nào?",
          a: "Cho claim một lease. Đến khi hết hạn retry nhận 409; sau đó một retry tiếp quản bằng UPDATE có điều kiện. Owner id đóng vai fencing token chống owner cũ bị tạm dừng."
        },
        {
          q: "Vì sao microservice thích outbox hơn two-phase commit?",
          a: "2PC giữ lock khi chưa chắc chắn, thêm độ trễ và nhiều broker không có XA. Outbox chỉ cần local transaction. Bạn trả bằng eventual consistency và giao at-least-once."
        },
        {
          q: "Đánh đổi của saga: choreography hay orchestration?",
          a: "Saga tránh distributed lock nhưng không có isolation, và compensation phải idempotent. Choreography hợp luồng ngắn; orchestration làm luồng dài tường minh, đổi lại có thành phần trung tâm."
        },
        {
          q: "Mô tả các trạng thái circuit breaker.",
          a: "CLOSED cho qua và ghi lỗi. Vượt ngưỡng thì OPEN và fail ngay. Sau một lúc, HALF_OPEN cho thử vài lời gọi để chọn CLOSED hay OPEN."
        },
        {
          q: "Vì sao thêm jitter vào exponential backoff?",
          a: "Không jitter, client lỗi cùng lúc retry cùng lúc thành đợt làm service đang hồi phục đổ lại. Jitter trải đều retry nhưng không giảm số lượng; budget hay breaker mới giảm."
        },
        {
          q: "Inbox là gì, và vì sao chỉ outbox thì chưa đủ?",
          a: "Outbox cho at-least-once nên có trùng. Inbox insert message id trong transaction của effect và bỏ qua lần lặp. Cùng nhau: không mất, không effect đôi."
        },
        {
          q: "Effect là trừ thẻ ở bên ngoài. Retry an toàn thế nào?",
          a: "Không commit nguyên tử cùng dòng của bạn được. Dùng state machine có CHARGE_SENT, reference duy nhất, và hỏi processor trước khi trừ lại. Đối soát hằng ngày."
        }
      ],
      checklist: [
        "Giải thích vì sao timeout buộc retry idempotent",
        "Thấy retry dồn đợt khi không jitter, trải đều khi có",
        "Xem breaker đi CLOSED, OPEN, HALF_OPEN, CLOSED",
        "Mười request đồng thời cùng key chỉ tạo một payment",
        "Phục hồi key IN_PROGRESS bị kẹt nhờ lease",
        "Sửa event mất bằng outbox, relay và inbox"
      ]
    }
  }
}
