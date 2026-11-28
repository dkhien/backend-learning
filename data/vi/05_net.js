// Vietnamese overlay for data/05_net.js — arrays align by index with the English file.
export default {
  id: "net",
  title: "Nền tảng Networking",
  desc: "TCP/IP, TLS và HTTP — chuyện gì xảy ra giữa request của client và controller Spring Boot của bạn. Hiểu điều này giúp bạn chẩn đoán latency và lỗi kết nối ở tầng mạng.",
  weeks: {

  "net-w14": {
    num: "Tuần 14",
    title: "Các tầng OSI & Debug TCP/IP",
    subtitle: "Ghép từng sự cố mạng với đúng tầng",
    tagLabels: ["Networking", "~11 giờ"],
    ddia: {
      chapter: "Chương 8 — The Trouble with Distributed Systems",
      note: "Đọc mục 'Unreliable Networks' trước: nó giải thích vì sao có handshake, retransmit và timeout."
    },
    story: "Lời gọi tới đối tác treo 30 giây rồi fail. Hai kỹ sư đổ cho code và DNS; hai tiếng trôi qua. Một lệnh kiểm tra TCP cho thấy SYN không được trả lời: firewall rule.",
    intuition: {
      analogy: "Như bưu kiện thất lạc: có đường (ping), cửa mở (TCP port), qua kiểm tra giấy tờ (TLS), người trong nhà trả lời đúng (HTTP)?",
      breaks: "Các tầng là công cụ tư duy. Ping bị chặn nói ít: nhiều mạng drop ICMP nhưng cho TCP đi."
    },
    qa: [
      { q: "Connection refused khác connect timeout thế nào?", a: "Refused nghĩa là có reset trả về: host tới được, không gì listen. Timeout là im lặng, thường do firewall drop. Timeout ngắn fail nhanh nhưng có thể fail nhầm trên đường chậm." },
      { q: "TCP handshake tốn gì?", a: "Một round trip trước khi có dữ liệu, thêm cho TLS. Pool và keep-alive tránh được, nhưng connection rảnh dễ chết ngầm và cần giới hạn lifetime." },
      { q: "Nhiều TIME_WAIT và nhiều CLOSE_WAIT khác gì?", a: "TIME_WAIT bình thường ở phía đóng trước, dù tốc độ connection rất cao có thể cạn port. CLOSE_WAIT là phía kia đã đóng mà app chưa đóng: thường là leak." },
      { q: "TLS 1.3 cải thiện gì so với 1.2?", a: "Full handshake cần một round trip thay vì hai, và các lựa chọn yếu bị bỏ. 0-RTT nhanh hơn nhưng có thể bị replay, nên chỉ dùng cho request an toàn." },
      { q: "Ping fail. Service có chết không?", a: "Chưa chắc; ICMP thường bị lọc. Hãy test đúng port bằng nc hoặc curl." },
      { q: "Vì sao đặt cả connect và read timeout?", a: "Connect giới hạn việc thiết lập; read giới hạn việc chờ dữ liệu. Thiếu chúng, peer kẹt giữ thread mãi. Quá chặt thì request chậm nhưng khỏe cũng fail; hãy dựa vào latency đo được." }
    ],
    objectives: [
      "Ánh xạ các tầng OSI sang công cụ thật",
      "Kiểm tra khả năng tới được bằng ping và traceroute",
      "Test TCP port bằng nc và xem bằng ss",
      "Đo chi phí DNS, TCP, TLS bằng curl -w"
    ],
    diagram: {
      caption: "Mô hình OSI — từng tầng, công cụ và ý nghĩa với ngân hàng",
      intro: "Bắt đầu đúng tầng: tới được không? (ping). Port mở không? (nc). TLS hợp lệ không? (openssl). App có trả lời không? (curl). Bảng dưới ánh xạ từng tầng sang công cụ và tình huống ngân hàng."
    },
    labs: [
      {
        title: "Layer 3 — ping và traceroute",
        goal: "Kiểm tra khả năng tới được bằng ping, rồi tìm hop lỗi bằng traceroute.",
        setup: {
          desc: "Đảm bảo Postgres lab đang chạy. Không có lab kit? Dùng lệnh thủ công.",
          steps: [
            {},
            { text: "Dự phòng, cho container bạn tự tạo:" }
          ]
        },
        explore: [
          {
            text: "Ping localhost và một host bên ngoài. Đọc round-trip time, packet loss và TTL.",
            note: "TTL bắt đầu 64 (Linux) hoặc 128 (Windows), giảm 1 mỗi hop. Mất packet nghĩa là đường suy giảm."
          },
          {
            text: "Chạy traceroute. Tìm hop nơi latency bỗng nhảy vọt.",
            note: "* * * chỉ là router lờ probe. Tìm bước nhảy lớn, như 2 ms → 180 ms."
          },
          { text: "Trace tới Postgres container, rồi tới host bên ngoài. Mỗi đường bao nhiêu hop?" }
        ],
        hints: [
          { label: "Traceroute hoạt động thế nào", body: "Traceroute gửi TTL=1, TTL=2, TTL=3... Mỗi router drop packet khi TTL về 0 và trả ICMP Time Exceeded, lộ một hop. -T (Linux) dùng TCP SYN probe xuyên nhiều firewall; -I (macOS) dùng ICMP." }
        ]
      },
      {
        title: "Layer 4 — nc (netcat) để test TCP thô",
        goal: "Test TCP port thô để tách lỗi mạng khỏi lỗi ứng dụng.",
        explore: [
          {
            text: "Chạy từng lệnh. Kết quả nào: mở, bị từ chối ngay, hay im lặng đến timeout?",
            predict: {
              ask: "Không gì listen trên một port cục bộ. nc fail ngay hay treo?",
              answer: "Fail ngay: kernel trả lời SYN bằng RST, hiện là refused. Treo nghĩa là firewall đang drop packet."
            },
            note: "-z quét không gửi dữ liệu, -w 3 chờ 3 giây. Refused và timeout khác nguyên nhân, khác cách sửa."
          },
          {
            text: "Chạy nc làm echo server ở một terminal, nối từ terminal khác, gõ một dòng.",
            note: "Chữ hiện ra chứng minh TCP chạy đầu-cuối. nc có thể đóng thế service thật."
          },
          {
            text: "Tìm các connection Postgres. Connection của pool HikariCP hiện là ESTABLISHED.",
            note: "TIME_WAIT bình thường sau khi đóng. CLOSE_WAIT là app chưa đóng: có thể leak."
          }
        ],
        hints: [
          { label: "Refused và timeout", body: "Refused là RST ngay: host tới được, không gì listen; bật service hoặc sửa port. Timeout là SYN bị drop: firewall; kiểm tra rule, security group, routing VPN." }
        ]
      },
      {
        title: "Layer 6–7 — đo thời gian bằng curl và xem TLS",
        goal: "Đo từng giai đoạn kết nối bằng curl và xem TLS.",
        explore: [
          {
            text: "Chạy output thời gian của curl hai lần. Lần hai DNS gần bằng 0.",
            predict: {
              ask: "Với server HTTPS ở xa, cái nào tốn hơn: TCP connect hay TLS handshake?",
              answer: "Cả hai tốn round trip. TLS thường lớn hơn: 1.3 thêm một round trip cộng mật mã, 1.2 thêm hai."
            },
            note: "TCP = time_connect trừ time_namelookup. TLS = time_appconnect trừ time_connect."
          },
          {
            text: "So sánh TLS 1.2 và 1.3. Tìm dòng Protocol trong mỗi output.",
            note: "Với RTT 50 ms, TLS 1.3 tiết kiệm 50 ms mỗi connection mới. Pooling bỏ hẳn handshake."
          },
          { text: "Kiểm tra Postgres cục bộ có bật TLS không. Không có thì kẻ nghe lén thấy gì?" }
        ],
        hints: [
          { label: "Đọc các trường thời gian của curl -w", body: "Các trường cộng dồn: time_namelookup là DNS; time_connect thêm TCP; time_appconnect thêm TLS; time_starttransfer thêm xử lý server. Trừ trường trước để tách một giai đoạn." }
        ]
      }
    ],
    refs: [
      { desc: "Chương 2 (TCP) và 4 (TLS). Miễn phí online." },
      { desc: "Tham chiếu đầy đủ cho ss và output của nó." },
      { desc: "Sơ đồ handshake; cho thấy việc giảm round trip." },
      { desc: "Vì sao có các cơ chế tin cậy của TCP." }
    ],
    checklist: [
      "Đọc output ping, traceroute, gồm * * *",
      "Phân biệt refused với timeout bằng nc",
      "Dùng nc làm listener để test TCP",
      "Tìm connection Postgres trong ss hoặc netstat",
      "Đo chi phí DNS, TCP, TLS bằng curl -w",
      "So sánh round trip của TLS 1.2 và 1.3"
    ]
  },

  "net-w15": {
    num: "Tuần 15",
    title: "HTTP, DNS & Debug tầng ứng dụng",
    subtitle: "Debug HTTP bằng curl và DNS bằng dig",
    tagLabels: ["Networking", "~10 giờ"],
    story: "Sau failover, gateway có IP mới. Service Java của bạn vẫn gọi IP cũ: JVM đã cache DNS. Thử head-of-line blocking của HTTP bên dưới.",
    intuition: {
      analogy: "DNS là bản chép danh bạ cũ dần. HTTP/1.1 một làn thanh toán; HTTP/2 chung một làn; HTTP/3 mỗi giỏ một làn riêng.",
      breaks: "Cache chồng chất: JVM, OS, resolver, mỗi lớp luật riêng. Stream HTTP/3 vẫn dùng chung congestion control."
    },
    qa: [
      { q: "HTTP/2 gỡ được head-of-line blocking nào?", a: "Nó gỡ hàng đợi tầng HTTP: các stream chung một connection. TCP vẫn giao theo thứ tự, nên mất một packet làm mọi stream đứng. HTTP/3 trên QUIC giới hạn chỗ đứng trong một stream." },
      { q: "HTTP/2 có luôn nhanh hơn HTTP/1.1?", a: "Không. Nó lợi khi có nhiều request nhỏ đồng thời và latency cao. Trên đường mất gói, một TCP connection có thể tệ hơn, và L4 balancer ghim mọi request vào một backend." },
      { q: "Đặt TTL cache DNS của JVM thế nào?", a: "Đặt security property networkaddress.cache.ttl trong java.security, hoặc Security.setProperty trước lần tra đầu tiên. TTL ngắn theo kịp thay đổi sớm hơn nhưng gửi nhiều query DNS hơn." },
      { q: "Vì sao vẫn gọi IP cũ dù DNS TTL ngắn?", a: "Connection keep-alive trong pool vẫn mở và không resolve lại. Giới hạn lifetime connection ở client, đổi lại thêm vài handshake." },
      { q: "Kubernetes có làm DNS cache hết quan trọng?", a: "Tên Service resolve tới ClusterIP ổn định, che việc pod đổi. Headless Service, endpoint ngoài và managed failover lộ IP thật, nên cache lại quan trọng." },
      { q: "401 khác 403, 502 khác 504 thế nào?", a: "401: chưa xác thực; 403: không được phép. 502: response upstream hỏng; 504: upstream hết giờ. Sau 504 việc có thể đã xong, nên retry cần idempotency." }
    ],
    objectives: [
      "Debug HTTP request bằng curl -v",
      "So thời gian HTTP/1.1 và HTTP/2",
      "Lần theo phân giải DNS bằng dig hoặc nslookup",
      "Sửa DNS cache JVM gây định tuyến cũ"
    ],
    labs: [
      {
        title: "curl để debug HTTP",
        goal: "Dùng curl -v để thấy chính xác cái gì đã gửi và nhận.",
        explore: [
          {
            text: "Chạy request verbose. Tìm TCP connect, request header và response header.",
            predict: {
              ask: "Trong curl -v, cái nào xuất hiện trước: request header hay TLS handshake?",
              answer: "TLS handshake. DNS, TCP và TLS xong rồi mới gửi header HTTP đầu tiên."
            },
            note: "* là sự kiện của curl, > là request của bạn, < là response của server."
          },
          { text: "Gửi POST với body JSON, như service của bạn gọi payment API." },
          {
            text: "Đo năm request tuần tự trên HTTP/1.1 và HTTP/2, rồi xác nhận phiên bản được thương lượng.",
            note: "Mỗi curl kết nối lại; hai URL trong một curl cho thấy tái dùng. HTTP/3 không để mất packet chặn stream khác."
          }
        ],
        hints: [
          { label: "Các flag curl thường dùng", body: "-X method, -H header, -d body (@file.json từ file), -u basic auth, -k bỏ kiểm tra TLS (chỉ dev), -L theo redirect, -v verbose, -s im lặng, -o bỏ body, --http1.1/--http2 ép protocol, -w định dạng giờ." }
        ]
      },
      {
        title: "Phân giải DNS và bẫy cache của JVM",
        goal: "Lần theo DNS từ root tới câu trả lời, rồi sửa bẫy cache JVM.",
        explore: [
          {
            text: "Lần theo phân cấp DNS: root, TLD, authoritative nameserver, câu trả lời.",
            note: "Số trước 'IN A' là TTL tính bằng giây. TTL thấp lan thay đổi nhanh nhưng tốn query hơn."
          },
          {
            text: "Log TTL cache DNS của JVM lúc startup (@PostConstruct hoặc main()).",
            predict: {
              ask: "Trên OpenJDK mặc định, Security.getProperty trả về gì?",
              answer: "Thường null: bị comment, nên mặc định JVM áp dụng (30 giây ở OpenJDK). Image có thể đổi; kiểm tra."
            },
            note: "-1 cache vĩnh viễn; null là mặc định JVM. Cache lâu hại khi client thấy IP thật, không phải ClusterIP."
          },
          {
            text: "Đặt cả hai TTL ngay đầu main(), trước mọi lần tra, rồi in lại.",
            note: "Đây là security property, nên -Dnetworkaddress.cache.ttl không có tác dụng. Cách khác: java.security, hoặc -Dsun.net.inetaddr.ttl làm fallback."
          }
        ],
        hints: [
          { label: "Mặc định DNS cache của JVM", body: "JDK đọc networkaddress.cache.ttl từ $JAVA_HOME/conf/security/java.security. Chưa đặt nghĩa là 30 giây với OpenJDK, hoặc vĩnh viễn nếu có security manager. Service mesh như Istio khiến DNS cache hết quan trọng." }
        ]
      }
    ],
    refs: [
      { desc: "Stream multiplexing, flow control, nén header." },
      { desc: "Dẫn giải trực quan về resolver và TTL." },
      { desc: "DNS cache của JVM và cấu hình Kubernetes." }
    ],
    checklist: [
      "Xem request và response header bằng curl -v",
      "Gửi POST JSON và kiểm tra response",
      "Giải thích thời gian HTTP/1.1 và HTTP/2",
      "Lần theo DNS bằng dig +trace hoặc Resolve-DnsName",
      "Tìm TTL DNS của JVM và rủi ro route cũ",
      "Đặt networkaddress.cache.ttl là 30"
    ]
  }

  }
}
