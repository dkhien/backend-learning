// Vietnamese overlay for data/07_kafka.js — arrays align by index with the English file.
export default {
  id: "kafka",
  title: "Kafka",
  desc: "Kafka từ nguyên lý đến độ tin cậy trên production: log, partition, key, consumer group, replication, commit offset và xử lý lỗi.",
  weeks: {
    "kafka-w17": {
      num: "Tuần 17",
      title: "Kafka: từ log đến cluster",
      subtitle: "Topic, partition, key, consumer group và broker, mỗi lần một ý",
      tagLabels: ["Kafka", "~12 giờ"],
      objectives: [
        "Giải thích vì sao log chịu sự cố gọi trực tiếp",
        "Xem và tua lại committed offset bằng kafka-consumer-groups.sh",
        "Đoán partition của message có key, và vì sao thứ tự đúng",
        "Tái hiện lỗi vỡ thứ tự khi tăng số partition"
      ],
      story: "2 giờ sáng billing chết, 2.000 lời gọi thanh toán thất bại. Queue giúp được, cho đến khi lỗi tính phí cần replay message hôm qua mà queue đã xóa. Thử sandbox bên dưới.",
      intuition: {
        analogy: "Một cuốn sổ cái chung. Nhân viên chỉ ghi thêm dòng ở cuối. Mỗi người đọc giữ một bookmark riêng, nên đọc không xóa gì và có thể tua lại.",
        breaks: "Segment cũ bị xóa sau thời gian retention, nên chỉ replay được phần còn giữ."
      },
      terms: [
        { def: "Một luồng message có tên, như <code>payments</code>. Dữ liệu nằm trong các partition." },
        { def: "Vị trí message trong partition: 0, 1, 2. Không bao giờ dùng lại." },
        { def: "Một log có thứ tự, chỉ ghi thêm. Thứ tự và song song tính theo partition." },
        { def: "Được hash để chọn partition, nên cùng key thì chung partition và giữ thứ tự." },
        {
          def: "Các consumer dùng chung <code>group.id</code>. Mỗi partition một thành viên; mỗi group có offset riêng."
        },
        { def: "Chia lại partition khi có thành viên vào, rời hoặc chết. Mọi người tạm dừng." },
        { def: "Log end offset trừ committed offset: số message còn chờ. Nên đặt cảnh báo." },
        { def: "Server Kafka lưu partition và phục vụ đọc ghi." }
      ],
      ddiaFoundations: {
        chapter: "Ch 3, 6, 11",
        ideas: [
          "Log chỉ ghi thêm thì nhanh trên đĩa và replay rất dễ.",
          "Broker dạng log giữ message: có replay, nhưng một record chậm chặn cả partition.",
          "Hash theo key giữ thứ tự từng key, nhưng đổi số partition làm key chuyển chỗ."
        ],
        read: "Chương 3, 6 và 11"
      },
      labs: [
        {
          title: "Log: offset, bookmark và replay",
          goal: "Ghi, đọc theo group, xem lag, rồi tua lại để replay.",
          setup: {
            desc: "Kafka một node (KRaft) từ lab kit; dùng bash hoặc zsh.",
            steps: [
              { text: "Khởi động Kafka; nó lắng nghe ở <code>localhost:9092</code>." },
              { text: "Định nghĩa hai hàm tiện ích trong mỗi terminal." },
              { text: "Kiểm tra broker trả lời; không in gì cũng được." }
            ]
          },
          explore: [
            {
              text: "Tạo topic một partition, để cả topic là một log.",
              note: "Một replica vì chỉ có một broker; production dùng 3."
            },
            { text: "Ghi thêm năm message." },
            {
              text: "Đọc toàn bộ log kèm offset, rồi chạy lại đúng lệnh đó.",
              note: "Cả hai lần đều offset 0–4: đọc không xóa gì. TimeoutException lúc thoát là bình thường."
            },
            {
              text: "Đọc với consumer group <code>billing</code>, hai lần.",
              predict: {
                ask: "Lần chạy <em>thứ hai</em> in ra bao nhiêu message?",
                answer: "Không có. Lần đầu đã commit offset 5, nên lần hai bắt đầu từ 5 và không thấy gì mới."
              }
            },
            {
              text: "Xem offset của group, ghi thêm ba message, rồi xem lại.",
              note: "LAG từ 0 lên 3: billing vắng mặt mà không mất gì. Hãy cảnh báo theo LAG."
            },
            {
              text: "Tua group về đầu: xem trước bằng <code>--dry-run</code>, áp dụng bằng <code>--execute</code>, rồi đọc lại.",
              note: "Nhận lại đủ tám message: cách xử lý lại sau khi sửa bug. Reset cần group đang rảnh."
            },
            {
              text: "Chạy group thứ hai, <code>audit</code>, rồi describe <code>billing</code> lại.",
              predict: {
                ask: "<code>audit</code> có thấy message cũ không, offset của billing có đổi không?",
                answer: "Audit thấy cả tám; offset của billing đứng yên. Mỗi group có offset độc lập."
              }
            }
          ],
          hints: [
            {
              label: "Reset báo lỗi: group chưa inactive",
              body: "Dừng mọi consumer của group đó rồi thử lại. Kafka không dời offset khi còn thành viên đang chạy."
            },
            {
              label: "Committed offset được lưu ở đâu?",
              body: "Trong topic nội bộ <code>__consumer_offsets</code>, khóa theo group, topic và partition."
            },
            {
              label: "Không nhận được gì cả",
              body: "Kiểm tra container chạy bằng <code>docker ps</code> và chờ vài giây. Nếu group không đọc được gì, hãy describe: có thể nó đã commit quá cuối."
            }
          ]
        },
        {
          title: "Key, partition và cách consumer group chia partition",
          goal: "Thấy cùng key thì chung partition và group chia partition cho các consumer.",
          setup: {
            desc: "Kafka và hàm tiện ích từ lab 1 còn chạy; mở tối đa sáu terminal.",
            steps: [
              { text: "Tạo topic ba partition:" }
            ]
          },
          explore: [
            { text: "Ghi event có key; phần trước dấu hai chấm là key." },
            {
              text: "Đọc lại tất cả kèm partition, key và offset.",
              predict: {
                ask: "Ba event của acc-1 nằm đâu, theo thứ tự nào?",
                answer: "Cùng một partition, đúng thứ tự gửi. Cùng key luôn hash ra cùng partition."
              }
            },
            {
              text: "Ghi sáu message không có key rồi đọc lại.",
              predict: {
                ask: "Sáu message không key gửi liền một lượt đi đâu?",
                answer: "Thường vào một partition: sticky partitioner lấp đầy một batch rồi mới đổi. Không có thứ tự theo entity."
              }
            },
            {
              text: "Terminal A: chạy một consumer trong group <code>billing</code>. Terminal B: describe các thành viên.",
              note: "Một thành viên giữ cả 3 partition."
            },
            {
              text: "Chạy thêm hai consumer và describe, rồi thêm hai nữa (tổng năm).",
              predict: {
                ask: "Năm consumer, ba partition: describe cho thấy gì?",
                answer: "Ba thành viên mỗi người một partition; hai người có 0. Partition là trần song song của group."
              }
            },
            {
              text: "Dừng một consumer đang hoạt động bằng Ctrl-C và describe ngay.",
              note: "Partition của nó chuyển sang thành viên khác, tiếp tục từ committed offset. Crash phải chờ <code>session.timeout.ms</code>."
            }
          ],
          hints: [
            {
              label: "Partition được chọn chính xác thế nào?",
              body: "Partition chỉ định rõ thì dùng nó. Có key: <code>murmur2(key) % numPartitions</code>. Không key: sticky partitioner chọn theo batch."
            },
            {
              label: "Tương đương trong Spring của 'thêm consumer'",
              body: "<code>@KafkaListener(concurrency = \"3\")</code> chạy ba consumer mỗi instance; số partition vẫn là trần tổng."
            },
            {
              label: "Hai group, cùng một topic",
              body: "Chạy consumer với <code>--group audit</code>: nó nhận cả ba partition. Các group không bao giờ chia partition với nhau."
            }
          ]
        },
        {
          title: "Tăng số partition làm vỡ thứ tự theo key",
          goal: "Tái hiện event của một account tách ra hai partition sau khi tăng partition.",
          setup: {
            desc: "Cùng broker và hàm tiện ích, dùng topic mới.",
            steps: [
              {}
            ]
          },
          explore: [
            { text: "Ghi event 1–3 cho sáu account, key là account." },
            {
              text: "Đếm event theo (partition, key) và ghi partition của mỗi account.",
              note: "Mỗi account đếm được 3 trong một partition."
            },
            {
              text: "Tăng topic từ 3 lên 6 partition.",
              predict: {
                ask: "Key ở partition 1: event mới của nó có thể đi đâu?",
                answer: "Chỉ partition 1 hoặc 4. Khoảng nửa số key chuyển chỗ; event cũ ở nguyên."
              }
            },
            {
              text: "Ghi event 4–5 cho cùng các account, rồi chạy lại phép đếm.",
              note: "Một số account giờ xuất hiện hai lần: 3 event ở partition cũ, 2 ở partition mới."
            },
            {
              text: "Chỉ đọc partition mới của một account đã chuyển (ở đây acc-1 vào partition 3; sửa cho khớp máy bạn).",
              note: "Thấy e4, e5 mà không có e1–e3: hai consumer có thể xử lý một account sai thứ tự."
            },
            {
              text: "Tự nghĩ cách tránh chuyện này, rồi so với ghi chú.",
              note: "Dự phòng dư partition từ đầu, hoặc drain về lag 0 trước khi đổi. Kafka không giảm được partition."
            }
          ],
          hints: [
            {
              label: "Sao Kafka không chuyển luôn record cũ?",
              body: "Offset là vị trí trong log của một partition, và committed offset trỏ vào đó. Chuyển record sẽ làm hỏng mọi offset."
            },
            {
              label: "Custom partitioner có sửa được không?",
              body: "Chỉ khi nó không phụ thuộc số partition, ví dụ bảng key-sang-partition tự quản. Công thức nào dùng N đều chuyển key khi N đổi."
            }
          ]
        }
      ],
      refs: [
        { desc: "Event, topic, partition, producer, consumer trong vài trang." },
        { desc: "Cách dựng một node chính thức và console tool dùng ở đây." },
        { desc: "--describe, --members, --reset-offsets kèm ví dụ." },
        { desc: "Image chính thức: mặc định KRaft, biến môi trường, tag." }
      ],
      qa: [
        {
          q: "Vì sao đặt log giữa hai service?",
          a: "Gọi trực tiếp buộc chung độ sẵn sàng: billing chết thì thanh toán lỗi. Log tách chúng theo thời gian. Bạn trả giá bằng xử lý trễ và tự lo trùng lặp, thứ tự."
        },
        {
          q: "Kafka khác RabbitMQ hay SQS thế nào?",
          a: "Kafka giữ message suốt thời gian retention và mỗi group có offset riêng, nên replay được. Đổi lại, song song bị chặn bởi số partition và một record chậm chặn cả partition."
        },
        {
          q: "Committed offset là gì?",
          a: "Offset kế tiếp group sẽ đọc, lưu theo partition. Chủ mới tiếp tục từ đó. Commit trước hay sau khi xử lý quyết định bạn mất hay trùng việc."
        },
        {
          q: "Kafka đảm bảo thứ tự của cái gì?",
          a: "Chỉ trong một partition. Dùng cùng key cho event của một entity để chúng chung partition, và đừng xử lý song song partition đó."
        },
        {
          q: "Producer chọn partition thế nào?",
          a: "Partition chỉ định rõ thì dùng; không thì hash key bằng murmur2 modulo số partition; không key thì sticky partitioner lấp đầy một batch mỗi partition. Chỉ key mới cho thứ tự theo entity."
        },
        {
          q: "Ba partition, năm consumer trong một group: chuyện gì xảy ra?",
          a: "Ba consumer nhận mỗi người một partition; hai người ngồi không. Một partition không bị chia trong group. Người ngồi không vẫn có ích: thay thế khi có người chết."
        },
        {
          q: "Rebalance là gì và vì sao đau?",
          a: "Partition được chia lại khi có thành viên vào, rời hoặc chết. Với giao thức mặc định mọi người dừng đến khi xong. Cooperative rebalancing và static membership giảm thời gian dừng."
        },
        {
          q: "Vì sao tăng partition làm vỡ thứ tự?",
          a: "Partition là hash(key) % N, nên N mới chuyển khoảng nửa số key trong khi record cũ ở lại. Hãy drain trước, hoặc chuyển sang topic mới."
        },
        {
          q: "Broker replication factor 1 chết thì sao?",
          a: "Partition của nó không dùng được và dữ liệu có thể mất. Partition khác vẫn chạy. Vì vậy production dùng replication factor 3."
        }
      ],
      checklist: [
        "Chạy Kafka một node và tạo topic",
        "Đọc committed offset và lag bằng --describe",
        "Replay topic bằng cách reset offset của group",
        "Kiểm chứng cùng key thì chung partition",
        "Thấy consumer ngồi không khi vượt số partition",
        "Tái hiện lỗi vỡ thứ tự sau khi tăng partition"
      ]
    },
    "kafka-w18": {
      num: "Tuần 18",
      title: "Kafka: độ tin cậy trong thực tế",
      subtitle: "Replication, commit offset và dead letter: nơi message bị mất",
      tagLabels: ["Kafka", "~12 giờ"],
      objectives: [
        "Giải thích leader, ISR và high watermark bằng lời đơn giản",
        "Chọn setting không bao giờ mất message đã ack",
        "Tái hiện mất và trùng message bằng cách dời commit offset",
        "Đưa poison message vào DLT và sửa rebalance loop"
      ],
      story: "2 giờ sáng một broker reboot. Producer dùng acks=1 nên 37 lệnh chuyển tiền đã ack biến mất, và một consumer restart xử lý 200 lệnh hai lần. Thử các mô phỏng bên dưới.",
      intuition: {
        analogy: "Một công chứng viên và hai trợ lý cùng chép mọi hợp đồng. Dòng chỉ chính thức khi các trợ lý đã chép xong. Biên nhận trước đó vô giá trị.",
        breaks: "Trợ lý tụt lại bị loại khỏi ISR, nên 'tất cả' có thể co lại còn mình công chứng viên."
      },
      terms: [
        { def: "Leader nhận mọi lệnh ghi; follower chép record của nó với cùng offset." },
        { def: "In-sync replica: leader cộng các follower vừa theo kịp.", analogy: "trợ lý theo kịp" },
        { def: "Offset mà mọi thành viên ISR đều có. Consumer chỉ đọc dưới mức này.", analogy: "dòng 'chính thức'" },
        {
          def: "Mức chờ của producer: <code>0</code> không chờ, <code>1</code> chỉ leader, <code>all</code> mọi thành viên ISR."
        },
        { def: "Với acks=all, lệnh ghi bị từ chối khi ISR nhỏ hơn giá trị này." },
        { def: "Commit sau khi xử lý: crash gây trùng, không gây mất. Commit trước là at-most-once." },
        { def: "Xử lý chạy hai lần vẫn cho cùng kết quả, ví dụ dùng message id duy nhất." },
        { def: "Topic để đậu poison message luôn lỗi, cho partition chạy tiếp." }
      ],
      ddiaFoundations: {
        chapter: "Ch 5, 8, 9, 11",
        ideas: [
          "Replication đánh đổi độ trễ lấy việc không mất ghi đã ack khi failover.",
          "Không phân biệt được chậm hay chết, nên mọi timeout đều là phỏng đoán.",
          "Đảm bảo giao message phụ thuộc chỗ ghi tiến độ so với side effect."
        ],
        read: "Chương 5, 8, 9 và 11"
      },
      setup: {
        label: "Tham khảo: setting không mất message",
        note: `<table class="compare-table"><thead><tr><th>Setting</th><th>Giá trị</th><th>Cái giá</th></tr></thead><tbody>
<tr><td><code>acks</code></td><td>producer: <code>all</code></td><td>Ghi chậm hơn: chờ follower in-sync chậm nhất.</td></tr>
<tr><td><code>replication.factor</code></td><td>topic: <code>3</code></td><td>Gấp ba đĩa và traffic.</td></tr>
<tr><td><code>min.insync.replicas</code></td><td>topic: <code>2</code></td><td>Hai replica chết thì ghi thất bại.</td></tr>
<tr><td><code>unclean.leader.election.enable</code></td><td><code>false</code> (mặc định)</td><td>Partition offline nếu không còn replica in-sync.</td></tr>
<tr><td><code>enable.idempotence</code></td><td>producer: <code>true</code> (mặc định)</td><td>Cần acks=all; chỉ chặn trùng do retry.</td></tr>
<tr><td><code>commit sau khi xử lý</code></td><td>consumer: tắt auto-commit</td><td>Trùng sau crash: consumer phải idempotent.</td></tr>
</tbody></table>
<div class="callout info"><div class="callout-title">Idempotent producer so với transaction</div><p>Idempotent producer chặn retry của chính nó tạo record trùng. Transaction làm consume-process-produce nguyên tử, nhưng chỉ trong Kafka; database và HTTP vẫn cần idempotent consumer.</p></div>
<div class="callout concept"><div class="callout-title">Biết tên: Spring Cloud Stream</div><p>Function bean gắn vào topic bằng config: ít boilerplate, thêm một lớp để debug. Luôn đặt consumer group.</p></div>`
      },
      labs: [
        {
          title: "Commit trước hay sau khi xử lý: mất message hay trùng message",
          goal: "Làm consumer crash: commit trước thì mất record, commit sau thì trùng.",
          setup: {
            desc: "Cùng Kafka tuần 17; chạy bằng <code>./labs/lab.sh app kafka,lab</code>.",
            steps: [
              { text: "Một partition giúp output dễ theo dõi:" },
              { text: "Đặt vào <code>labs/starter/src/main/resources/application-lab.yml</code>:" },
              {
                text: "Listener, trong package <code>com.banking.app.w18</code>. <code>Runtime.halt</code> giống <code>kill -9</code>:"
              }
            ]
          },
          explore: [
            { text: "Ghi năm payment." },
            {
              text: "Chạy chế độ commit-first và crash ở pay-3, rồi chạy lại không crash.",
              predict: {
                ask: "Qua hai lần chạy, payment nào in PROCESSED?",
                answer: "pay-1, 2, 4, 5. pay-3 đã commit rồi JVM chết: mất lặng lẽ. Đó là at-most-once."
              },
              note: "Nhấn Ctrl-C sau khi pay-5 in ra."
            },
            {
              text: "Hỏi Kafka nó nghĩ chuyện gì đã xảy ra.",
              note: "LAG 0: Kafka thấy group hoàn toàn cập nhật. Lag không bao giờ lộ ra kiểu mất này."
            },
            {
              text: "Ghi pay-6 đến pay-10; lặp lại ở chế độ commit-after, crash ở pay-8.",
              predict: {
                ask: "pay-8 ra sao qua hai lần chạy?",
                answer: "Xử lý hai lần: effect đã chạy nhưng offset chưa commit. Trùng là cái giá của at-least-once."
              }
            },
            {
              text: "Nghĩ, đừng chạy: <code>enable.auto.commit=true</code> commit theo timer trong <code>poll()</code>.",
              predict: {
                ask: "Record vào thread pool; app chết khi còn mười cái chờ. Chuyện gì xảy ra?",
                answer: "Mất: poll() đã commit offset của chúng. Giao sang thread khác biến auto-commit thành at-most-once."
              }
            },
            {
              text: "Làm cho trùng vô hại: phác bảng message id đã xử lý có khóa duy nhất, ghi trong transaction của effect.",
              note: "Insert id trong cùng transaction; chèn 0 dòng nghĩa là bỏ qua. Ack sau khi commit."
            }
          ],
          hints: [
            {
              label: "App không đọc được gì",
              body: "Group <code>ledger</code> có thể đã ở cuối. Hãy describe, rồi reset bằng <code>--reset-offsets --to-earliest --execute</code> khi app đang dừng."
            },
            {
              label: "Các ack mode của Spring, mỗi cái một dòng",
              body: "<code>BATCH</code> (mặc định) commit sau các record của một poll; <code>RECORD</code> sau từng record; <code>MANUAL</code> khi bạn gọi <code>acknowledge()</code>."
            },
            {
              label: "Chạy không cần lab kit",
              body: "Từ <code>labs/starter</code>: <code>./mvnw spring-boot:run -Dspring-boot.run.profiles=kafka,lab</code> với cùng biến môi trường."
            }
          ]
        },
        {
          title: "Poison message → đưa sang dead-letter topic",
          goal: "Retry record lỗi hai lần, đậu nó vào dead-letter topic, chạy tiếp.",
          setup: {
            desc: "Xóa listener lab 1, thay <code>application-lab.yml</code>; chạy bằng <code>./labs/lab.sh app kafka,lab</code>.",
            steps: [
              { text: "DLT cần ít nhất bằng số partition của topic (recoverer ghi vào <code>&lt;topic&gt;-dlt</code>):" },
              {
                text: "<code>application.yml</code>: value JSON bọc bằng <code>ErrorHandlingDeserializer</code> để byte hỏng thành lỗi xử lý được:"
              },
              { text: "Payload, listener và error handler:" }
            ]
          },
          explore: [
            { text: "Chạy app, rồi ghi ba payment cho một account; cái ở giữa không hợp lệ." },
            {
              text: "Xem log của ứng dụng.",
              predict: {
                ask: "Với FixedBackOff(1000, 2), p2 thử mấy lần, và khi nào p3 chạy?",
                answer: "Ba lần cách nhau một giây, rồi p2 vào DLT và p3 chạy. Thứ tự giữ nguyên; partition bị kẹt."
              },
              note: "Tìm các dòng <code>Seeking to offset</code> cách nhau khoảng một giây, rồi PROCESSED cho p3."
            },
            {
              text: "Đọc dead-letter topic kèm header.",
              note: "Header cho biết record từ đâu và vì sao lỗi, để bạn sửa và replay."
            },
            {
              text: "Lỗi validation retry không bao giờ thành công. Thêm một dòng vào error handler bean, restart, rồi gửi thêm payment không hợp lệ.",
              note: "Vào DLT ngay lần lỗi đầu. Dữ liệu xấu không retry được; timeout thì được."
            },
            {
              text: "Gửi một record hoàn toàn không phải JSON.",
              predict: {
                ask: "Nó lỗi ở đâu, và retry mấy lần?",
                answer: "Ở deserializer, trước khi listener chạy. ErrorHandlingDeserializer biến nó thành không retry, nên vào thẳng DLT."
              }
            },
            {
              text: "Chỉ đọc, đừng chạy, giải pháp không chặn: <code>@RetryableTopic</code> đưa record lỗi vào retry topic có độ trễ.",
              note: "Đánh đổi: record sau của cùng key vượt lên, làm vỡ thứ tự theo key."
            }
          ],
          hints: [
            {
              label: "Value trong DLT trông như bị mã hóa",
              body: "Record lỗi deserialize được ghi nguyên byte, JsonSerializer của template ghi thành base64. Production nên dùng serializer cho byte[] đi qua nguyên."
            },
            {
              label: "DLT trống hoặc sai số partition",
              body: "Tạo DLT với ít nhất bằng số partition của <code>payments-in</code>. Nếu không recoverer ghi WARN về partition không tồn tại."
            },
            {
              label: "Các import",
              body: "Cần import: <code>org.springframework.kafka.listener.DefaultErrorHandler</code>, <code>org.springframework.kafka.listener.DeadLetterPublishingRecoverer</code>, <code>org.springframework.kafka.core.KafkaOperations</code>, <code>org.springframework.util.backoff.FixedBackOff</code>."
            }
          ]
        },
        {
          title: "Xử lý chậm → vòng lặp rebalance",
          goal: "Cho xử lý vượt max.poll.interval.ms, xem vòng xử lý lại, rồi sửa.",
          setup: {
            desc: "Xóa class lab 2, thay <code>application-lab.yml</code>; chạy bằng <code>./labs/lab.sh app kafka,lab</code>.",
            steps: [
              {},
              { text: "Năm record mỗi poll, ngân sách 10 giây giữa các poll:" },
              { text: "Mỗi job mất ba giây:" }
            ]
          },
          explore: [
            { text: "Ghi mười job, rồi chạy app." },
            {
              text: "Xem log trong một phút.",
              predict: {
                ask: "Năm record mỗi poll, 3 giây mỗi cái, giới hạn 10 giây: cái gì lặp lại?",
                answer: "job-1 đến job-5 mãi. Sau 10 giây nó rời group, commit thất bại, rồi bắt đầu lại."
              }
            },
            {
              text: "Describe group trong lúc vòng lặp chạy; lặp lại vài lần.",
              note: "STATE cứ đổi và CURRENT-OFFSET là <code>-</code>: rebalance liên tục, lag đứng yên là dấu hiệu của bug này."
            },
            {
              text: "Cho việc của một poll vừa ngân sách: đặt <code>max-poll-records: 2</code> (2 × 3 giây < 10 giây), restart, xem các job xong một lần.",
              note: "Cách khác: tăng max.poll.interval.ms (phát hiện kẹt chậm hơn) hoặc xử lý nhanh hơn. Đừng vội giao sang thread."
            },
            {
              text: "So sánh hai timeout đưa consumer ra khỏi group.",
              note: "<code>session.timeout.ms</code> bắt process chết qua heartbeat; <code>max.poll.interval.ms</code> bắt poll loop còn sống nhưng kẹt."
            },
            {
              text: "Biết tên: static membership (<code>group.instance.id</code>) và cooperative-sticky assignor giảm rebalance khi deploy."
            }
          ],
          hints: [
            {
              label: "Tôi không thấy vòng lặp",
              body: "Kiểm tra <code>max-poll-records</code> và <code>max.poll.interval.ms</code> đã áp dụng (Spring log config consumer lúc khởi động) và group chưa commit quá các job."
            },
            {
              label: "Setting nào đặt ở đâu trong Spring Boot",
              body: "Setting phổ biến có key riêng như <code>spring.kafka.consumer.max-poll-records</code>; còn lại đặt dưới <code>spring.kafka.consumer.properties</code>."
            }
          ]
        }
      ],
      refs: [
        { desc: "Leader, follower, ISR, message đã commit, từ nguồn." },
        { desc: "acks, enable.idempotence, delivery.timeout.ms và mặc định." },
        { desc: "Các setting max.poll.interval.ms, session.timeout.ms, auto-commit, isolation.level." },
        { desc: "Ack mode, DefaultErrorHandler, DLT recoverer, retry topic." }
      ],
      qa: [
        {
          q: "Leader, follower và ISR là gì?",
          a: "Leader nhận mọi lệnh ghi; follower chép record của nó. ISR là leader cộng các follower theo kịp. Chỉ thành viên ISR được lên leader, nên kích thước ISR cho thấy dữ liệu an toàn đến đâu."
        },
        {
          q: "High watermark là gì?",
          a: "Offset mà mọi thành viên ISR đều có. Consumer chỉ đọc dưới nó, nên không bao giờ thấy record mà failover có thể làm biến mất."
        },
        {
          q: "Với acks=1 bạn có thể mất gì?",
          a: "Leader ack sau khi tự ghi. Nếu nó chết trước khi follower chép, record mất dù producer thấy thành công. acks=all tốn thêm một vòng replication."
        },
        {
          q: "Vì sao min.insync.replicas=2 với replication.factor=3?",
          a: "Không có nó, ISR co về leader và acks=all âm thầm thành acks=1. Có nó, dữ liệu nằm trên hai máy. Bạn trả bằng availability: hai replica chết thì ghi thất bại."
        },
        {
          q: "Cái gì quyết định at-most-once hay at-least-once?",
          a: "Vị trí commit offset so với side effect. Commit trước thì crash bỏ qua record; commit sau thì replay. Đa số chọn at-least-once cộng idempotence."
        },
        {
          q: "Consumer at-least-once: tránh trừ tiền hai lần thế nào?",
          a: "Lưu mỗi message id với ràng buộc unique trong cùng transaction với effect, và bỏ qua khi xung đột. Commit offset sau transaction."
        },
        {
          q: "Làm sao poison message không chặn partition?",
          a: "Giới hạn retry bằng BackOff, bỏ retry cho lỗi không retry được, và đẩy sang dead-letter topic. Bọc deserializer bằng ErrorHandlingDeserializer để record không parse được đi cùng đường."
        },
        {
          q: "Blocking retry so với @RetryableTopic?",
          a: "Blocking giữ thứ tự nhưng kẹt partition. @RetryableTopic giữ throughput nhưng record sau cùng key vượt lên. Dùng blocking cho state có thứ tự, non-blocking cho event độc lập."
        },
        {
          q: "Xử lý chậm gây rebalance thế nào?",
          a: "Nếu khoảng giữa các poll() vượt max.poll.interval.ms, consumer rời group, commit thất bại và record lặp lại. Sửa bằng max.poll.records nhỏ hơn hoặc xử lý nhanh hơn; tăng interval làm phát hiện kẹt chậm."
        },
        {
          q: "Kafka có exactly-once không?",
          a: "Trong Kafka thì có: transaction commit output và input offset nguyên tử. Database hay HTTP nằm ngoài, nên bạn quay về at-least-once cộng idempotent consumer."
        }
      ],
      checklist: [
        "Giải thích được leader, ISR, high watermark, mất do acks=1",
        "Biết setting không mất message và cái giá",
        "Tái hiện mất và trùng bằng cách dời commit",
        "Phác idempotent consumer với bảng id đã xử lý",
        "Gửi poison message vào dead-letter topic",
        "Tái hiện và sửa rebalance loop max.poll.interval.ms"
      ]
    }
  }
}
