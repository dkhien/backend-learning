// Vietnamese overlay for data/02_java.js — arrays align by index with the English file.
export default {
  id: "java",
  title: "Java Performance",
  desc: "Bên trong JVM, GC tuning, chẩn đoán memory leak và cơ chế thread pool. Các kỹ năng để chẩn đoán sự cố hiệu năng trên production mà không phải đoán mò.",
  weeks: {

  "java-w5": {
    num: "Tuần 5",
    title: "Bên trong JVM & GC Tuning",
    subtitle: "Xem GC pause biến thành latency spike của API",
    tagLabels: ["Java Performance", "~11 giờ"],
    story: "Lúc 2 giờ sáng, p99 của API chuyển tiền nhảy từ 40 ms lên 900 ms. CPU và database vẫn yên. GC log cho thấy mọi thread đều bị dừng.",
    intuition: {
      analogy: "Đĩa bẩn dồn trên bàn nhỏ (Eden), được dọn thường xuyên. Đĩa còn dùng chuyển ra kệ sau (Old Gen), dọn rất chậm.",
      breaks: "Young GC tốn theo số object sống sót, không theo rác. ZGC dọn khi app chạy, đổi lại tốn CPU."
    },
    setup: {
      desc: "App starter đã có /gc-stress. Không có lab kit? Dùng lệnh thủ công.",
      steps: [
        { text: "Chạy starter với GC flag. Trên Windows đặt <code>$env:LP_JVM_ARGS</code> và chạy <code>.\\labs\\lab.ps1 app</code>:" }
      ]
    },
    qa: [
      { q: "Vì sao phần lớn rác được thu ở young generation?", a: "Đa số object chết sớm, copy vài object sống sót ra khỏi vùng nhỏ rất rẻ. Đánh đổi: promote quá sớm làm đầy Old Gen và khiến GC sau đắt hơn." },
      { q: "G1 hay ZGC cho API nhạy latency?", a: "ZGC giữ pause rất ngắn với mọi kích thước heap nhưng tốn CPU và bộ nhớ hơn. G1 là mặc định, cân bằng throughput. Hãy đo p99 dưới tải thật." },
      { q: "-XX:MaxGCPauseMillis làm gì?", a: "Đó là mục tiêu của G1, không phải cam kết. Đặt quá thấp thì mỗi lần thu nhỏ hơn, dày hơn và throughput giảm." },
      { q: "Vì sao container bị OOMKilled dù dưới -Xmx?", a: "Metaspace, thread stack, code cache và direct buffer nằm ngoài heap, nhưng giới hạn container vẫn tính chúng. Hãy chừa headroom." },
      { q: "Có nên đặt -Xms bằng -Xmx cho service?", a: "Bằng nhau thì không resize heap và hành vi ổn định. Cái giá là giữ bộ nhớ cả lúc rảnh, đau khi nhiều service nhỏ chung node." },
      { q: "Làm sao chứng minh latency spike là do GC?", a: "Đối chiếu timestamp GC pause với các spike. Nếu không khớp, xem pool, lock hoặc lời gọi downstream. So từng sự kiện, đừng so số trung bình." }
    ],
    objectives: [
      "Gọi tên các vùng JVM heap theo trí nhớ",
      "Bật GC logging và đọc từng dòng log",
      "So pause time của G1 và ZGC dưới tải",
      "Tune -Xms, -Xmx và MaxGCPauseMillis hợp lý"
    ],
    diagram: {
      caption: "Các vùng JVM heap và vòng đời của object",
      intro: "Heap (Eden, Survivor, Old Gen) là thứ -Xmx giới hạn. Metaspace, thread stack và direct buffer nằm ngoài heap, nên chỉ tính heap khi định cỡ container sẽ gây OOMKill."
    },
    labs: [
      {
        title: "Bật GC logging và đọc những gì bạn thấy",
        goal: "Tạo sự kiện GC thật, rồi đọc log từng dòng.",
        setup: {
          desc: "Lab kit đã có /gc-stress. Không thì tự thêm và đặt flag trong IDE.",
          steps: [
            { text: "Chỉ cho cách thủ công: thêm endpoint này vào app (class @RestController bất kỳ):" },
            { text: "Chỉ cho cách thủ công: đặt các JVM flag này trong IntelliJ → Run → Edit Configurations → VM Options:" }
          ]
        },
        explore: [
          {
            text: "Gọi /gc-stress năm lần. Trong /tmp/gc.log tìm dòng 'Pause Young (Normal)' và phân tích định dạng.",
            predict: {
              ask: "Mỗi lần gọi cấp phát ~50 MB, clear mỗi 500 phần tử. Young hay Full GC?",
              answer: "Chủ yếu Young GC. Object chết nhanh ở Eden. Full GC nghĩa là heap quá nhỏ hoặc có thứ giữ object."
            },
            note: "Định dạng: GC(N) sự_kiện lý_do heap_trước→heap_sau(max) pause_ms"
          },
          {
            text: "Upload log lên gceasy.io, tìm Full GC nếu có. Cái gì kích hoạt nó, pause bao lâu?",
            note: "Full GC dừng cả JVM. Pause 300 ms phá timeout 200 ms."
          },
          { text: "Viết ra: Full GC 300 ms, caller timeout 500 ms. Người dùng thấy gì? Bạn phát hiện bằng cách nào?" },
          { text: "Thêm -XX:+DisableExplicitGC và gọi System.gc() trong endpoint. Full GC còn xảy ra không? Vì sao quan trọng?" }
        ],
        hints: [
          { label: "Đọc một dòng GC log", body: "Ví dụ: GC(3) Pause Young (Normal) 45M→12M(512M) 8.234ms nghĩa là heap giảm 45 MB xuống 12 MB, tối đa 512 MB, pause 8 ms. Full GC do: Old Gen đầy, System.gc(), cấp phát humongous thất bại." }
        ]
      },
      {
        title: "So sánh G1GC và ZGC dưới tải",
        goal: "Chạy một workload với G1 và ZGC, so pause, chọn một.",
        setup: {
          desc: "Apache Bench tạo tải trong khi app chạy từng GC.",
          steps: [
            { text: "Lệnh load test (chạy khi app đang chạy):" },
            { text: "Lab kit: restart giữa các lần chạy, chỉ đổi <code>LP_JVM_ARGS</code>. Lần ZGC:" }
          ]
        },
        explore: [
          {
            text: "Chạy load test với G1GC. Ghi max pause từ GC log.",
            note: "Ghi max pause, average pause, số Full GC."
          },
          {
            text: "Restart với ZGC và chạy cùng load test.",
            predict: {
              ask: "So với G1, max pause đổi thế nào, cái gì có thể tệ đi?",
              answer: "Max pause giảm mạnh vì ZGC concurrent. CPU hoặc throughput có thể tệ hơn; thread có thể chờ bộ nhớ."
            },
            note: "Ghi cùng các chỉ số."
          },
          { text: "Mở cả hai log trên gceasy.io. GC nào có pause ổn định hơn?" },
          { text: "Viết 3 câu: chọn GC nào cho API ngân hàng trên JDK 17, 4 core, heap 2 GB?" }
        ],
        hints: [
          { label: "G1 vs ZGC", body: "G1: mặc định, throughput tốt, pause target chỉnh được. ZGC: gần như concurrent, pause thường dưới 1 ms với mọi heap, throughput giảm nhẹ. API nhạy latency: ZGC. Batch job: G1." }
        ]
      }
    ],
    refs: [
      { desc: "Hướng dẫn chính thức. Đọc chương G1 và ZGC." },
      { desc: "Phân tích GC log trực quan. Gói free đủ." },
      { desc: "Chương 5–6 nói về JVM và GC tuning." }
    ],
    checklist: [
      "Tạo GC log thật có sự kiện Young GC",
      "Đọc một dòng GC mà không cần tra",
      "Biết cái gì kích hoạt Full GC",
      "So max pause G1 và ZGC cùng tải",
      "Biện luận được G1 hay ZGC cho API"
    ]
  },

  "java-w6": {
    num: "Tuần 6",
    title: "Memory Leak & Thread Dump",
    subtitle: "Tìm leak và nhận ra cạn thread pool",
    tagLabels: ["Java Performance", "~11 giờ"],
    story: "Service chết vì OutOfMemoryError ba ngày sau mỗi lần deploy. Restart mỗi đêm che được tới khi traffic gấp đôi. Một static map chỉ phình ra. Thử bên dưới.",
    intuition: {
      analogy: "Leak là quầy gửi áo không trả áo, nên không vứt được gì. Thread dump là bức ảnh chụp mọi công nhân.",
      breaks: "Object leak vẫn reachable, GC không hỏng. Một dump không thấy chuyển động; chụp vài lần."
    },
    setup: {
      desc: "Starter có /hold; bạn viết stub /leak. Không có lab kit? Dùng lệnh thủ công.",
      steps: [
        { text: "Khởi động app với heap nhỏ và tự động ghi heap dump:" },
        { text: "<code>jps -l</code> phải hiện <code>com.banking.app.BankingAppApplication</code>. Nếu JPA chặn khởi động, chạy <code>./labs/lab.sh up db</code>, rồi <code>./labs/lab.sh app db</code>." }
      ]
    },
    qa: [
      { q: "Có garbage collector mà Java vẫn leak được bằng cách nào?", a: "GC chỉ giải phóng object unreachable. Leak là object vẫn reachable nhưng không bao giờ dùng lại, qua static collection, ThreadLocal hay registry. Hãy giới hạn hoặc gỡ tham chiếu." },
      { q: "Phân biệt leak với heap tăng bình thường thế nào?", a: "Xem heap sau full collection. Đáy cứ tăng dưới tải ổn định là leak; răng cưa quay về đáy ổn định là khỏe." },
      { q: "Heap dump hay thread dump?", a: "Heap dump cho biết ai giữ bộ nhớ; nó lớn, có thể chứa dữ liệu nhạy cảm và làm JVM pause. Thread dump cho biết thread đang làm gì; rẻ nhưng không nói về việc giữ object." },
      { q: "Vì sao ThreadLocal rủi ro trong server?", a: "Thread pool sống lâu bằng app, nên giá trị không remove rò sang request sau. Hãy gọi remove() trong finally." },
      { q: "Cạn pool trông thế nào trong thread dump?", a: "Nhiều request thread bị park trong đường borrow hoặc getConnection của pool. Pool lớn hơn có thể chỉ dời hàng đợi sang database; hãy tìm ai giữ connection." },
      { q: "Tăng heap có sửa được leak không?", a: "Không. Nó chỉ hoãn crash và làm dump chậm hơn. Nó mua thêm thời gian khi sự cố để bạn chụp dump." }
    ],
    objectives: [
      "Tạo leak và xem heap tăng bằng jstat",
      "Lấy heap dump và tìm leak trong MAT",
      "Lấy thread dump và đọc thread state",
      "Nhận ra HikariCP cạn pool trong thread dump"
    ],
    labs: [
      {
        title: "Tạo leak, quan sát, rồi tìm ra nó",
        goal: "Tạo leak, tạo tải, lấy heap dump, tìm nó trong MAT.",
        setup: {
          desc: "Lab kit đặt sẵn flag; /leak là stub. Flag thủ công là dự phòng.",
          steps: [
            { text: "Chỉ cho cách thủ công: đặt các JVM flag này (IntelliJ → Run → Edit Configurations → VM Options):" }
          ]
        },
        explore: [
          { text: "Trước khi xem hint, chọn cấu trúc Java phình mãi trong static field. Viết vào <code>/leak</code>, restart." },
          {
            text: "Ở Terminal 1, khởi động load test.",
            note: "Cài ab: apt install apache2-utils (Linux) hoặc brew install httpd (macOS)."
          },
          {
            text: "Ở Terminal 2, tìm PID và theo dõi Old Gen theo thời gian thực.",
            predict: {
              ask: "Dưới leak, cột O sau mỗi full collection sẽ ra sao?",
              answer: "Mỗi lần giảm ít hơn vì static map giữ mọi thứ reachable. Cuối cùng full GC không giải phóng gì: OutOfMemoryError."
            },
            note: "Nhìn O leo tới 100%; rồi app ghi heap dump vào /tmp/."
          },
          {
            text: "Chụp heap dump thủ công trước khi OOM, rồi mở bằng Eclipse MAT.",
            note: "Trong Leak Suspects, theo 'Shortest paths to accumulation point' tới static field của bạn."
          },
          { text: "Sửa leak. Rồi kể hai kiểu leak khác: một với ThreadLocal, một với listener." }
        ],
        hints: [
          { label: "Leak cố ý đơn giản", body: "private static final Map<String, byte[]> cache = new HashMap<>(); Mỗi request: cache.put(UUID.randomUUID().toString(), new byte[50_000]); Không gì xóa nó. Trong MAT: controller → static HashMap → byte array." },
          { label: "Bốn kiểu leak trong Spring Boot", body: "1) Static collection không giới hạn. 2) ThreadLocal set trong filter, không bao giờ remove. 3) Listener bỏ lại trong registry sống lâu. 4) Classloader leak khi redeploy, làm Metaspace phình thay vì heap." }
        ]
      },
      {
        title: "Phân tích thread dump",
        goal: "Đọc thread dump để tìm thread bị kẹt và cạn pool.",
        setup: {
          desc: "/hold giữ thread 30 giây. Starter đã có; bỏ qua nếu dùng app riêng.",
          steps: [{}]
        },
        explore: [
          { text: "Gọi /hold với 10 request đồng thời, rồi chụp thread dump khi chúng đang chạy." },
          {
            text: "Mở dump và tìm các thread đang ngủ. Bạn thấy state và stack nào?",
            predict: {
              ask: "Mười request sleep trong /hold. State nào, có tốn CPU không?",
              answer: "TIMED_WAITING, Thread.sleep trên đỉnh. Không tốn CPU, nhưng mỗi cái giữ một request thread, nên lời gọi chậm làm cạn pool."
            },
            note: "WAITING là chờ vô hạn; BLOCKED là chờ monitor lock."
          },
          {
            text: "Dán dump vào fastthread.io và đọc biểu đồ Thread State.",
            note: "BLOCKED nhiều là tranh chấp lock. Nhiều thread trong getConnection của HikariCP là cạn pool."
          },
          { text: "Mô phỏng cạn pool: pool 3, endpoint giữ connection 5 giây, 10 request. Dump nhanh. Thread đang chờ cho thấy gì?" }
        ],
        hints: [
          { label: "Dấu hiệu cạn HikariCP", body: "Thread chờ hiện TIMED_WAITING: LockSupport.parkNanos → ConcurrentBag.borrow → HikariPool.getConnection → HikariDataSource.getConnection. Nhiều thread như vậy là cạn pool; kiểm tra maximum-pool-size và connection-timeout. Profile db của starter: pool 3, timeout 3 giây." }
        ]
      }
    ],
    refs: [
      { desc: "Công cụ heap dump chuẩn; Leak Suspects tìm ra leak." },
      { desc: "Phân tích thread dump trực quan; báo deadlock và block." },
      { desc: "Kiểu phổ biến: static, ThreadLocal, listener, classloader." }
    ],
    checklist: [
      "Tạo leak và thấy O% leo trong jstat",
      "Lấy heap dump và mở trong MAT",
      "Tìm object leak qua Leak Suspects",
      "Đọc thread state trong thread dump",
      "Nhận ra thread chờ HikariCP trong dump"
    ]
  }

  }
}
