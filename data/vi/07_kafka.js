// Vietnamese overlay for data/07_kafka.js — arrays align by index with the English file.
export default {
  id: "kafka",
  title: "Kafka",
  desc: "Kafka từ nguyên lý đến độ tin cậy trên production: log, partition, key, consumer group, replication, commit offset và xử lý lỗi.",
  weeks: {

  "kafka-w17": {
    num: "Tuần 17",
    title: "Kafka: từ log đến cluster",
    subtitle: "Topic, offset, partition, key, consumer group và broker, mỗi lần một ý",
    tagLabels: ["Kafka", "~12 giờ"],
    objectives: [
      "Giải thích vì sao đặt một log giữa hai service giúp chịu được những sự cố làm hỏng lời gọi đồng bộ",
      "Xem và tua lại committed offset của một consumer group bằng kafka-consumer-groups.sh",
      "Đoán được message có key sẽ rơi vào đâu và giải thích vì sao thứ tự chỉ đúng trong một partition",
      "Định cỡ consumer group so với số partition, giải thích consumer ngồi không và rebalance",
      "Tái hiện lỗi phá thứ tự theo key khi tăng số partition, và nêu các cách tránh",
      "Mô tả broker chứa gì và một broker chết thì kéo theo những gì khi chỉ có một bản sao"
    ],
    story: "Payment service gọi billing qua HTTP cho mỗi giao dịch. Billing được deploy lại và chết bốn phút: 2.000 lời gọi thất bại, retry dồn lại, và payment service cạn thread vì phải chờ. Team thêm một message queue, từ đó sự cố không còn gây đau nữa. Một tháng sau, bug trong billing tính sai phí suốt một ngày. Bản sửa đã lên production và team muốn tính lại cho ngày hôm đó — nhưng queue đã xóa mọi message ngay khi billing ack. Thứ họ cần là một <span class=\"term\" data-def=\"Một dãy record có thứ tự, chỉ ghi thêm vào cuối, đọc không làm mất dữ liệu.\">log</span>: giữ message lại sau khi đã đọc, mỗi bên đọc đi theo tốc độ riêng, và có thể đọc lại.",
    intuition: {
      analogy: "Một cuốn sổ cái dùng chung trong văn phòng. Nhân viên chỉ được ghi dòng mới ở cuối, đánh số 0, 1, 2… Mỗi người đọc giữ một bookmark riêng. Đọc không xé trang, nên một nhóm khác có thể bắt đầu từ dòng 0 mà không làm phiền nhóm đầu, và người đọc lỡ làm sai có thể dời bookmark về để làm lại. Khi một cuốn sổ quá chậm để dùng chung, văn phòng giữ nhiều cuốn (partition) và một quy tắc cố định đưa mọi dòng của một khách hàng vào cùng một cuốn (key), nhờ đó lịch sử của mỗi khách hàng vẫn đúng thứ tự.",
      breaks: "Sổ thật được giữ mãi; Kafka xóa các segment cũ sau thời gian retention (hoặc, với compaction, chỉ giữ record mới nhất cho mỗi key), nên bạn chỉ replay được những gì còn được giữ. Và bookmark không nằm trong túi người đọc: consumer group commit nó vào chính Kafka (topic nội bộ __consumer_offsets), vì vậy một consumer khởi động lại hoặc được thay thế vẫn tiếp tục đúng chỗ group của nó đã dừng."
    },
    terms: [
      { def: "Một luồng message có tên, ví dụ <code>payments</code>. Đây chỉ là tên logic; dữ liệu nằm trong các partition của topic.", analogy: "tên ghi trên cuốn sổ" },
      { def: "Vị trí của một message trong partition: 0, 1, 2… được gán khi ghi và không bao giờ dùng lại. Offset <em>đã commit</em> của một group là offset tiếp theo nó sẽ đọc.", analogy: "số dòng" },
      { def: "Một log có thứ tự, chỉ ghi thêm vào cuối. Một topic có N partition. Đây là đơn vị của thứ tự (chỉ trong nó), của song song (mỗi group một người đọc) và của replication.", analogy: "một trong nhiều cuốn sổ" },
      { def: "Giá trị tùy chọn gắn trên message. Partitioner mặc định hash nó (murmur2) rồi lấy modulo số partition, nên cùng key thì chung partition và giữ thứ tự.", analogy: "tên khách hàng quyết định cuốn sổ" },
      { def: "Các consumer dùng chung một <code>group.id</code>. Mỗi partition được giao cho đúng một thành viên; mỗi group giữ committed offset riêng nên các group không ảnh hưởng nhau.", analogy: "một nhóm chia nhau các cuốn sổ, mỗi cuốn một bookmark" },
      { def: "Chia lại partition giữa các thành viên khi có người vào, rời hoặc ngừng phản hồi. Với giao thức mặc định (eager), mọi thành viên tạm dừng trong lúc đó.", analogy: "chia bài lại" },
      { def: "Log end offset trừ committed offset, theo từng partition: số message group còn phải xử lý. Đây là metric đầu tiên nên đặt cảnh báo." },
      { def: "Server Kafka lưu partition và phục vụ đọc ghi cho chúng. Nhiều broker tạo thành cluster; các KRaft controller quản lý metadata của cluster (broker nào làm leader cho partition nào)." }
    ],
    ddiaFoundations: {
      chapter: "Ch 3, 6, 11 (bản 1)",
      ideas: [
        "<strong>Ch 3 — log chỉ ghi thêm.</strong> Cấu trúc bền vững đơn giản nhất là chỉ ghi vào cuối. Ghi tuần tự nhanh trên mọi loại đĩa, và dữ liệu cũ bị bỏ bằng cách xóa cả file segment chứ không sửa tại chỗ. Một partition của Kafka chính là như vậy: một thư mục các file segment đặt tên theo offset đầu tiên của chúng.",
        "<strong>Ch 11 — broker dạng log so với queue truyền thống.</strong> Broker truyền thống xóa message khi đã được ack và giao message cho consumer nào đang rảnh. Broker dạng log giữ message lại và giao mỗi partition cho một consumer của group. Bạn được replay và nhiều bên đọc độc lập; cái giá là độ song song bị giới hạn bởi số partition, và một message chậm giữ chân cả partition của nó.",
        "<strong>Ch 11 — tiến độ chỉ là một con số.</strong> Vì partition có thứ tự, tiến độ của consumer chỉ là offset nó đã tới. Lưu con số này rất rẻ và replay trở nên đơn giản — dời con số về — miễn là dữ liệu vẫn còn trong retention.",
        "<strong>Ch 6 — chia partition theo hash của key.</strong> Hash rải key đều nhưng xóa mọi thứ tự giữa các key khác nhau, và không chữa được lệch tải: một key khổng lồ vẫn tạo ra một hot partition. Chọn key có nhiều giá trị khác nhau, và để mọi thứ cần giữ thứ tự dùng chung một key.",
        "<strong>Ch 6 — vì sao hash mod N là quy tắc tồi.</strong> Khi N thay đổi, phần lớn key bị chuyển sang chỗ khác. Database tránh điều này bằng cách tạo nhiều partition hơn hẳn số node và di chuyển nguyên partition. Kafka cũng giữ N cố định và di chuyển partition giữa các broker — nên trường hợp duy nhất bạn phải trả giá mod N là khi tăng số partition của một topic."
      ],
      read: "Ch 3 mục 'Data Structures That Power Your Database' (hash index, segment, compaction); Ch 6 các mục 'Partitioning by Hash of Key', 'Skewed Workloads and Relieving Hot Spots', 'How not to do it: hash mod N'; Ch 11 mục 'Partitioned Logs' (log so với messaging truyền thống, consumer offset, replay message cũ)."
    },
    labs: [
      {
        title: "Log: offset, bookmark và replay",
        goal: "Ghi vào một topic một partition, đọc nó bằng một consumer group, xem committed offset và lag, rồi tua group về đầu để replay toàn bộ.",
        setup: {
          desc: "Kafka một node ở chế độ KRaft (một process vừa là broker vừa là controller) dùng image chính thức <code>apache/kafka</code>, khởi động bằng lab kit (chạy từ thư mục gốc của repo). Lệnh dành cho bash hoặc zsh; trên Windows dùng WSL hoặc Git Bash (kit cũng có <code>.\\labs\\lab.ps1</code>). Không có lab kit? <code>docker run -d --name kafka-lab -p 9092:9092 apache/kafka:4.0.0</code>",
          steps: [
            { text: "Khởi động Kafka. Lệnh trả về khi broker đã healthy; broker lắng nghe ở <code>localhost:9092</code>." },
            { text: "Hai hàm tiện ích giúp lệnh ngắn gọn: <code>kbin</code> cho phép pipe dữ liệu vào tool, <code>kit</code> chạy tương tác để Ctrl-C tới được tool. Định nghĩa chúng trong mọi terminal bạn mở." },
            { text: "Kiểm tra broker đã trả lời (không in gì nghĩa là đã chạy và chưa có topic nào):" }
          ]
        },
        explore: [
          {
            text: "Tạo một topic chỉ có một partition, để cả topic là một log duy nhất.",
            note: "Replication factor 1 vì chỉ có một broker. Tuần 18 giải thích vì sao production dùng 3."
          },
          { text: "Ghi thêm năm message." },
          {
            text: "Đọc toàn bộ log, in offset của từng message. Sau đó chạy lại y hệt lệnh đó lần thứ hai.",
            note: "Cả hai lần đều thấy offset 0–4: đọc không xóa gì cả. Khi không có <code>--group</code>, tool dùng một group dùng một lần và không commit gì, nên lần nào cũng bắt đầu từ đầu. Khi <code>--timeout-ms</code> kết thúc console consumer, Kafka 4.0 in <code>ERROR ... TimeoutException</code> trước dòng đếm message: ở đây đó là cách thoát bình thường, không phải lỗi."
          },
          {
            text: "Giờ đọc với tư cách consumer group <code>billing</code>. Chạy lệnh hai lần.",
            predict: {
              ask: "Lần chạy <em>thứ hai</em> in ra bao nhiêu message?",
              answer: "Không có cái nào. Lần đầu đã commit offset 5 cho group <code>billing</code> (offset tiếp theo cần đọc) trước khi thoát, nên lần hai bắt đầu ở 5 và không thấy gì mới. <code>--from-beginning</code> chỉ có tác dụng khi group chưa có committed offset."
            }
          },
          {
            text: "Xem bookmark của group. Sau đó ghi thêm ba message và xem lại.",
            note: "Lần đầu CURRENT-OFFSET 5, LOG-END-OFFSET 5, LAG 0. Sau khi ghi: LOG-END-OFFSET 8, LAG 3. Billing không chạy nhưng không mất gì: việc cần làm nằm chờ trong log. LAG là con số bạn đặt cảnh báo trên production."
          },
          {
            text: "Replay: tua group về đầu. Xem trước bằng <code>--dry-run</code>, áp dụng bằng <code>--execute</code>, rồi consume lại với group <code>billing</code>.",
            note: "Nhận lại đủ tám message. Đây là cách xử lý lại sau khi sửa bug. Các đích khác: <code>--to-offset 3</code>, <code>--shift-by -2</code>, <code>--to-datetime 2026-01-01T00:00:00.000</code>. Kafka chỉ cho reset khi group không có thành viên nào đang chạy."
          },
          {
            text: "Chạy một group thứ hai, <code>audit</code>, rồi describe lại <code>billing</code>.",
            predict: {
              ask: "<code>audit</code> có thấy các message mà <code>billing</code> đã xử lý không? Nó có làm thay đổi offset của billing không?",
              answer: "Nó thấy đủ tám message, và offset của billing không nhúc nhích. Mỗi group có committed offset riêng. Đó là tính chất 'nhiều bên đọc độc lập' mà một queue xóa khi đọc không thể cho bạn."
            }
          }
        ],
        hints: [
          { label: "Reset báo lỗi: group chưa inactive", body: "Dừng mọi consumer của group đó (Ctrl-C, hoặc chờ <code>--timeout-ms</code> kết thúc) rồi thử lại. Kafka không cho dời offset khi đang có thành viên chạy." },
          { label: "Committed offset được lưu ở đâu?", body: "Trong topic nội bộ <code>__consumer_offsets</code>, theo khóa group, topic và partition. Sau khi có group commit, <code>kafka-topics.sh --list</code> sẽ hiện topic này." },
          { label: "Không nhận được gì cả", body: "Kiểm tra container đang chạy (<code>docker ps</code>) và chờ vài giây sau khi khởi động. Nếu consume với <code>--group</code> mà không nhận được gì, nhiều khả năng group đã commit tới cuối log: hãy describe nó." }
        ]
      },
      {
        title: "Key, partition và cách consumer group chia partition",
        goal: "Thấy rằng cùng key thì chung partition, message không key thì không, và cách một group chia ba partition cho một, ba và năm consumer.",
        setup: {
          desc: "Kafka từ lab 1 vẫn chạy, các hàm tiện ích đã định nghĩa. Phần consumer group cần tối đa sáu terminal (năm consumer và một terminal để describe).",
          steps: [
            { text: "Tạo một topic có ba partition:" }
          ]
        },
        explore: [
          { text: "Ghi các event có key: phần trước dấu hai chấm là key (một account id)." },
          {
            text: "Đọc lại toàn bộ kèm partition, key và offset.",
            predict: {
              ask: "Ba event của acc-1 có nằm cùng một partition không, và chúng hiện ra theo thứ tự nào?",
              answer: "Cùng một partition, đúng thứ tự gửi: open, deposit, withdraw. Partitioner hash key, nên cùng key luôn ra cùng partition. Partition nào là do hash quyết định, không phải bạn. Event của các account khác nhau ở các partition khác nhau có thể xen kẽ theo thứ tự bất kỳ."
            }
          },
          {
            text: "Giờ ghi sáu message không có key và đọc lại theo cách tương tự.",
            predict: {
              ask: "Sáu message không key gửi liền một lượt sẽ rơi vào đâu?",
              answer: "Thường là cùng một partition. Từ Kafka 3.3, partitioner mặc định là 'uniform sticky': khi không có key nó lấp đầy một batch cho một partition rồi mới chuyển sang partition khác. Cách này hiệu quả, nhưng nghĩa là không có thứ tự theo entity và không rải đều trong những lượt gửi ngắn; tải chỉ cân bằng dần qua nhiều batch."
            }
          },
          {
            text: "Terminal A: chạy một consumer lâu dài trong group <code>billing</code>. Terminal B: describe các thành viên của group.",
            note: "Lệnh đầu chạy ở terminal A cho tới khi Ctrl-C; lệnh thứ hai chạy ở terminal B. Một thành viên, <code>#PARTITIONS</code> 3: consumer duy nhất giữ tất cả."
          },
          {
            text: "Chạy thêm hai consumer bằng cùng lệnh trong terminal mới (tổng cộng ba) rồi describe lại. Sau đó chạy thêm hai cái nữa (tổng cộng năm).",
            predict: {
              ask: "Với năm consumer và ba partition, <code>--describe --members</code> hiện gì?",
              answer: "Ba thành viên mỗi người một partition và hai thành viên có <code>#PARTITIONS</code> 0. Một partition không bao giờ bị chia cho hai thành viên của cùng group, nên số partition là trần song song của một group. Thành viên ngồi không vẫn có ích: chúng tiếp quản khi một thành viên đang chạy bị lỗi."
            }
          },
          {
            text: "Dừng một consumer đang có partition bằng Ctrl-C và describe group ngay lập tức.",
            note: "Rebalance chuyển partition của nó sang thành viên khác, thành viên này tiếp tục từ committed offset. Tắt sạch sẽ thì rời group ngay; process bị crash chỉ bị phát hiện sau <code>session.timeout.ms</code> (mặc định 45 s từ Kafka 3.0), và partition của nó không ai đọc cho đến lúc đó. Output describe có thể còn liệt kê <code>payments</code> không có member: đó là offset đã commit của lab 1, vì bạn dùng lại tên group <code>billing</code>."
          }
        ],
        hints: [
          { label: "Partition được chọn chính xác thế nào?", body: "Nếu record chỉ định partition thì dùng đúng partition đó. Nếu không, khi có key: <code>toPositive(murmur2(keyBytes)) % numPartitions</code>. Khi không có key: sticky partitioner chọn một partition cho mỗi batch. <code>kafkaTemplate.send(topic, key, value)</code> của Spring theo đúng các quy tắc này." },
          { label: "Tương đương trong Spring của 'thêm consumer'", body: "<code>@KafkaListener(concurrency = \"3\")</code> hoặc <code>spring.kafka.listener.concurrency: 3</code> chạy ba consumer trong một instance. Tổng số trên mọi instance của group vẫn bị giới hạn bởi số partition." },
          { label: "Hai group, cùng một topic", body: "Chạy một consumer với <code>--group audit</code> trong khi các consumer của billing đang chạy: audit nhận cả ba partition cho riêng mình. Các group không bao giờ chia partition với nhau." }
        ]
      },
      {
        title: "Tăng số partition làm vỡ thứ tự theo key",
        goal: "Tái hiện lỗi vỡ thứ tự: sau khi đổi số partition, event của một account nằm ở hai partition và có thể bị xử lý sai thứ tự.",
        setup: {
          desc: "Cùng broker và các hàm tiện ích. Lab này dùng một topic mới.",
          steps: [ {} ]
        },
        explore: [
          { text: "Ghi event 1–3 cho sáu account, key là account." },
          {
            text: "Đếm event theo từng cặp (partition, key) và ghi lại partition của mỗi account.",
            note: "Mỗi account xuất hiện một lần với số đếm 3: mọi event của nó nằm trong một partition."
          },
          {
            text: "Tăng topic từ 3 lên 6 partition.",
            predict: {
              ask: "Một key đang nằm ở partition 1: event <em>mới</em> của nó có thể rơi vào những partition nào?",
              answer: "Chỉ partition 1 hoặc partition 4. Partitioner tính hash % N, và h % 6 luôn bằng h % 3 hoặc h % 3 + 3. Khoảng một nửa số key bị chuyển. Event cũ vẫn nằm yên: Kafka không bao giờ di chuyển record đã có giữa các partition."
            }
          },
          {
            text: "Ghi event 4–5 cho cùng các account, rồi chạy lại lệnh đếm ở bước 2.",
            note: "Một số account giờ xuất hiện hai lần: đếm 3 ở partition cũ và đếm 2 ở một partition mới (3, 4 hoặc 5)."
          },
          {
            text: "Làm cho việc sai thứ tự hiện ra. Chọn một account đã bị chuyển và chỉ đọc partition mới của nó (với bộ key này <code>acc-1</code> sang partition 3; nếu của bạn khác thì thay số 3).",
            note: "Bạn thấy e4 và e5 mà không có dấu vết của e1–e3. Trong một group, thành viên giữ partition mới có thể áp dụng e4 trong khi thành viên giữ partition cũ còn đang chậm ở e3. Producer đang chạy cũng chỉ đổi sau lần refresh metadata tiếp theo (<code>metadata.max.age.ms</code>, mặc định 5 phút), nên thay đổi thậm chí không diễn ra tức thì."
          },
          {
            text: "Tự nghĩ cách bạn sẽ tránh được chuyện này, rồi so với phần ghi chú.",
            note: "Tạo topic với đủ partition cho mức tăng trưởng dự kiến (mỗi partition tốn file handle, bộ nhớ và công bầu leader, nên không phải vô hạn). Nếu buộc phải tăng: dừng producer, để consumer xử lý hết tới lag 0, alter, rồi chạy lại. Hoặc tạo topic mới nhiều partition hơn và chuyển sang có kế hoạch. Kafka không cho giảm số partition."
          }
        ],
        hints: [
          { label: "Sao Kafka không chuyển luôn record cũ?", body: "Offset là vị trí trong log của một partition, và committed offset của mọi group đều trỏ vào các log đó. Di chuyển record sẽ làm tất cả chúng mất hiệu lực. Kafka giữ log bất biến và để bài toán ánh xạ lại cho bạn." },
          { label: "Custom partitioner có sửa được không?", body: "Chỉ khi nó không bao giờ phụ thuộc vào số partition (ví dụ một bảng key → partition do bạn tự quản lý). Mọi công thức dùng N đều chuyển key khi N thay đổi." }
        ]
      }
    ],
    refs: [
      { desc: "Event, topic, partition, producer, consumer và các đảm bảo, gói gọn trong vài trang." },
      { desc: "Cách dựng một node chính thức và các console tool dùng trong các lab này." },
      { desc: "Giải thích --describe, --members và --reset-offsets kèm ví dụ." },
      { desc: "Image chính thức: config KRaft mặc định, biến môi trường và các tag." },
      { desc: "Message broker dạng log, consumer offset và replay, so sánh với queue truyền thống." },
      { desc: "Visualizer giấy phép MIT; ý tưởng dòng chú thích 'đang xảy ra gì' lấy từ đây (không dùng lại code)." },
      { desc: "Ý tưởng cho bảng end/committed/lag, nút làm chậm consumer và hiển thị key trên message (không dùng lại code)." }
    ],
    qa: [
      { q: "Vì sao đặt một log giữa hai service thay vì gọi trực tiếp?", a: "Gọi trực tiếp buộc hai bên phụ thuộc availability của nhau: billing chết hoặc chậm thì payment lỗi hoặc bị chặn. Log tách chúng về mặt thời gian: producer ghi xong là đi tiếp, consumer bắt kịp khi có thể. Cái giá là việc xử lý diễn ra sau chứ không tức thì, thêm một hệ thống phải vận hành, và bạn phải tự lo duplicate và thứ tự." },
      { q: "Kafka khác queue truyền thống như RabbitMQ hay SQS ở đâu?", a: "Queue thường xóa message khi đã được ack và giao message cho consumer nào đang rảnh. Kafka giữ log trong thời gian retention và mỗi group tự theo dõi offset của mình, nên có thể replay và nhiều group đọc độc lập. Đánh đổi: độ song song của Kafka gắn với số partition và một record chậm chặn cả partition, còn queue đơn giản hơn cho việc phân phối task với ack từng message, routing và ưu tiên." },
      { q: "Offset là gì, và committed offset của một group nghĩa là gì?", a: "Offset là vị trí của record trong một partition, được gán khi ghi và không bao giờ dùng lại. Committed offset là thứ consumer group đã lưu cho từng partition: offset tiếp theo nó sẽ đọc. Sau restart hoặc rebalance, chủ mới tiếp tục từ đó, nên commit trước hay sau khi xử lý quyết định bạn mất việc hay làm trùng việc." },
      { q: "Kafka đảm bảo thứ tự — chính xác là thứ tự của cái gì?", a: "Chỉ trong một partition: record được đọc theo đúng thứ tự đã ghi. Giữa các partition không có thứ tự nào. Muốn event của một entity đúng thứ tự, cho chúng cùng key để vào một partition, và đừng xử lý song song các record của một partition bên trong consumer." },
      { q: "Producer chọn partition như thế nào?", a: "Nếu chỉ định partition thì dùng partition đó. Nếu không, key khác null được hash bằng murmur2 rồi modulo số partition, nên cùng key luôn chung partition chừng nào số partition không đổi. Không có key thì mặc định (từ 3.3) là uniform sticky partitioner: lấp đầy một batch cho một partition rồi đổi, rải tải đều theo thời gian nhưng không giữ thứ tự theo entity." },
      { q: "Topic có 3 partition, consumer group chạy 5 consumer. Chuyện gì xảy ra?", a: "Ba consumer mỗi cái nhận một partition; hai cái không nhận gì và ngồi không. Một partition không bao giờ do hai thành viên cùng group chia nhau, nên số partition giới hạn độ song song. Thành viên dư vẫn có ích: chúng tiếp quản nhanh khi một thành viên đang chạy bị chết." },
      { q: "Hai service đều phải nhận mọi message của 'payments'. Làm thế nào?", a: "Cho chúng hai group.id khác nhau. Mỗi group nhận mọi partition và giữ offset riêng, nên một bên chậm không ảnh hưởng bên kia. Nếu dùng chung group.id, chúng sẽ chia nhau partition và mỗi bên chỉ thấy một phần dữ liệu." },
      { q: "Rebalance là gì và vì sao nó gây hại?", a: "Đó là việc group coordinator chia lại partition khi có thành viên vào, rời hoặc trễ hạn. Với giao thức eager mặc định, mọi thành viên ngừng consume cho tới khi có phân chia mới, và những record đã xử lý mà chưa commit sẽ bị chủ mới đọc lại. Cooperative rebalancing và static membership (group.instance.id) giảm thời gian dừng và sự xáo trộn khi deploy." },
      { q: "Vì sao tăng số partition làm vỡ thứ tự, và tránh bằng cách nào?", a: "Partition là hash(key) % N, nên N mới đưa khoảng một nửa số key sang partition khác trong khi record cũ của chúng vẫn ở partition cũ. Khi đó hai consumer có thể xử lý đồng thời event cũ và mới của cùng một account. Tránh bằng cách đặt dư partition từ đầu, hoặc xả hết (dừng producer, chờ lag 0) rồi mới alter, hoặc chuyển sang topic mới; Kafka không cho giảm partition lại." },
      { q: "Broker chứa gì, và chuyện gì xảy ra khi một broker chết với replication factor 1?", a: "Broker lưu log của các partition và phục vụ đọc ghi cho những partition nó làm leader. Khi chỉ có một bản, các partition trên broker chết không dùng được: producer giữ trong buffer và retry đến hết delivery.timeout.ms, consumer của các partition đó đứng im, các partition khác vẫn chạy. Nếu mất đĩa thì mất luôn dữ liệu, đó là lý do production dùng replication factor 3." },
      { q: "Vì sao Kafka nhanh dù ghi mọi thứ xuống đĩa?", a: "Ghi là nối tuần tự vào cuối, thứ mà đĩa và page cache của hệ điều hành xử lý rất tốt; producer gom batch và nén; consumer đọc các đoạn tuần tự, và khi không dùng TLS broker có thể gửi dữ liệu file thẳng ra socket bằng zero-copy. Đánh đổi là độ bền đến từ replication giữa các broker chứ không phải fsync từng message." }
    ],
    checklist: [
      "Đã chạy Kafka một node (KRaft) và tạo topic bằng CLI",
      "Đã đọc committed offset và lag bằng kafka-consumer-groups.sh --describe",
      "Đã replay một topic bằng cách reset offset của group, và thấy group thứ hai đọc độc lập",
      "Đã kiểm chứng cùng key thì chung partition, message không key thì không",
      "Đã thấy thành viên ngồi không khi group có nhiều consumer hơn partition",
      "Đã tái hiện lỗi vỡ thứ tự theo key sau khi tăng partition",
      "Giải thích được topic, partition, offset, key, consumer group, rebalance và broker mà không cần ghi chú"
    ]
  },

  "kafka-w18": {
    num: "Tuần 18",
    title: "Kafka: độ tin cậy trong thực tế",
    subtitle: "Replication, commit offset, retry và dead letter: message bị mất hoặc bị trùng ở đâu",
    tagLabels: ["Kafka", "~12 giờ"],
    objectives: [
      "Giải thích leader, follower, ISR và high watermark, và vì sao consumer chỉ đọc được tới high watermark",
      "Chọn setting cho producer và topic để không mất message đã được ack, và nêu cái giá của từng setting",
      "Tái hiện việc mất và trùng message bằng cách dời vị trí commit offset so với lúc xử lý",
      "Đưa một poison message sang dead-letter topic bằng DefaultErrorHandler, DeadLetterPublishingRecoverer và ErrorHandlingDeserializer",
      "Chẩn đoán vòng lặp rebalance do xử lý lâu hơn max.poll.interval.ms, và sửa nó",
      "Giải thích exactly-once trong Kafka nghĩa là gì và vì sao side effect vẫn cần idempotent consumer"
    ],
    story: "Một broker trong cluster payments khởi động lại khi vá kernel. Producer dùng <code>acks=1</code>: leader đã ack 37 giao dịch chuyển tiền mà follower chưa kịp chép, một follower lên làm leader, và 37 record đó biến mất trong khi log của producer vẫn ghi 'đã gửi'. Cũng đêm đó, một consumer khởi động lại giữa chừng một batch và áp dụng 200 giao dịch lần thứ hai, vì offset của chúng chưa từng được commit. Rồi một message sai định dạng chặn một partition suốt một giờ trong khi listener cứ retry nó mãi. Lần nào Kafka cũng chạy đúng như thiết kế. Sai là ở ba setting và một quyết định thiết kế.",
    intuition: {
      analogy: "Một công chứng viên với hai trợ lý. Công chứng viên (leader) ghi mỗi hợp đồng vào sổ gốc; các trợ lý (follower) chép từng dòng mới vào sổ của mình. Một dòng chỉ được tính là chính thức (nằm dưới high watermark) khi mọi trợ lý đang theo kịp (ISR) đã chép xong. Với acks=all, khách chỉ nhận biên nhận cho dòng chính thức; với acks=1, công chứng viên đưa biên nhận ngay khi vừa viết xong — và nếu họ gục trước khi ai kịp chép, tờ biên nhận vô giá trị. Ở phía đọc, một nhân viên xử lý hợp đồng bằng bookmark: dời bookmark trước khi làm thì crash sẽ bỏ sót việc; dời sau khi làm thì crash sẽ làm lặp việc.",
      breaks: "Trợ lý bị tụt lại không được chờ: follower chậm quá <code>replica.lag.time.max.ms</code> bị loại khỏi ISR, nên 'mọi trợ lý đang theo kịp' có thể co lại chỉ còn công chứng viên, trừ khi <code>min.insync.replicas</code> ngăn điều đó. Và biên nhận chỉ bao phủ Kafka: những gì nhân viên làm ở bên ngoài — ghi database, gửi email, gọi HTTP — không được Kafka hoàn tác hay loại trùng."
    },
    terms: [
      { def: "Một bản sao của một partition trên một broker. <code>replication.factor</code> (thường là 3) là số bản, mỗi bản ở một broker khác nhau." },
      { def: "Mỗi partition có một replica làm leader: nhận mọi lần ghi và phục vụ đọc. Follower liên tục fetch từ leader và ghi đúng các record đó tại đúng các offset đó." },
      { def: "In-sync replicas: leader cùng các follower vừa theo kịp gần đây (trong <code>replica.lag.time.max.ms</code>, mặc định 30 s). Khi tắt unclean election, chỉ thành viên ISR mới được lên làm leader.", analogy: "những trợ lý đang theo kịp" },
      { def: "Offset mà tới đó mọi thành viên ISR đều có dữ liệu. Consumer chỉ đọc được phần dưới nó, nên không bao giờ thấy một record có thể bị failover lấy mất.", analogy: "dòng 'chính thức'" },
      { def: "Setting của producer: <code>0</code> không chờ, <code>1</code> chờ leader ghi xong, <code>all</code> chờ tới khi mọi thành viên ISR có record. Mặc định là <code>all</code> từ Kafka 3.0." },
      { def: "Setting của topic hoặc broker: với <code>acks=all</code>, lần ghi bị từ chối (NotEnoughReplicas) nếu ISR nhỏ hơn giá trị này. Mặc định là 1." },
      { def: "Chỉ commit offset sau khi xử lý xong. Crash ở giữa hai việc sẽ replay record, nên không mất gì nhưng sẽ có duplicate. Commit trước thì thành at-most-once: không trùng, nhưng có thể mất." },
      { def: "Việc xử lý cho cùng một kết quả dù chạy hai lần, ví dụ ghi id của mỗi message dưới một unique constraint trong cùng transaction với side effect. Nó biến việc giao at-least-once thành kết quả coi như exactly-once." },
      { def: "Record lỗi mỗi lần được xử lý (dữ liệu hỏng, bug). Với retry chặn, nó làm đứng cả partition cho tới khi bị bỏ qua hoặc được cất đi." },
      { def: "Topic để cất những record lỗi mãi, kèm thông tin lỗi trong header, để partition đi tiếp được và ai đó có thể xem xét hoặc replay chúng sau." },
      { def: "Khoảng thời gian tối đa giữa hai lần gọi <code>poll()</code> (mặc định 5 phút). Vượt quá thì consumer bị coi là bị kẹt: nó rời group và partition của nó được chia lại." },
      { def: "<code>enable.idempotence=true</code> (mặc định từ Kafka 3.0): broker loại các bản trùng sinh ra do producer retry, dựa trên producer id và sequence number theo từng partition. Nó không loại trùng event nghiệp vụ của bạn." }
    ],
    ddiaFoundations: {
      chapter: "Ch 5, 8, 9, 11 (bản 1)",
      ideas: [
        "<strong>Ch 5 — replication một leader.</strong> Mọi lần ghi đi tới một leader và các follower áp dụng cùng log theo cùng thứ tự. Replication hoàn toàn đồng bộ thì đứng lại vì bất kỳ follower chậm nào, hoàn toàn bất đồng bộ thì mất dữ liệu đã ack khi failover. Kafka nằm ở giữa: acks=all chờ các replica đang in-sync, và ISR loại những follower tụt lại quá xa.",
        "<strong>Ch 5 — failover là lúc dữ liệu biến mất.</strong> Nếu leader mới thiếu những lần ghi mới nhất, chúng bị bỏ đi, và mọi thứ đã hành động dựa trên chúng trở nên không nhất quán. High watermark giữ cho consumer không bao giờ thấy những lần ghi như vậy; acks=all cùng min.insync.replicas=2 đảm bảo một lần ghi đã ack tồn tại trên ít nhất hai máy.",
        "<strong>Ch 8 — không phân biệt được chậm với chết.</strong> Qua mạng, một process bị pause và một process đã crash trông giống hệt nhau, nên mọi cơ chế phát hiện lỗi đều là timeout, tức là một phỏng đoán. session.timeout.ms và max.poll.interval.ms chính là những phỏng đoán đó: quá ngắn thì báo lỗi nhầm và rebalance dồn dập, quá dài thì lỗi thật lâu mới được khắc phục.",
        "<strong>Ch 8 — zombie cần được fencing.</strong> Một process từng bị pause có thể tỉnh dậy và vẫn tin mình đang giữ việc. Kafka chặn nó lại: consumer đã bị loại khỏi group mang generation cũ nên lần commit offset của nó bị từ chối; transactional producer mang epoch để chặn các instance cũ hơn.",
        "<strong>Ch 9 và 11 — đảm bảo giao nhận đến từ chỗ bạn ghi lại tiến độ.</strong> Commit sau side effect cho at-least-once; exactly-once cần side effect và dấu tiến độ được commit nguyên tử cùng nhau, hoặc side effect phải idempotent. Kafka transaction cho phiên bản nguyên tử chỉ với pipeline từ Kafka sang Kafka; ghi database hay gọi HTTP bên ngoài Kafka vẫn cần idempotence."
      ],
      read: "Ch 5 các mục 'Leaders and Followers', 'Handling Node Outages'; Ch 8 các mục 'Unreliable Networks', 'Process Pauses', 'The leader and the lock' (fencing token); Ch 9 mục 'Ordering Guarantees'; Ch 11 mục 'Fault Tolerance' (exactly-once, idempotence)."
    },
    setup: {
      label: "Tham khảo: các setting để không mất message đã được ack",
      note: `<table class="compare-table"><thead><tr><th>Setting</th><th>Đặt ở đâu</th><th>Giá trị</th><th>Được gì</th><th>Mất gì</th></tr></thead><tbody>
<tr><td><code>acks</code></td><td>producer</td><td><code>all</code></td><td>Ack nghĩa là mọi thành viên ISR đã có record.</td><td>Độ trễ ghi cao hơn: phải chờ follower in-sync chậm nhất.</td></tr>
<tr><td><code>replication.factor</code></td><td>topic</td><td><code>3</code></td><td>Chịu được việc mất một broker, kể cả lúc bảo trì.</td><td>Gấp ba dung lượng đĩa và lưu lượng replication.</td></tr>
<tr><td><code>min.insync.replicas</code></td><td>topic / broker</td><td><code>2</code></td><td>acks=all luôn có nghĩa là ít nhất hai bản; nếu không thì lần ghi bị từ chối.</td><td>Khi hai trong ba replica chết, ghi thất bại: đổi availability lấy độ bền.</td></tr>
<tr><td><code>unclean.leader.election.enable</code></td><td>topic / broker</td><td><code>false</code> (mặc định)</td><td>Replica không in-sync không bao giờ lên leader, nên dữ liệu đã commit không bị cắt.</td><td>Nếu không còn replica in-sync nào sống, partition offline cho tới khi có một cái quay lại.</td></tr>
<tr><td><code>enable.idempotence</code></td><td>producer</td><td><code>true</code> (mặc định từ 3.0)</td><td>Retry không tạo bản trùng và không đảo thứ tự record trong một partition.</td><td>Cần acks=all và tối đa 5 request đang bay (đúng với mặc định).</td></tr>
<tr><td>commit sau khi xử lý</td><td>consumer</td><td>tắt auto-commit, Spring <code>ack-mode</code></td><td>Crash không làm bỏ sót record nào (at-least-once).</td><td>Có duplicate sau crash và rebalance: consumer phải idempotent.</td></tr>
</tbody></table>
<div class="callout info"><div class="callout-title">Idempotent producer so với transaction</div><p>Idempotent producer loại bỏ bản trùng do chính nó retry, theo từng partition, trong một phiên của producer. Transaction (<code>transactional.id</code>, consumer dùng <code>isolation.level=read_committed</code>) đi xa hơn: một bước consume-process-produce có thể ghi record đầu ra và consumer offset một cách nguyên tử. Đó là exactly-once của Kafka, và nó chỉ đúng bên trong Kafka. Một lần update database hay gọi HTTP trong lúc xử lý nằm ngoài transaction, nên vẫn cần idempotent consumer (tuần 19 nói về inbox và outbox pattern).</p></div>
<div class="callout concept"><div class="callout-title">Biết tên: Spring Cloud Stream</div><p>Một lớp trừu tượng cao hơn của Spring: bạn viết các bean <code>java.util.function.Consumer</code>/<code>Function</code> và bind chúng với topic trong config, qua một binder cho Kafka (hoặc RabbitMQ). Nó bớt boilerplate và có setting retry, DLQ riêng. Đánh đổi: thêm một lớp giữa bạn và Kafka client, nên tuning sâu và debug phải đi qua các abstraction của nó. Luôn đặt consumer <code>group</code> ở đó; thiếu nó bạn nhận một anonymous group bắt đầu từ offset mới nhất.</p></div>`
    },
    labs: [
      {
        title: "Commit trước hay sau khi xử lý: mất message hay trùng message",
        goal: "Làm crash một Spring Kafka consumer tại một record chọn trước và thấy rằng commit trước thì mất record, còn commit sau khi xử lý thì record được giao hai lần.",
        setup: {
          desc: "Vẫn Kafka và các hàm tiện ích của tuần 17 (<code>./labs/lab.sh up kafka</code>; định nghĩa <code>kbin</code>/<code>kit</code> trong mỗi terminal). Dùng app mẫu trong <code>labs/starter</code>, đã có sẵn spring-kafka và bootstrap server. Đặt các class vào một package mới dưới <code>com.banking.app</code> (ví dụ ở đây giả định <code>com.banking.app.w18</code>) và YAML vào <code>labs/starter/src/main/resources/application-lab.yml</code>. Chạy từ thư mục gốc của repo bằng <code>./labs/lab.sh app kafka,lab</code> (Windows: <code>.\\labs\\lab.ps1 app \"kafka,lab\"</code>).",
          steps: [
            { text: "Một topic một partition giúp output dễ theo dõi:" },
            { text: "<code>application-lab.yml</code> — container chỉ commit khi listener gọi <code>acknowledge()</code>:" },
            { text: "Listener. <code>Runtime.halt</code> giết JVM mà không chạy shutdown hook, giống <code>kill -9</code>, nên không có gì kịp commit trên đường thoát:" }
          ]
        },
        explore: [
          { text: "Ghi năm giao dịch thanh toán." },
          {
            text: "Chạy ở chế độ commit-first với crash tại pay-3, rồi chạy lại không crash. Biến môi trường ghi đè <code>lab.mode</code> và <code>lab.crash-on</code> nhờ relaxed binding của Spring.",
            predict: {
              ask: "Qua cả hai lần chạy, những giao dịch nào được in ra PROCESSED?",
              answer: "pay-1, pay-2, pay-4, pay-5. Offset của pay-3 đã được commit rồi JVM chết trước khi xử lý nó; lần chạy thứ hai bắt đầu sau nó. pay-3 bị mất, một cách âm thầm: không có lỗi ở đâu cả. Đây là at-most-once."
            },
            note: "Dừng lần chạy thứ hai bằng Ctrl-C sau khi nó in xong pay-5."
          },
          {
            text: "Hỏi Kafka xem nó nghĩ chuyện gì đã xảy ra.",
            note: "CURRENT-OFFSET 5, LAG 0. Với Kafka, group hoàn toàn bắt kịp. Lag không bao giờ để lộ kiểu mất mát này; chỉ đối soát side effect của bạn mới phát hiện được."
          },
          {
            text: "Ghi pay-6 đến pay-10 và lặp lại thí nghiệm ở chế độ commit-after, crash tại pay-8.",
            predict: {
              ask: "pay-8 bị làm sao qua hai lần chạy?",
              answer: "Nó được xử lý hai lần: PROCESSED pay-8 xuất hiện ở cả hai lần chạy. Side effect đã xảy ra nhưng offset chưa được commit trước khi crash, nên consumer khởi động lại đọc nó lần nữa. Không mất gì; duplicate là cái giá của at-least-once."
            }
          },
          {
            text: "Nghĩ kỹ về auto-commit mà không cần chạy: <code>enable.auto.commit=true</code> khiến Kafka client tự commit theo chu kỳ từ bên trong <code>poll()</code>.",
            predict: {
              ask: "Listener đẩy từng record sang một thread pool rồi return ngay. App bị kill khi còn mười record đang xếp hàng trong pool. Chúng bị làm sao?",
              answer: "Chúng bị mất. Lần poll() tiếp theo đã commit offset của chúng dù chưa làm gì cả. Với xử lý đồng bộ, auto-commit chỉ commit các record trả về từ những lần poll trước, gần như at-least-once; đẩy sang xử lý bất đồng bộ biến nó thành at-most-once. Vì vậy container của Spring Kafka tắt auto-commit trừ khi bạn bật tường minh, và tự commit theo ack-mode."
            }
          },
          {
            text: "Làm cho duplicate trở nên vô hại bằng idempotent consumer. Phác thảo trước khi xem: một bảng id các message đã xử lý có unique key, được ghi trong cùng database transaction với side effect.",
            note: "Chạy lệnh INSERT trong cùng transaction với lần update nghiệp vụ. Nếu nó chèn 0 dòng thì message đã được xử lý rồi: bỏ qua side effect. Chỉ acknowledge sau khi transaction commit. Khi replay, lệnh insert đụng primary key và không thay đổi gì. Đây là ý tưởng inbox; tuần 19 nói kỹ về nó, kể cả nên dùng gì làm message id."
          }
        ],
        hints: [
          { label: "App không đọc được gì", body: "Có thể group <code>ledger</code> đã ở cuối log. Describe nó; reset bằng <code>--reset-offsets --to-earliest --execute</code> trong lúc app đang dừng." },
          { label: "Các ack mode của Spring, mỗi cái một dòng", body: "<code>BATCH</code> (mặc định): commit sau khi xử lý xong mọi record của một lần poll. <code>RECORD</code>: sau mỗi record. <code>MANUAL</code> / <code>MANUAL_IMMEDIATE</code>: khi bạn gọi <code>acknowledge()</code> (xếp hàng tới cuối batch so với commit ngay lập tức)." },
          { label: "Chạy không cần lab kit", body: "Trong <code>labs/starter</code>: <code>./mvnw spring-boot:run -Dspring-boot.run.profiles=kafka,lab</code> với cùng các biến môi trường. Trong PowerShell hãy đặt trước: <code>$env:LAB_MODE=\"commit-first\"</code>." }
        ]
      },
      {
        title: "Poison message → đưa sang dead-letter topic",
        goal: "Retry một record lỗi với số lần giới hạn, cất nó vào dead-letter topic, giữ cho partition tiếp tục chạy, và xử lý cả những record không thể deserialize.",
        setup: {
          desc: "Vẫn Kafka và app mẫu đó. Xoá listener của lab 1, rồi thay <code>application-lab.yml</code> bằng file dưới đây (đổi <code>com.banking.app.w18</code> nếu bạn dùng package khác). Chạy bằng <code>./labs/lab.sh app kafka,lab</code>.",
          steps: [
            { text: "Các topic. Recoverer publish sang <code>&lt;topic&gt;-dlt</code> (Spring Kafka đời cũ dùng <code>.DLT</code>), vào cùng số partition với record gốc, nên DLT cần ít nhất bằng ấy partition:" },
            { text: "<code>application.yml</code>: value dạng JSON, được bọc trong <code>ErrorHandlingDeserializer</code> để byte hỏng biến thành một lỗi mà container xử lý được:" },
            { text: "Payload, listener và error handler. Spring Boot tự gắn bean <code>CommonErrorHandler</code> vào listener container factory mà nó auto-configure:" }
          ]
        },
        explore: [
          { text: "Chạy app, rồi ghi ba giao dịch cho một account; cái ở giữa không hợp lệ. Dấu phân cách key là <code>|</code> vì JSON có dấu hai chấm." },
          {
            text: "Theo dõi log của ứng dụng.",
            predict: {
              ask: "Với <code>FixedBackOff(1000, 2)</code>, p2 được thử bao nhiêu lần, và khi nào p3 được xử lý?",
              answer: "Ba lần (lần đầu cộng hai lần retry) cách nhau khoảng một giây, rồi recoverer publish p2 sang payments-in-dlt và container commit vượt qua nó. Chỉ khi đó p3 mới được xử lý. p3 phải chờ vì các retry này là retry chặn: cùng partition, cùng thread. Thứ tự được giữ, đổi lại partition bị đứng trong lúc retry."
            },
            note: "Trong lúc retry không có stack trace nào: hãy tìm các dòng <code>Seeking to offset</code> cách nhau khoảng một giây, rồi dòng <code>PROCESSED</code> của p3."
          },
          {
            text: "Đọc dead-letter topic kèm header.",
            note: "Các header như <code>kafka_dlt-original-topic</code>, <code>kafka_dlt-original-partition</code>, <code>kafka_dlt-original-offset</code> và <code>kafka_dlt-exception-message</code> cho biết record đến từ đâu và vì sao lỗi: đủ mọi thứ để xem xét, sửa và replay sau này. Có bộ lọc vì một header chứa cả stack trace (bỏ hai dòng cuối để xem toàn bộ); header partition và offset là số nhị phân nên in ra thành byte không đọc được. Key và value nằm cuối dòng, sau header cuối cùng."
          },
          {
            text: "Lỗi validation không bao giờ thành công khi retry, vậy thì đừng retry chúng. Thêm một dòng vào bean error handler, khởi động lại, và gửi thêm một giao dịch không hợp lệ.",
            note: "Record đi thẳng sang DLT ngay lần lỗi đầu tiên. Hãy phân loại lỗi: dữ liệu hỏng và bug thì không đáng retry; timeout và tạm thời không truy cập được thì nên retry."
          },
          {
            text: "Giờ gửi một record hoàn toàn không phải JSON.",
            predict: {
              ask: "Record này lỗi ở đâu, và sẽ được retry bao nhiêu lần?",
              answer: "Nó lỗi ở deserializer, bên trong poll(), trước khi listener của bạn chạy. ErrorHandlingDeserializer bắt lỗi và đưa cho container một record mang DeserializationException, thứ DefaultErrorHandler coi là không retry được: nó đi thẳng sang DLT kèm byte gốc. Không có lớp bọc này, exception bật ra từ chính poll(), nằm ngoài luồng retry-và-recover thông thường, và trước đây thường khiến consumer lỗi mãi ở cùng một offset: poison pill kinh điển."
            }
          },
          {
            text: "Đọc về phương án không chặn, không cần chạy: <code>@RetryableTopic</code> chuyển record lỗi sang các retry topic có độ trễ, để partition chính tiếp tục chạy.",
            note: "Đánh đổi: trong lúc p2 chờ ở retry topic, p3 của cùng account được xử lý trước, nên thứ tự theo key bị phá. Dùng retry chặn khi thứ tự quan trọng (số dư, thay đổi trạng thái); retry không chặn khi cần throughput và các record độc lập với nhau."
          }
        ],
        hints: [
          { label: "Value trong DLT trông như bị mã hóa", body: "Với record lỗi deserialize, recoverer publish byte gốc, và JsonSerializer của template ghi mảng byte thành một chuỗi JSON (base64). Trên production, hãy đưa cho recoverer một template có serializer để nguyên byte[], ví dụ <code>DelegatingByTypeSerializer</code> của Spring." },
          { label: "DLT trống hoặc sai số partition", body: "Đích mặc định là <code>payments-in-dlt</code>, cùng số partition. Nếu bạn không tạo nó với ít nhất bằng số partition của <code>payments-in</code>, broker tự tạo nó với một partition, recoverer log một WARN <code>Destination resolver returned non-existent partition</code> và để producer tự chọn partition." },
          { label: "Các import", body: "Cần import: <code>org.springframework.kafka.listener.DefaultErrorHandler</code>, <code>org.springframework.kafka.listener.DeadLetterPublishingRecoverer</code>, <code>org.springframework.kafka.core.KafkaOperations</code>, <code>org.springframework.util.backoff.FixedBackOff</code>." }
        ]
      },
      {
        title: "Xử lý chậm → vòng lặp rebalance",
        goal: "Làm cho việc xử lý vượt quá max.poll.interval.ms, quan sát consumer rời group và xử lý lại cùng các record mãi mãi, rồi sửa nó.",
        setup: {
          desc: "Vẫn Kafka và app mẫu đó. Xoá các class của lab 2, rồi thay <code>application-lab.yml</code> một lần nữa. Chạy bằng <code>./labs/lab.sh app kafka,lab</code>.",
          steps: [
            {},
            { text: "Năm record mỗi lần poll và ngân sách 10 giây giữa hai lần poll:" },
            { text: "Mỗi job mất ba giây:" }
          ]
        },
        explore: [
          { text: "Ghi mười job, rồi chạy app." },
          {
            text: "Theo dõi log trong một phút.",
            predict: {
              ask: "Năm record mỗi lần poll, mỗi cái ba giây, max.poll.interval.ms = 10 s. Sau một phút log hiện gì?",
              answer: "job-1 đến job-5 lặp đi lặp lại. Sau 10 s không poll, client rời group (một WARN báo consumer poll timeout đã hết hạn). Lần commit cuối batch thất bại với CommitFailedException vì thành viên không còn thuộc group. Ở lần poll tiếp theo nó vào lại group, nhận lại partition và bắt đầu lại từ committed offset cuối. Không có tiến triển, và mỗi record bị xử lý rất nhiều lần."
            }
          },
          {
            text: "Nhìn group từ phía Kafka trong lúc vòng lặp đang chạy. Lặp lại các lệnh vài lần.",
            note: "STATE liên tục chuyển giữa Stable, Empty (thành viên duy nhất vừa rời đi) và các trạng thái rebalance, và không có gì được commit: LOG-END-OFFSET đứng ở 10 còn CURRENT-OFFSET và LAG hiện <code>-</code> (nếu group từng commit, LAG sẽ đứng yên). Rebalance liên tục mà lag không giảm là dấu hiệu nhận biết của lỗi này."
          },
          {
            text: "Sửa bằng cách cho khối lượng việc của một lần poll nằm trong ngân sách: đặt <code>max-poll-records: 2</code> (2 × 3 s = 6 s < 10 s), khởi động lại, và xem job 1–10 hoàn tất đúng một lần.",
            note: "Các cách sửa khác và cái giá của chúng: tăng max.poll.interval.ms (mặc định 5 phút) — consumer thật sự bị kẹt sẽ bị phát hiện muộn hơn; làm việc xử lý nhanh hơn hoặc chuyển I/O chậm ra chỗ khác; tránh đẩy record sang thread khác chỉ để tiếp tục poll, trừ khi bạn cũng pause partition và commit đúng cách, nếu không bạn lại quay về chuyện mất record."
          },
          {
            text: "So sánh hai timeout có thể loại consumer khỏi group.",
            note: "<code>session.timeout.ms</code> (mặc định 45 s từ 3.0) được đo bằng heartbeat từ một background thread: nó phát hiện process chết hoặc mạng bị chia cắt. <code>max.poll.interval.ms</code> được đo theo vòng poll của bạn: nó phát hiện process còn sống nhưng kẹt trong việc xử lý. GC pause dài có thể kích hoạt cái thứ nhất; listener chậm kích hoạt cái thứ hai."
          },
          {
            text: "Biết tên cho production: rebalance ở mỗi lần deploy được giảm bằng static membership (<code>group.instance.id</code>, thành viên khởi động lại được nhận lại partition mà không cần rebalance nếu quay lại trong session timeout) và bằng assignor cooperative-sticky (chỉ thu hồi những partition thật sự phải chuyển)."
          }
        ],
        hints: [
          { label: "Tôi không thấy vòng lặp", body: "Kiểm tra <code>max-poll-records</code> và <code>max.poll.interval.ms</code> đã được áp dụng: Spring in toàn bộ consumer config khi khởi động. Đồng thời chắc chắn group chưa commit vượt qua các job: hãy describe nó." },
          { label: "Setting nào đặt ở đâu trong Spring Boot", body: "Các setting phổ biến của client có key riêng (<code>spring.kafka.consumer.max-poll-records</code>); những cái khác đặt dưới <code>spring.kafka.consumer.properties</code> với đúng tên Kafka trong dấu ngoặc vuông." }
        ]
      }
    ],
    refs: [
      { desc: "Leader, follower, ISR, message đã commit và unclean leader election, từ tài liệu gốc." },
      { desc: "acks, enable.idempotence, delivery.timeout.ms và các giá trị mặc định." },
      { desc: "Các setting max.poll.interval.ms, session.timeout.ms, enable.auto.commit, isolation.level và giá trị mặc định." },
      { desc: "Listener container, ack mode, DefaultErrorHandler, DeadLetterPublishingRecoverer, ErrorHandlingDeserializer, retry topic." },
      { desc: "Diễn đạt rõ 'committed = có ở mọi replica ISR' và leader mới có thể có hoặc không có những gì." },
      { desc: "Failover leader và mất dữ liệu đã ghi; fault tolerance, exactly-once và idempotence trong stream processing." },
      { desc: "Ý tưởng vẽ các bản sao replica và bộ chọn tốc độ chậm/thường/nhanh (không dùng lại code)." },
      { desc: "Ý tưởng điều khiển từng bước với vạch high watermark tiến lên khi follower bắt kịp (không dùng lại code)." }
    ],
    qa: [
      { q: "Leader, follower và ISR của một partition là gì?", a: "Leader là replica nhận mọi lần ghi và phục vụ đọc; follower fetch từ nó và ghi đúng các record đó tại đúng các offset đó. ISR là leader cùng các follower đã theo kịp trong replica.lag.time.max.ms. Chỉ thành viên ISR mới được lên làm leader (khi tắt unclean election), vì vậy kích thước ISR là thước đo thật của việc dữ liệu đang an toàn tới đâu." },
      { q: "High watermark là gì, và vì sao consumer chỉ đọc được tới đó?", a: "Đó là offset mà tới đó mọi thành viên ISR đều có dữ liệu. Record phía trên nó chỉ có ở một số replica và có thể biến mất nếu leader chết và một follower thiếu chúng lên thay. Nếu consumer đọc được chúng, nó có thể hành động dựa trên một record sau đó biến khỏi log, nên Kafka chỉ cho thấy phần chắc chắn sống sót qua failover." },
      { q: "acks=1 so với acks=all: acks=1 có thể làm mất gì?", a: "Với acks=1, leader ack ngay khi vừa ghi record vào máy mình. Nếu nó crash trước khi follower nào kịp chép, một follower lên leader mà không có record đó, trong khi producer đã được báo thành công: mất âm thầm. acks=all chờ mọi thành viên ISR, đổi lại thêm độ trễ của một vòng replication." },
      { q: "Vì sao dùng min.insync.replicas=2 với replication.factor=3, và cái giá là gì?", a: "acks=all chỉ chờ các replica đang nằm trong ISR; nếu follower tụt lại, ISR có thể co còn một mình leader và acks=all âm thầm trở thành acks=1. min.insync.replicas=2 từ chối ghi trong tình huống đó, nên một lần ghi đã ack luôn nằm trên hai máy. Cái giá là availability: khi hai trong ba replica chết, producer nhận lỗi NotEnoughReplicas thay vì ghi được." },
      { q: "Unclean leader election là gì, và vì sao mặc định bị tắt?", a: "Nó cho phép một replica không thuộc ISR lên làm leader khi không còn replica in-sync nào sống. Replica đó thiếu các record đã commit gần đây, và log bị cắt về đúng những gì nó có, nên dữ liệu đã ack bị mất. Khi tắt, partition offline cho tới khi một replica in-sync quay lại: bạn chọn consistency thay vì availability, lựa chọn đúng cho thanh toán." },
      { q: "At-most-once so với at-least-once: điều gì quyết định bạn nhận được cái nào?", a: "Vị trí commit offset so với side effect. Commit trước thì crash làm bỏ sót record (at-most-once); commit sau thì crash làm replay nó (at-least-once). Hầu hết hệ thống chọn at-least-once và làm việc xử lý idempotent, vì duplicate thì phát hiện được còn record bị mất thường không phát hiện được." },
      { q: "Consumer của bạn là at-least-once. Làm sao để duplicate không gây trừ tiền hai lần?", a: "Làm việc xử lý idempotent: ghi id của mỗi message (hoặc một business key như payment id) dưới unique constraint trong cùng database transaction với side effect, và bỏ qua khi insert bị trùng. Commit offset sau khi transaction xong. Cách này cho kết quả coi như exactly-once mà không cần Kafka transaction, thứ dù sao cũng không bao phủ database của bạn." },
      { q: "Poison message là gì và làm sao để nó không chặn một partition?", a: "Là record lỗi mỗi lần được xử lý, ví dụ dữ liệu hỏng hoặc bug. Với retry chặn, nó làm đứng mọi thứ phía sau trong partition. Giới hạn số lần retry (DefaultErrorHandler với một BackOff), không retry các lỗi không đáng retry, và publish record sang dead-letter topic bằng DeadLetterPublishingRecoverer; bọc deserializer bằng ErrorHandlingDeserializer để record không parse được cũng đi cùng đường đó." },
      { q: "Retry chặn so với @RetryableTopic: đánh đổi là gì?", a: "Retry chặn giữ record tại chỗ, nên thứ tự trong partition được bảo toàn, nhưng partition đứng suốt thời gian retry. @RetryableTopic chuyển record sang các retry topic có độ trễ và để partition tiếp tục, giữ được throughput nhưng cho record sau của cùng key vượt lên trước. Dùng retry chặn cho trạng thái phải đổi đúng thứ tự, retry không chặn cho các event độc lập." },
      { q: "Xử lý chậm gây rebalance như thế nào, và sửa ra sao?", a: "Nếu thời gian giữa hai lần poll() vượt max.poll.interval.ms, client cho rằng vòng poll bị kẹt và rời group; partition của nó bị chuyển đi, lần commit thất bại, và các record bị xử lý lại — có thể thành vòng lặp vô tận. Sửa bằng cách giảm max.poll.records, tăng tốc xử lý, hoặc tăng interval (khiến consumer kẹt thật bị phát hiện muộn hơn). Đừng nhầm với session.timeout.ms, thứ phát hiện process chết qua heartbeat." },
      { q: "Kafka có cho bạn exactly-once không?", a: "Bên trong Kafka thì có: idempotent producer cùng transaction cho phép một bước consume-transform-produce commit đầu ra và offset đầu vào một cách nguyên tử, và consumer read_committed chỉ thấy kết quả đã commit. Ngay khi việc xử lý chạm vào thứ gì bên ngoài Kafka, như database hay HTTP API, side effect đó không thuộc transaction, nên bạn quay về at-least-once và cần idempotent consumer." },
      { q: "Idempotent producer bảo vệ khỏi điều gì, và không bảo vệ khỏi điều gì?", a: "Nó ngăn việc producer retry ghi cùng một record hai lần hoặc sai thứ tự trong một partition: broker theo dõi producer id và sequence number theo từng partition. Nó không giúp gì nếu ứng dụng của bạn gọi send() hai lần cho cùng một event nghiệp vụ, hoặc sau khi producer khởi động lại với id mới; trường hợp đó cần loại trùng ở mức nghiệp vụ." }
    ],
    checklist: [
      "Vẽ được leader, follower, ISR, high watermark và giải thích acks=1 có thể làm mất gì",
      "Nắm các setting chống mất dữ liệu (acks, replication.factor, min.insync.replicas, unclean election, idempotence) và cái giá của từng cái",
      "Đã tái hiện mất message khi commit trước xử lý và trùng message khi commit sau xử lý",
      "Đã phác thảo idempotent consumer với bảng processed-message",
      "Đã gửi một poison message sang dead-letter topic và đọc header của nó",
      "Đã tái hiện và sửa vòng lặp rebalance do max.poll.interval.ms",
      "Giải thích được vì sao exactly-once dừng lại ở ranh giới của Kafka"
    ]
  }

  }
}
