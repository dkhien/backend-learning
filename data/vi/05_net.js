// Vietnamese overlay for data/05_net.js — arrays align by index with the English file.
export default {
  id: "net",
  title: "Nền tảng Networking",
  desc: "TCP/IP, TLS và HTTP — chuyện gì xảy ra giữa request của client và controller Spring Boot của bạn. Hiểu điều này giúp bạn chẩn đoán latency và lỗi kết nối ở tầng mạng.",
  weeks: {

  "net-w14": {
    num: "Tuần 14",
    title: "Các tầng OSI & Debug TCP/IP",
    subtitle: "Ánh xạ cả 7 tầng sang công cụ thật — chẩn đoán sự cố mạng đúng tầng",
    tagLabels: ["Networking", "~11 giờ"],
    ddia: {
      chapter: "Chương 8 — The Trouble with Distributed Systems",
      note: "Đọc mục 'Unreliable Networks' trước khi chạm vào công cụ nào tuần này. Nó giải thích vì sao có TCP handshake, retransmission và timeout — biến các công cụ này từ lệnh phải học thuộc thành phản ứng trước tính không tin cậy cố hữu của mạng."
    },
    story: "Một lời gọi tới đối tác thanh toán treo 30 giây rồi fail. Một kỹ sư đổ cho code, người khác đổ cho đối tác, người thứ ba đổ cho DNS, và sự cố kéo dài hai tiếng. Bốn lệnh, mỗi tầng một lệnh, đủ để chỉ ra trong vài phút rằng TCP SYN không bao giờ được trả lời: một firewall rule.",
    intuition: {
      analogy: "Debug mạng giống tìm hiểu vì sao bưu kiện không tới: kiểm tra có đường đi không (ping, traceroute), tòa nhà có cửa mở không (TCP port), bước kiểm tra giấy tờ có qua không (TLS), rồi mới tới việc người bên trong trả lời đúng không (HTTP).",
      breaks: "Các tầng là công cụ tư duy, không phải thực tế chặt chẽ: TLS không khớp gọn vào một tầng OSI nào, và ping bị chặn không nói lên nhiều vì nhiều mạng drop ICMP trong khi TCP vẫn chạy tốt."
    },
    qa: [
      { q: "Connection refused khác connect timeout thế nào?", a: "Refused nghĩa là có thứ trả lời bằng reset: host tới được nhưng không gì listen, hoặc một thiết bị chủ động từ chối. Timeout nghĩa là không có hồi âm nào, thường do firewall drop hoặc lỗi routing. Timeout ngắn thì fail nhanh nhưng có thể fail nhầm trên đường mạng chậm." },
      { q: "TCP three-way handshake tốn gì?", a: "Một round trip trước khi dữ liệu đi được, cộng thêm cho TLS. Tái sử dụng connection (pool, keep-alive) tránh được chi phí này, đổi lại phải giữ connection rảnh có thể bị chết ngầm và cần giới hạn lifetime." },
      { q: "Nhiều TIME_WAIT và nhiều CLOSE_WAIT khác gì?", a: "TIME_WAIT là bình thường ở phía đóng trước, dù tốc độ tạo connection mới rất cao có thể làm cạn port. CLOSE_WAIT nghĩa là phía kia đã đóng mà ứng dụng của bạn chưa đóng, thường là leak trong code của bạn." },
      { q: "TLS 1.3 cải thiện gì so với 1.2?", a: "Full handshake cần một round trip thay vì hai, và các lựa chọn yếu cũ bị loại bỏ. 0-RTT resumption còn nhanh hơn nhưng early data có thể bị replay, nên chỉ dùng cho request an toàn." },
      { q: "Ping fail. Service có chết không?", a: "Không chắc: ICMP thường bị lọc. Hãy test đúng port thật bằng nc hoặc curl. Ping rẻ nhưng chỉ trả lời một câu hỏi hẹp." },
      { q: "Vì sao phải đặt cả connect timeout lẫn read timeout?", a: "Connect timeout giới hạn việc thiết lập connection; read timeout giới hạn việc chờ dữ liệu. Thiếu chúng, một peer bị kẹt giữ thread vô thời hạn. Đặt quá chặt thì request chậm nhưng khỏe cũng fail, nên hãy dựa vào latency đo được." }
    ],
    objectives: [
      "Ánh xạ cả 7 tầng OSI sang protocol, công cụ và tình huống ngân hàng thực",
      "Dùng ping và traceroute/tracert để kiểm tra khả năng tới được ở Layer 3 (Network)",
      "Dùng nc (netcat) để test kết nối port thô ở Layer 4 (TCP)",
      "Dùng ss/netstat để xem các connection đang hoạt động và TCP state của chúng",
      "Dùng curl -w để đo riêng chi phí DNS, TCP và TLS",
      "Dùng openssl s_client để xem certificate và handshake TLS",
      "Phân biệt connection refused và timeout — và biết mỗi cái gợi ý gì khi chẩn đoán"
    ],
    diagram: {
      caption: "Mô hình OSI — từng tầng, công cụ và ý nghĩa với ngân hàng",
      intro: "Debug mạng nhanh hơn nhiều khi bạn biết nên điều tra tầng nào trước. Máy có tới được không? (Layer 3 — ping). Port có mở không? (Layer 4 — nc/netstat). TLS có hợp lệ không? (Layer 6 — openssl). Ứng dụng có trả lời không? (Layer 7 — curl). Mô hình OSI cho bạn một đường đi có hệ thống từ cáp vật lý tới logic ứng dụng. Bảng dưới ánh xạ mỗi tầng sang công cụ bạn dùng tuần này và tình huống ngân hàng mà tầng đó trở nên quan trọng."
    },
    labs: [
      {
        title: "Layer 3 — ping và traceroute",
        goal: "Ping kiểm tra khả năng tới được cơ bản ở mức IP. Traceroute cho thấy từng router hop trên đường đi. Cùng nhau chúng trả lời: host có tới được không, và kết nối đứt ở đâu?",
        setup: {
          desc: "Đảm bảo Postgres của lab đang chạy. Không dùng lab kit? Dùng lệnh thủ công bên dưới.",
          steps: [
            {},
            { text: "Dự phòng, cho container bạn tự tạo:" }
          ]
        },
        explore: [
          {
            text: "Chạy ping tới localhost và một host bên ngoài. Tập trung vào ba thứ trong output: round-trip time (ms), tỉ lệ packet loss và giá trị TTL.",
            note: "TTL bắt đầu từ 64 (Linux) hoặc 128 (Windows) và giảm 1 qua mỗi router hop. Packet loss % — giá trị khác 0 nghĩa là đường truyền bị suy giảm. Độ ổn định của round-trip quan trọng: stddev cao là đường bất ổn chứ không chỉ chậm."
          },
          {
            text: "Chạy traceroute để thấy từng router hop trên đường tới đích. Tìm hop nơi latency bỗng nhảy vọt — đó là đoạn mạng gây trễ.",
            note: "* * * trên một dòng nghĩa là router đó lờ probe — không hẳn là hop hỏng. Đường đi vẫn tiếp tục. Tìm bước nhảy thời gian lớn giữa các hop liên tiếp, ví dụ hop 5: 2 ms → hop 6: 180 ms. Phần chênh đó là nơi latency phát sinh. -T trên Linux dùng TCP SYN probe xuyên được nhiều firewall hơn. -I trên macOS dùng ICMP như tracert của Windows."
          },
          { text: "Khám phá: trace đường tới Postgres container trong Docker. Bao nhiêu hop? Giờ trace tới một hostname bên ngoài. Trên production, hãy traceroute tới payment gateway bên ngoài khi thấy connection timeout — hop nơi packet dừng lại là thứ bạn báo cho team hạ tầng." }
        ],
        hints: [
          { label: "Traceroute hoạt động thế nào — lợi dụng TTL", body: "Traceroute gửi packet với TTL=1 trước. Router đầu tiên giảm TTL về 0, drop packet và gửi lại ICMP 'Time Exceeded' — lộ ra hop 1. Rồi TTL=2 (hop 2 trả lời), TTL=3 (hop 3 trả lời), cứ thế. Đây là cố ý làm cạn TTL, không phải phép thuật. Nó chạy được mà không cần host đích hợp tác." }
        ]
      },
      {
        title: "Layer 4 — nc (netcat) để test TCP thô",
        goal: "Netcat mở kết nối TCP thô tới bất kỳ port nào mà không cần ứng dụng. Nó tách kết nối mạng khỏi hành vi ứng dụng — then chốt để trả lời 'lỗi mạng hay lỗi ứng dụng?'",
        explore: [
          {
            text: "Test xem một TCP port có mở không. Có ba kết quả: thành công ngay (port mở), bị từ chối ngay (không gì listen), hoặc im lặng đến timeout (firewall drop packet). Chạy từng lệnh và xem bạn nhận kết quả nào.",
            predict: {
              ask: "Không gì listen trên một port của chính máy bạn. nc sẽ fail ngay hay treo đến timeout?",
              answer: "Fail ngay: kernel trả lời SYN bằng RST, hiện là connection refused. Nếu bị treo nghĩa là packet đang bị drop, ví dụ bởi firewall."
            },
            note: "Flag: -z quét mà không gửi dữ liệu, -v in chi tiết, -w 3 chờ tối đa 3 giây. Connection refused = có thứ chủ động từ chối (port đóng, không gì listen). Không hồi âm đến timeout = firewall lặng lẽ drop packet. Hai thứ có nguyên nhân và cách sửa hoàn toàn khác nhau."
          },
          {
            text: "Dùng nc làm echo server đơn giản để xác minh kết nối TCP đầu-cuối giữa hai terminal, không cần chạy service thật nào.",
            note: "Khi hai terminal đã nối, gõ ở Terminal 2 — chữ hiện ra ở Terminal 1. Điều này chứng minh TCP chạy đầu-cuối. Mẹo hữu ích: dùng nc đóng thế service thật để xác nhận đường mạng không phải là vấn đề."
          },
          {
            text: "Xem các connection đang hoạt động trên máy. Khi HikariCP nối tới Postgres, mỗi connection trong pool hiện ở đây là ESTABLISHED. Tìm các connection của bạn.",
            note: "Các TCP state cần hiểu: ESTABLISHED = connection đang sống. TIME_WAIT = vừa đóng, giữ ~60 s chờ packet đến trễ (bình thường). CLOSE_WAIT = phía kia đã đóng nhưng app của bạn chưa đóng (có thể leak tài nguyên). Nếu thấy nhiều connection TIME_WAIT tới Postgres kèm lỗi timeout của HikariCP, đó là dấu hiệu cấu hình pool sai."
          }
        ],
        hints: [
          { label: "Connection refused và timeout — nguyên nhân khác, cách sửa khác", body: "Connection refused đến dưới dạng packet RST ngay lập tức. Host tới được nhưng không gì listen trên port đó. Sửa: bật service, hoặc kiểm tra đúng số port. Timeout nghĩa là SYN của bạn bị drop không hồi âm — firewall lặng lẽ vứt đi. Sửa: thêm firewall rule, kiểm tra security group, xác minh routing VPN. Trong môi trường ngân hàng, connect timeout 30 giây khi gọi service gần như luôn là firewall rule chứ không phải server chết." }
        ]
      },
      {
        title: "Layer 6–7 — đo thời gian bằng curl và xem TLS",
        goal: "curl -w đo riêng từng giai đoạn kết nối: tra DNS, TCP connect, TLS handshake, time to first byte. Các con số này làm chi phí tạo connection mới trở nên cụ thể và giải thích vì sao có HikariCP và HTTP keep-alive.",
        explore: [
          {
            text: "Đo từng giai đoạn của một kết nối HTTPS bằng định dạng write-out của curl. Các số ánh xạ trực tiếp vào tầng OSI. Chạy hai lần — lần hai thời gian DNS gần bằng 0 nhờ cache cục bộ.",
            predict: {
              ask: "Với server HTTPS ở xa, cái nào lớn hơn: TCP connect, TLS handshake, hay không cái nào? Vì sao?",
              answer: "Cả hai trả bằng round trip nên đều tăng theo khoảng cách. TLS thường ít nhất bằng TCP connect: TLS 1.3 cần thêm một round trip cộng chi phí mật mã, TLS 1.2 cần hai."
            },
            note: "Cách tách từng giai đoạn: chi phí TCP thuần = time_connect trừ time_namelookup. Chi phí TLS thuần = time_appconnect trừ time_connect. Xử lý ở server = time_starttransfer trừ time_appconnect."
          },
          {
            text: "So sánh handshake TLS 1.2 và TLS 1.3. Chạy từng lệnh và tìm dòng Protocol trong output. TLS 1.3 cần 1 round trip. TLS 1.2 cần 2.",
            note: "Với RTT datacenter 50 ms: TLS 1.3 tiết kiệm 50 ms cho mỗi connection mới so với TLS 1.2. Nhân với hàng nghìn lời gọi microservice mỗi giây thì đáng kể — và càng cho thấy vì sao connection pooling (bỏ hẳn handshake khi tái dùng) quý đến vậy."
          },
          { text: "Xem cấu hình TLS của Postgres container cục bộ. Nó có bật TLS không? Nếu không, kẻ tấn công cùng mạng sẽ thấy gì?" }
        ],
        hints: [
          { label: "Đọc các trường thời gian của curl -w", body: "Mọi giá trị đều cộng dồn từ lúc bắt đầu request. time_namelookup = chỉ DNS. time_connect = DNS + TCP. time_appconnect = DNS + TCP + TLS. time_starttransfer = tất cả ở trên + xử lý ở server. time_total = mọi thứ kể cả download. Để tách từng giai đoạn: trừ đi trường trước. Lần chạy thứ hai DNS gần 0 — OS đã cache kết quả." }
        ]
      }
    ],
    refs: [
      { desc: "Chương 2 (TCP) và 4 (TLS). Lời giải thích tốt nhất cho kỹ sư. Miễn phí online." },
      { desc: "Tham chiếu đầy đủ cho lệnh ss và các trường output." },
      { desc: "Phân tích sâu kèm sơ đồ handshake. Giải thích rõ việc giảm round trip." },
      { desc: "Tính không tin cậy của mạng và vì sao có các cơ chế tin cậy của TCP." }
    ],
    checklist: [
      "Dùng ping và traceroute/tracert — diễn giải được TTL, latency từng hop và các hop * * *",
      "Phân biệt connection refused với timeout bằng nc/Test-NetConnection",
      "Dùng nc làm listener để xác nhận kết nối TCP đầu-cuối",
      "Tìm thấy connection Postgres ở trạng thái ESTABLISHED trong output ss/netstat",
      "Đo riêng chi phí DNS, TCP và TLS bằng curl -w",
      "So sánh TLS 1.2 với 1.3 và chỉ ra khác biệt round trip",
      "Đọc HPBN chương 2 và 4"
    ]
  },

  "net-w15": {
    num: "Tuần 15",
    title: "HTTP, DNS & Debug tầng ứng dụng",
    subtitle: "curl cho HTTP, dig/nslookup cho DNS, và sửa DNS cache của JVM trong K8s",
    tagLabels: ["Networking", "~10 giờ"],
    story: "Sau một lần failover định kỳ, payment gateway chuyển sang IP mới. Mọi client khác hồi phục trong một phút; service Java của bạn cứ gọi địa chỉ cũ cho tới khi có người restart. JVM đã cache câu trả lời DNS và chưa từng được bảo phải quên nó.",
    intuition: {
      analogy: "DNS là cuốn danh bạ bạn chép mục ra: nhanh, nhưng bản chép cũ dần cho tới khi hết hạn. HTTP/1.1 là mỗi connection một làn thanh toán; HTTP/2 cho nhiều giỏ hàng dùng chung một làn, xen kẽ từng món; HTTP/3 cho mỗi giỏ một làn riêng qua cùng một cửa.",
      breaks: "Giữa bạn và câu trả lời authoritative có nhiều lớp cache (JVM, OS, resolver), mỗi lớp có luật riêng. Và các stream HTTP/3 vẫn dùng chung congestion control của một connection, nên mất gói nhiều sẽ làm tất cả chậm."
    },
    qa: [
      { q: "HTTP/2 gỡ được head-of-line blocking nào, còn lại gì?", a: "Nó gỡ hàng đợi ở tầng HTTP: nhiều stream chung một connection và response xen kẽ nhau. TCP vẫn giao byte theo thứ tự, nên mất một packet làm mọi stream đứng lại đến khi retransmit. HTTP/3 trên QUIC giới hạn việc đứng đó trong stream bị ảnh hưởng." },
      { q: "HTTP/2 có luôn nhanh hơn HTTP/1.1?", a: "Không. Nó có lợi khi có nhiều request nhỏ đồng thời và latency cao. Trên đường truyền mất gói, một TCP connection có thể tệ hơn nhiều connection, và load balancer L4 ghim mọi request multiplex vào một backend." },
      { q: "Đặt TTL cache DNS của JVM thế nào?", a: "Đặt security property networkaddress.cache.ttl, trong java.security hoặc bằng Security.setProperty trước lần tra cứu đầu tiên. TTL ngắn theo kịp thay đổi sớm hơn nhưng gửi nhiều query DNS hơn và phụ thuộc vào resolver còn sống." },
      { q: "Vì sao client vẫn gọi IP cũ dù DNS TTL ngắn?", a: "Connection trong pool hoặc keep-alive vẫn mở và không bao giờ resolve lại. Hãy giới hạn lifetime của connection ở client, đổi lại tốn thêm vài lần handshake." },
      { q: "Kubernetes có làm DNS cache trở nên không quan trọng?", a: "Tên của Service thường resolve tới ClusterIP ổn định nên việc pod thay đổi được che đi. Headless Service, endpoint bên ngoài và managed failover lộ IP thật, khi đó cache lại quan trọng." },
      { q: "401 khác 403, 502 khác 504 thế nào?", a: "401 là chưa xác thực; 403 là đã xác thực nhưng không được phép. 502 là gateway nhận response hỏng từ upstream; 504 là hết giờ chờ. Sau 504 upstream có thể vẫn đã làm xong việc, nên retry cần idempotency." }
    ],
    objectives: [
      "Dùng curl để gửi, kiểm tra và debug HTTP request ở Layer 7",
      "So sánh thời gian HTTP/1.1 và HTTP/2 và hiểu multiplexing",
      "Lần theo toàn bộ phân cấp phân giải DNS bằng dig/nslookup",
      "Tìm và sửa bug DNS cache của JVM gây định tuyến cũ sau rolling upgrade trên K8s",
      "Hiểu HTTP/3 và QUIC giải quyết điều gì mà HTTP/2 không làm được"
    ],
    labs: [
      {
        title: "curl để debug HTTP",
        goal: "curl là công cụ quan trọng nhất để debug HTTP. Flag -v cho thấy chính xác cái gì đã gửi và nhận — header, status code, phiên bản protocol — mà không đụng tới code ứng dụng.",
        explore: [
          {
            text: "Chạy một request verbose và đọc từng phần output. Tìm dòng kết nối TCP, request header, response status và response header như các giai đoạn riêng.",
            predict: {
              ask: "Trong output của curl -v, cái nào xuất hiện trước: request header hay TLS handshake?",
              answer: "TLS handshake. DNS, TCP và TLS phải xong thì header HTTP đầu tiên mới gửi được, vì vậy connection mới tốn kém."
            },
            note: "Trong output: dòng bắt đầu bằng * là sự kiện nội bộ của curl (TCP connect, TLS). Dòng bắt đầu bằng > là request header của bạn. Dòng bắt đầu bằng < là response header của server. Một dòng trống ngăn header với body."
          },
          { text: "Gửi POST request với body JSON — đúng mẫu mà service Spring Boot của bạn dùng khi gọi payment API bên ngoài." },
          {
            text: "So sánh HTTP/1.1 và HTTP/2 với nhiều request tuần tự. Đo thời gian cả hai rồi xác nhận phiên bản protocol được thương lượng.",
            note: "Mỗi process curl riêng trong vòng lặp tự mở connection của nó, nên lần lặp nào cũng trả lại chi phí handshake. Lệnh cuối truyền hai URL cho một curl và cho thấy connection được tái sử dụng. HTTP/2 còn multiplex được các request đồng thời trên một connection. HTTP/3 (QUIC, trên UDP) đi xa hơn: mất packet ở một stream không còn chặn các stream khác."
          }
        ],
        hints: [
          { label: "Tham chiếu các flag curl thường dùng", body: "-X METHOD — HTTP method. -H 'Key: Value' — thêm header. -d 'body' — chuỗi request body. -d @file.json — body từ file. -u user:pass — basic auth. -k — bỏ kiểm tra TLS (chỉ khi dev). -L — theo redirect. -v — in header chi tiết. -s — im lặng. -o /dev/null — bỏ body. --http1.1 / --http2 — ép protocol. -w 'format' — in thời gian." }
        ]
      },
      {
        title: "Phân giải DNS và bẫy cache của JVM",
        goal: "dig lần theo toàn bộ phân cấp DNS từ root server tới câu trả lời authoritative. Hiểu DNS quan trọng cho việc debug K8s — nhất là bug cache của JVM gây định tuyến cũ sau rolling upgrade.",
        explore: [
          {
            text: "Lần theo toàn bộ phân cấp phân giải DNS. Mỗi phần trong output là một cấp: root → TLD → authoritative nameserver → câu trả lời cuối.",
            note: "Số đứng trước 'IN A' trong output của dig là TTL tính bằng giây — resolver cache bản ghi này bao lâu. TTL thấp = thay đổi lan nhanh nhưng nhiều query hơn. TTL cao = lan chậm (gây rắc rối khi migration và deploy trên K8s)."
          },
          {
            text: "Tìm TTL cache DNS của JVM. Nó quyết định service Spring Boot cache IP bao lâu trước khi resolve lại. Thêm đoạn này vào @PostConstruct hoặc main() để log giá trị hiện tại lúc startup.",
            predict: {
              ask: "Trên bản OpenJDK mặc định, Security.getProperty sẽ trả về gì?",
              answer: "Thường là null: property này bị comment trong java.security. Khi đó JVM dùng mặc định của implementation (30 giây với OpenJDK không có security manager), nhưng image và vendor có thể đổi, nên hãy kiểm tra."
            },
            note: "-1 nghĩa là cache vĩnh viễn. null nghĩa là property chưa đặt và JVM dùng mặc định của implementation. Cache lâu nguy hiểm khi client thấy IP thật (headless Service, endpoint bên ngoài, failover): request cứ đi vào địa chỉ đã chết. ClusterIP của Service thường không đổi khi pod đổi."
          },
          {
            text: "Áp dụng cách sửa DNS TTL. Đặt các security property ngay đầu main(), trước mọi lần tra DNS, rồi in lại giá trị.",
            note: "Đây là security property, nên -Dnetworkaddress.cache.ttl=30 không có tác dụng. Cách khác: sửa conf/security/java.security trong image, hoặc truyền -Dsun.net.inetaddr.ttl=30, một fallback riêng của JDK chỉ dùng khi security property chưa đặt. 30 s theo kịp thay đổi nhanh mà không dội DNS; giữ negative TTL ngắn."
          }
        ],
        hints: [
          { label: "Hành vi mặc định của DNS cache trong JVM", body: "JDK đọc networkaddress.cache.ttl từ $JAVA_HOME/conf/security/java.security. Khi chưa đặt, mặc định của implementation được áp dụng: 30 giây với OpenJDK, cache vĩnh viễn nếu có security manager. Vendor và image có thể đổi, nên hãy kiểm tra bản của bạn bằng lời gọi Security.getProperty ở trên. Cách khác: dùng service mesh như Istio xử lý routing bên dưới JVM — DNS cache trở nên không còn quan trọng vì mesh chặn mọi TCP connection." }
        ]
      }
    ],
    refs: [
      { desc: "Stream multiplexing, flow control, nén header. Lời giải thích chuẩn mực nhất." },
      { desc: "Dẫn giải trực quan phân giải DNS, recursive resolver, TTL." },
      { desc: "Hành vi cache DNS của JVM và cấu hình trên K8s." }
    ],
    checklist: [
      "Dùng curl -v xem đầy đủ request và response header",
      "Gửi POST với body JSON và xác nhận server nhận đúng",
      "So sánh thời gian HTTP/1.1 với HTTP/2 — giải thích được khác biệt",
      "Lần theo phân cấp DNS bằng dig +trace hoặc Resolve-DnsName",
      "Tìm ra TTL cache DNS của JVM và hiểu rủi ro định tuyến cũ trên K8s",
      "Đặt networkaddress.cache.ttl là 30 và xác minh giá trị"
    ]
  }

  }
}
