// Vietnamese overlay for data/02_java.js — arrays align by index with the English file.
export default {
  id: "java",
  title: "Java Performance",
  desc: "Bên trong JVM, GC tuning, chẩn đoán memory leak và cơ chế thread pool. Các kỹ năng để chẩn đoán sự cố hiệu năng trên production mà không phải đoán mò.",
  weeks: {

  "java-w5": {
    num: "Tuần 5",
    title: "Bên trong JVM & GC Tuning",
    subtitle: "Hiểu JVM quản lý bộ nhớ thế nào và GC pause biến thành latency spike của API ra sao",
    tagLabels: ["Java Performance", "~11 giờ"],
    story: "Một API chuyển tiền bình thường trả lời trong 40 ms. Vài lần mỗi giờ, p99 nhảy lên 900 ms và caller bị timeout, trong khi biểu đồ database và CPU trông vẫn yên ổn. GC log cho thấy nguyên nhân: JVM đã dừng mọi thread của ứng dụng để thu hồi bộ nhớ. Không đọc log đó, team cứ tiếp tục tune sai tầng.",
    intuition: {
      analogy: "Bếp của một nhà hàng. Đĩa bẩn mới dồn trên một cái bàn nhỏ (Eden) và được dọn nhanh, thường xuyên, vì phần lớn đã dùng xong. Vài thứ vẫn còn dùng thì chuyển ra kệ phía sau (Old Gen). Sắp xếp lại kệ sau là việc lớn hơn, và đôi khi mọi người phải ngừng nấu trong lúc đó.",
      breaks: "Collector không đi tìm rác; nó lần theo những gì còn reachable và thu hồi phần còn lại, nên chi phí young GC phụ thuộc số object sống sót hơn là lượng rác. Các concurrent collector như ZGC còn dọn trong khi đầu bếp vẫn làm việc, và trả giá bằng CPU cùng bộ nhớ dự phòng."
    },
    setup: {
      desc: "Không cần hạ tầng. App starter đã có sẵn <code>/gc-stress</code>. Không dùng lab kit? Làm theo các lệnh thủ công bên dưới.",
      steps: [
        { text: "Chạy starter với các GC flag (dừng bằng Ctrl+C). Trên Windows đặt <code>$env:LP_JVM_ARGS</code>, dùng đường dẫn log kiểu Windows và chạy <code>.\\labs\\lab.ps1 app</code>:" }
      ]
    },
    qa: [
      { q: "Vì sao phần lớn rác được thu ở young generation?", a: "Đa số object chết ngay sau khi được cấp phát (generational hypothesis). Copy vài object sống sót ra khỏi một vùng nhỏ rất rẻ. Đánh đổi: object bị promote quá sớm sẽ lấp đầy Old Gen và làm các lần thu sau tốn kém hơn." },
      { q: "G1 hay ZGC cho một API nhạy latency?", a: "ZGC giữ pause rất ngắn, gần như không phụ thuộc kích thước heap, nhưng tốn CPU hơn và cần bộ nhớ dư. G1 là mặc định và cân bằng throughput với pause target. Hãy quyết định bằng cách đo p99 và throughput dưới tải thật." },
      { q: "-XX:MaxGCPauseMillis làm gì?", a: "Nó là mục tiêu cho G1, không phải cam kết. G1 điều chỉnh lượng thu gom mỗi lần pause để cố đạt mục tiêu. Đặt quá thấp khiến các lần thu nhỏ hơn và dày hơn, có thể làm giảm throughput." },
      { q: "Vì sao container bị OOMKilled dù heap vẫn dưới -Xmx?", a: "Process còn dùng Metaspace, thread stack, code cache, direct buffer và cấu trúc của GC bên ngoài heap. Giới hạn của container tính tất cả. Chừa headroom thì phí một ít bộ nhớ nhưng tránh bị kill." },
      { q: "Có nên đặt -Xms bằng -Xmx cho một service?", a: "Đặt bằng nhau tránh việc resize heap và cho hành vi dễ đoán ngay từ lúc khởi động. Cái giá là giữ bộ nhớ cả khi rảnh, đáng kể khi nhiều service nhỏ dùng chung node." },
      { q: "Làm sao chứng minh một latency spike là do GC?", a: "Đối chiếu timestamp của pause trong GC log (hoặc metric GC pause của JVM) với các spike latency. Nếu không khớp, hãy xem pool, lock hoặc lời gọi downstream. So sánh bằng số trung bình dễ đánh lừa; hãy so từng sự kiện." }
    ],
    objectives: [
      "Gọi tên được từ trí nhớ mọi vùng của JVM heap: Eden, Survivor 0/1, Old Gen, Metaspace",
      "Bật GC logging và đọc đúng định dạng output",
      "Giải thích cách G1GC thu gom theo region và cơ chế pause target",
      "So sánh pause time của G1GC và ZGC dưới cùng một tải",
      "Tune -Xms, -Xmx và MaxGCPauseMillis cho profile của một service ngân hàng"
    ],
    diagram: {
      caption: "Các vùng JVM heap và vòng đời của object",
      intro: "JVM không dùng một khối bộ nhớ duy nhất mà chia thành nhiều vùng, mỗi vùng hành xử khác nhau. Heap (Eden, Survivor, Old Gen) do GC quản lý và là thứ -Xmx giới hạn. Còn Metaspace, thread stack và direct buffer nằm hoàn toàn ngoài heap. Nếu chỉ tính heap khi định cỡ container Kubernetes, các vùng off-heap sẽ gây OOMKill. Hiểu bố cục này là nền tảng cho cả tuần này lẫn tuần tuning tài nguyên K8s."
    },
    labs: [
      {
        title: "Bật GC logging và đọc những gì bạn thấy",
        goal: "Tạo ra các sự kiện GC thật, rồi đọc và diễn giải log từng dòng. Chưa cần lý thuyết: lấy dữ liệu trước, hiểu sau.",
        setup: {
          desc: "Dùng lab kit thì /gc-stress đã có sẵn: bỏ qua đoạn code bên dưới. Không dùng lab kit thì thêm nó vào app của bạn và đặt JVM flag trong run configuration của IDE.",
          steps: [
            { text: "Chỉ cho cách thủ công: thêm endpoint này vào app (class @RestController bất kỳ):" },
            { text: "Chỉ cho cách thủ công: đặt các JVM flag này trong IntelliJ → Run → Edit Configurations → VM Options:" }
          ]
        },
        explore: [
          {
            text: "Gọi /gc-stress năm lần. Sau đó mở /tmp/gc.log và tìm một sự kiện 'Pause Young (Normal)'. Tự phân tích định dạng trước khi đọc hint.",
            predict: {
              ask: "Endpoint cấp phát khoảng 50 MB mỗi lần gọi nhưng cứ 500 phần tử lại clear list. Bạn sẽ thấy chủ yếu Young GC hay Full GC?",
              answer: "Chủ yếu là young collection. Object nhanh chóng thành unreachable nên chết ngay ở Eden và rất ít tới được Old Gen. Nếu thấy Full GC ở đây thì có thể heap quá nhỏ hoặc có thứ gì đó đang giữ object."
            },
            note: "Tìm các dòng chứa 'Pause Young'. Định dạng là: GC(N) loại_sự_kiện lý_do heap_trước→heap_sau(heap_max) pause_ms"
          },
          {
            text: "Upload GC log lên gceasy.io và tìm một sự kiện Full GC nếu có. Cái gì kích hoạt nó? Nó pause lâu hơn Young GC bao nhiêu?",
            note: "Full GC dừng toàn bộ JVM. Nếu API có timeout 200ms mà GC mất 300ms, mọi request đang xử lý đều fail. Đó là mối liên hệ trực tiếp giữa GC và latency của API."
          },
          { text: "Viết câu trả lời: nếu service ngân hàng của bạn bị Full GC pause 300ms còn caller phía trên có timeout 500ms, người dùng thấy gì? Bạn phát hiện việc này trong log production bằng cách nào?" },
          { text: "Thử thêm -XX:+DisableExplicitGC vào flag. Gọi System.gc() trong endpoint. Nó còn kích hoạt Full GC không? Vì sao flag này quan trọng với thư viện bên thứ ba?" }
        ],
        hints: [
          { label: "Giải thích định dạng GC log", body: "Định dạng: [time][uptime][level][tags] GC(N) sự_kiện lý_do heap_trước→heap_sau(heap_max) pause_ms. Ví dụ: GC(3) Pause Young (Normal) (G1 Evacuation Pause) 45M→12M(512M) 8.234ms — heap đang dùng giảm từ 45MB xuống 12MB, heap tối đa 512MB, pause 8ms. 'Normal' = young GC thường. 'Concurrent Start' = G1 bắt đầu chu kỳ concurrent marking vì mức chiếm heap chạm ngưỡng. Nguyên nhân Full GC: Old Gen đầy, gọi System.gc() tường minh, cấp phát humongous thất bại." }
        ]
      },
      {
        title: "So sánh G1GC và ZGC dưới tải",
        goal: "Chạy cùng một workload với cả hai thuật toán GC. Đo max pause, average pause và throughput. Đưa ra khuyến nghị có lý do cho một service API ngân hàng.",
        setup: {
          desc: "Dùng Apache Bench để tạo tải trong khi app chạy với từng cấu hình GC.",
          steps: [
            { text: "Lệnh load test (chạy khi app đang chạy):" },
            { text: "Lab kit: khởi động lại app giữa các lần chạy, chỉ đổi <code>LP_JVM_ARGS</code>. Với lần chạy ZGC:" }
          ]
        },
        explore: [
          {
            text: "Chạy load test với G1GC. Ghi lại max pause từ GC log.",
            note: "Ghi lại: max pause, average pause, số sự kiện Full GC."
          },
          {
            text: "Khởi động lại với ZGC và chạy cùng load test.",
            predict: {
              ask: "So với G1, max pause thay đổi thế nào, và cái gì có thể tệ đi?",
              answer: "Max pause sẽ giảm mạnh vì ZGC làm phần lớn việc một cách concurrent. Throughput hoặc CPU có thể hơi tệ hơn, và với heap nhỏ mà cấp phát nhanh, thread có thể bị đứng chờ bộ nhớ."
            },
            note: "Ghi lại các chỉ số tương tự. Pause của ZGC phải ngắn hơn hẳn."
          },
          { text: "Mở cả hai log cạnh nhau trên gceasy.io. So sánh phân bố pause time. GC nào có pause ổn định hơn?" },
          { text: "Viết khuyến nghị 3 câu: với một API ngân hàng Backbase chạy JDK 17, 4 core và heap 2GB, bạn chọn GC nào và vì sao?" }
        ],
        hints: [
          { label: "Khi nào chọn G1GC, khi nào ZGC", body: "G1GC: mặc định từ JDK 9, throughput tốt, cấu hình được pause target, heap < 4GB, JDK 11+. ZGC: thu gom concurrent — phần lớn việc diễn ra trong khi app vẫn chạy, pause thường < 1ms bất kể kích thước heap, giảm nhẹ throughput. Với service API Backbase nơi p99 response time quan trọng: ZGC trên JDK 17+ thường tốt hơn. Với batch job nơi tổng throughput quan trọng hơn latency từng request: G1GC là ổn." }
        ]
      }
    ],
    refs: [
      { desc: "Hướng dẫn chính thức. Đọc các chương G1GC và ZGC." },
      { desc: "Công cụ phân tích GC log trực quan. Gói free đủ dùng cho lab này." },
      { desc: "Chương 5–6 nói về JVM/GC tuning theo cùng phương pháp của tuần này." }
    ],
    checklist: [
      "Tạo được GC log thật có sự kiện Young GC bằng endpoint stress",
      "Đọc được định dạng 'before→after(heap) pauseMs' mà không cần tra",
      "Xác định được cái gì kích hoạt Full GC và cách phòng tránh",
      "Chạy cùng tải với G1GC và ZGC — đã so sánh max pause",
      "Khuyến nghị được G1GC hay ZGC cho API ngân hàng với lý lẽ rõ ràng"
    ]
  },

  "java-w6": {
    num: "Tuần 6",
    title: "Memory Leak, Heap Dump & Thread Pool",
    subtitle: "Tìm leak trên production và chẩn đoán cạn thread pool từ thread dump",
    tagLabels: ["Java Performance", "~11 giờ"],
    story: "Service chạy ổn sau mỗi lần deploy rồi chết vì OutOfMemoryError ba ngày sau. Restart thì hết, nên team đặt lịch restart mỗi đêm. Rồi traffic tăng gấp đôi và nó chết trước giờ trưa, khi request còn đang xử lý. Nguyên nhân là một static map chỉ phình lên.",
    intuition: {
      analogy: "Leak giống quầy gửi áo không bao giờ trả áo: khách nào cũng gửi thêm, nhân viên vẫn giữ phiếu nên không được vứt cái nào. Thread dump là bức ảnh chụp mọi công nhân tại một thời điểm: ai đang làm, ai đang xếp hàng và chờ cái gì.",
      breaks: "Java không có con trỏ bị quên cần free bằng tay: object bị leak vẫn reachable, chỉ là không còn hữu ích, nên GC đang chạy đúng. Và một bức ảnh không cho thấy chuyển động; hãy chụp vài thread dump cách nhau vài giây để phân biệt bị kẹt với đang bận."
    },
    setup: {
      desc: "Không cần hạ tầng. Starter đã có <code>/hold</code>; <code>/leak</code> là stub bạn tự cài đặt trong <code>LabController</code>. Không dùng lab kit? Làm theo các lệnh thủ công bên dưới.",
      steps: [
        { text: "Khởi động app với heap nhỏ và tự động ghi heap dump:" },
        { text: "<code>jps -l</code> hiển thị <code>com.banking.app.BankingAppApplication</code>. Nếu app không khởi động được vì code Tuần 3 cần JPA, chạy <code>./labs/lab.sh up db</code>, rồi <code>./labs/lab.sh app db</code>." }
      ]
    },
    qa: [
      { q: "Có garbage collector mà sao Java vẫn leak bộ nhớ được?", a: "GC chỉ giải phóng object unreachable. Leak là object vẫn reachable dù chương trình không bao giờ dùng lại, qua static collection, ThreadLocal hay một registry. Cách sửa là giới hạn kích thước hoặc gỡ tham chiếu." },
      { q: "Dấu hiệu nào phân biệt leak với heap tăng bình thường?", a: "Mức heap sau các lần thu Old Gen hoặc full GC cứ tăng dần dưới tải ổn định. Răng cưa quay về một đáy ổn định là khỏe mạnh. Một lần chụp mức heap không chứng minh được gì." },
      { q: "Heap dump hay thread dump?", a: "Heap dump trả lời cái gì đang chiếm bộ nhớ và ai giữ nó sống; nó lớn, có thể chứa dữ liệu nhạy cảm và làm JVM pause. Thread dump trả lời các thread đang làm gì và rất rẻ, nhưng không nói gì về việc giữ object." },
      { q: "Vì sao ThreadLocal rủi ro trong server?", a: "Thread trong pool sống lâu bằng ứng dụng, nên giá trị không được xóa sẽ ở lại với thread và rò sang request sau. Hãy gọi remove() trong khối finally hoặc trong filter." },
      { q: "Cạn connection pool trông thế nào trong thread dump?", a: "Nhiều request thread bị park bên trong đường borrow/getConnection của pool. Tăng pool size có thể chỉ chuyển hàng đợi sang database; trước tiên hãy tìm xem cái gì giữ connection quá lâu." },
      { q: "Tăng heap có sửa được leak không?", a: "Không, nó chỉ hoãn lúc crash và có thể làm GC lẫn heap dump chậm hơn. Nó có thể mua thêm thời gian khi sự cố để bạn chụp dump và sửa tham chiếu." }
    ],
    objectives: [
      "Tạo một memory leak cố ý và xác nhận heap tăng bằng jstat",
      "Lấy heap dump bằng jmap và tìm object bị leak trong Eclipse MAT",
      "Lấy thread dump bằng jstack và nhận diện các thread state",
      "Nhận ra HikariCP cạn pool trông thế nào trong thread dump",
      "Kể được bốn kiểu memory leak phổ biến trong ứng dụng Spring Boot"
    ],
    labs: [
      {
        title: "Tạo leak, quan sát, rồi tìm ra nó",
        goal: "Viết một endpoint cố ý leak bộ nhớ. Load test nó. Nhìn heap leo lên. Lấy heap dump. Tìm object bị leak trong Eclipse MAT.",
        setup: {
          desc: "Dùng lab kit thì flag đã đặt ở phần setup của tuần và stub endpoint là <code>/leak</code>. Các flag thủ công bên dưới là phương án dự phòng.",
          steps: [
            { text: "Chỉ cho cách thủ công: đặt các JVM flag này (IntelliJ → Run → Edit Configurations → VM Options):" }
          ]
        },
        explore: [
          { text: "Tự thiết kế endpoint bị leak trước khi xem hint. Nghĩ: cấu trúc dữ liệu Java nào, nếu giữ trong static field và thêm vào mỗi request, sẽ phình mãi? Viết vào stub <code>/leak</code>, khởi động lại, rồi tiếp tục." },
          {
            text: "Ở Terminal 1, khởi động load test.",
            note: "Cài ab: sudo apt install apache2-utils (Linux) hoặc brew install httpd (macOS)."
          },
          {
            text: "Ở Terminal 2, tìm PID của app và theo dõi mức dùng Old Gen theo thời gian thực.",
            predict: {
              ask: "Dưới tải có leak, cột O sau mỗi lần full GC sẽ ra sao?",
              answer: "Mỗi lần nó giảm ít đi: đáy tăng dần vì static collection giữ mọi thứ reachable. Cuối cùng full GC chạy liên tục, gần như không giải phóng được gì, và app ném OutOfMemoryError."
            },
            note: "Nhìn cột O leo tới 100%. Chạm 100% thì app OOM và ghi heap dump vào /tmp/"
          },
          {
            text: "Chụp heap dump thủ công trước khi OOM xảy ra, rồi mở bằng Eclipse MAT.",
            note: "Trong Leak Suspects report: tìm object giữ nhiều heap nhất. Bấm vào 'Shortest paths to accumulation point' để xem chuỗi tham chiếu. Bạn sẽ thấy static field của mình giữ collection đang phình."
          },
          { text: "Sửa leak. Sau đó liệt kê thêm hai kiểu memory leak phổ biến khác từ tài liệu bạn đọc — một liên quan ThreadLocal, một liên quan event listener." }
        ],
        hints: [
          { label: "Một leak cố ý đơn giản", body: "private static final Map<String, byte[]> cache = new HashMap<>(); — mỗi request thêm: cache.put(UUID.randomUUID().toString(), new byte[50_000]); — 50KB mỗi request, không bao giờ xóa. O% trong jstat tăng tỉ lệ với tốc độ request. Trong dominator tree của MAT: YourController → static HashMap → toàn bộ byte array." },
          { label: "Bốn kiểu leak phổ biến trong Spring Boot", body: "1) Static collection phình không giới hạn (lab này). 2) Giá trị ThreadLocal thêm trong filter nhưng không bao giờ remove — tích lại vĩnh viễn trong thread pool của Tomcat. 3) Listener hoặc callback đăng ký vào một registry sống lâu mà không bao giờ gỡ, nên registry giữ chúng reachable. 4) Classloader leak khi hot redeploy — Metaspace (không phải heap) phình mỗi lần redeploy, phải restart hẳn." }
        ]
      },
      {
        title: "Phân tích thread dump",
        goal: "Thread dump cho thấy trạng thái của mọi thread tại một thời điểm. Học cách đọc để chẩn đoán thread bị kẹt, cạn pool và kiểu chờ HikariCP.",
        setup: {
          desc: "Một endpoint chậm giữ thread 30 giây. Starter đã có <code>/hold</code>: bỏ qua đoạn code dưới trừ khi bạn dùng app riêng.",
          steps: [{}]
        },
        explore: [
          { text: "Gọi /hold với 10 request đồng thời, rồi chụp thread dump trong khi chúng đang chạy." },
          {
            text: "Mở thread dump và tìm các thread đang ngủ. Chúng ở state nào? Stack trace cho thấy gì?",
            predict: {
              ask: "Mười request đang sleep trong /hold. Chúng hiện state nào, và có tốn CPU không?",
              answer: "TIMED_WAITING (sleeping), với Thread.sleep gần đỉnh stack. Chúng không tốn CPU nhưng mỗi cái vẫn chiếm một request thread, đó chính là cách một lời gọi chậm làm cạn pool của server."
            },
            note: "Thread TIMED_WAITING đang chờ có thời hạn (ví dụ Thread.sleep), stack trace có Thread.sleep ở trên. WAITING là chờ vô thời hạn. BLOCKED là đang cố lấy monitor lock."
          },
          {
            text: "Dán thread dump vào fastthread.io và đọc biểu đồ tròn 'Thread State'.",
            note: "Biểu đồ bị BLOCKED chiếm nhiều nghĩa là tranh chấp lock nặng. Nhiều thread bị park trong getConnection của HikariCP (thường là TIMED_WAITING) là dấu hiệu cạn pool."
          },
          { text: "Giờ mô phỏng cạn HikariCP: đặt pool size = 3, viết endpoint giữ connection 5 giây, gọi 10 request (profile db của starter đã dùng pool 3 với connection timeout 3 giây, nên hãy chụp dump nhanh). Chụp thread dump khác và tìm các thread đang chờ connection — stack trace của chúng cho thấy gì?" }
        ],
        hints: [
          { label: "Dấu hiệu cạn HikariCP trong thread dump", body: "Thread chờ DB connection từ HikariCP hiện là TIMED_WAITING với mẫu stack gần đỉnh: java.util.concurrent.locks.LockSupport.parkNanos → com.zaxxer.hikari.util.ConcurrentBag.borrow → com.zaxxer.hikari.pool.HikariPool.getConnection → com.zaxxer.hikari.HikariDataSource.getConnection. Nếu thấy nhiều thread có mẫu này, pool đã cạn. Kiểm tra maximum-pool-size và connection-timeout trong cấu hình HikariCP." }
        ]
      }
    ],
    refs: [
      { desc: "Công cụ phân tích heap dump chuẩn ngành. Báo cáo 'Leak Suspects' tự tìm ra vấn đề." },
      { desc: "Công cụ phân tích thread dump trực quan. Tự nhận diện deadlock và thread bị block." },
      { desc: "Mọi kiểu phổ biến: static collection, ThreadLocal, event listener, classloader leak." }
    ],
    checklist: [
      "Tạo leak cố ý và xác nhận heap tăng qua cột O% của jstat",
      "Lấy heap dump và mở trong Eclipse MAT",
      "Tìm ra object bị leak qua Leak Suspects report và dominator tree",
      "Lấy thread dump dưới tải và nhận diện thread đang ngủ theo state",
      "Mô phỏng cạn HikariCP và tìm ra kiểu chờ trong thread dump"
    ]
  }

  }
}
