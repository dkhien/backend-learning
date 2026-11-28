export default {
  id: "design",
  title: "System Design",
  desc: "Caching, các kiểu lỗi của nó, và định lý CAP. Vốn từ và mental model để lập luận về quyết định kiến trúc: mức kỳ vọng ở một Senior Software Engineer.",
  weeks: {
    "design-w16": {
      num: "Tuần 16",
      title: "Caching & Định lý CAP",
      subtitle: "Làm đọc nhanh mà không nói dối người dùng, và gọi đúng tên đánh đổi khi các hệ thống bất đồng",
      tagLabels: ["System Design", "~10 giờ"],
      ddia: { chapter: "Chương 5 và 9", note: "Chương 5 (Replication) cho replication lag và read-your-writes. Chương 9 (Consistency and Consensus) cho linearizability và CAP. Kafka, consumer group và offset có module riêng ở tuần 17-18." },
      objectives: [
        "Hiện thực cache-aside với Redis trong Spring Boot, xác minh hit và TTL bằng redis-cli",
        "Làm app suy giảm êm khi Redis sập thay vì làm request thất bại",
        "Tái hiện cache stampede, penetration và avalanche, sửa từng cái bằng single-flight, negative caching và TTL jitter",
        "Chọn giữa cache-aside, write-through và write-back theo nhu cầu consistency và durability",
        "Giải thích CAP và PACELC bằng ví dụ CP và AP trong ngân hàng, và vì sao read replica có thể hiện dữ liệu cũ"
      ],
      story: "Black Friday, 12:00:00. Entry cache của trang sản phẩm được ghi với TTL 10 phút lúc 11:50:00 và hết hạn đúng lúc này. Trong 300 ms tiếp theo, 2.000 request thấy nó không còn, và request nào cũng chạy cùng một query đắt đỏ. Database lên 100% CPU, query chậm tới hàng giây, request timeout rồi được retry nên query càng dồn. Cache không bao giờ được nạp lại vì mỗi lần dựng lại đều chậm hơn tốc độ retry ập tới. Một phút trước chẳng có gì 'sập'; cache hoạt động hoàn hảo cho tới khoảnh khắc nó hết hạn.",
      intuition: {
        analogy: "Cache là tờ giấy note dán trên màn hình ghi câu trả lời cho câu hỏi bạn bị hỏi mười lần hôm nay. Nhìn note là có ngay; đi xuống kho lưu trữ (database) thì chậm. Note nhanh chính vì nó là bản sao, và bản sao có thể lỗi thời.",
        breaks: "Giấy note thật không rơi hết khỏi màn hình trong cùng một phút, và một người đi xuống kho không bảo được 2.000 đồng nghiệp còn lại chờ. Cache có thể mất nhiều entry cùng lúc và để mọi người ùa xuống kho một lượt, đúng là kiểu lỗi tuần này nói tới."
      },
      terms: [
        { def: "Ứng dụng nắm logic: đọc cache; miss thì đọc DB rồi đặt kết quả vào cache. Ghi thì vào DB và invalidate (hoặc update) entry cache. Pattern phổ biến nhất; cache luôn là bản sao bỏ được.", analogy: "xem giấy note, không có thì xuống kho rồi viết note mới" },
        { def: "Mọi lần ghi đi qua cache, cache ghi đồng bộ xuống DB. Đọc ngay sau ghi là mới, nhưng mỗi lần ghi trả cả hai độ trễ và dữ liệu ít đọc cũng chiếm chỗ cache." },
        { def: "Ghi vào cache trước, sau đó mới flush xuống DB theo lô. Ghi rất nhanh, nhưng nếu node cache chết trước khi flush thì các lần ghi đã được xác nhận sẽ mất. Không phù hợp cho tiền." },
        { def: "Time-to-live: một entry được phục vụ tối đa bao lâu trước khi phải nạp lại. Nó giới hạn độ cũ của giá trị, nên hãy chọn theo cái giá nghiệp vụ của dữ liệu cũ, không theo thói quen." },
        { def: "Khi đầy bộ nhớ, cache bỏ entry theo một policy như LRU (ít dùng gần đây nhất) hoặc LFU (ít dùng thường xuyên nhất). Vì vậy miss có thể xảy ra rất lâu trước khi hết TTL." },
        { def: "Cache là đánh đổi có chủ đích: chấp nhận lần đọc có thể hơi cũ để tránh một lời gọi DB chậm. Bạn trả bằng độ cũ và bài toán khó là invalidation." },
        { def: "Một hot key hết hạn và nhiều request đồng thời cùng miss, cùng tính lại một giá trị (còn gọi là thundering herd hay dogpile). Sửa: cho một request dựng lại còn các request khác chờ (single-flight / lock theo key), hoặc refresh trước khi hết hạn." },
        { def: "Request cho những key không tồn tại ở đâu cả (gõ sai, scanner, kẻ tấn công). Không gì được cache nên request nào cũng chạm DB. Sửa: cache luôn câu trả lời 'không tìm thấy' trong thời gian ngắn (negative caching), hoặc loại sớm key không thể có bằng Bloom filter." },
        { def: "Nhiều key khác nhau hết hạn cùng một lúc (cùng TTL ghi cùng đợt, cold start, hoặc cache restart) nên DB đột ngột nhận toàn bộ tải. Sửa: thêm jitter ngẫu nhiên vào TTL, warm-up so le, giữ cache highly available." },
        { def: "Khi network partition tách các node, hệ thống có replication phải chọn: từ chối một số request để giữ nhất quán (CP, 'consistent' ở đây nghĩa là linearizable) hoặc trả lời từ dữ liệu có thể cũ để giữ available (AP). Nó không nói gì về lúc không có partition, và khẩu hiệu 'chọn hai trong ba' gây hiểu lầm: partition không phải thứ tùy chọn, nên lựa chọn thật là C hay A khi nó xảy ra." },
        { def: "Một mở rộng: nếu có Partition thì chọn Availability hay Consistency; Else, lúc bình thường, chọn Latency hay Consistency. Nó nắm được cái giá hằng ngày của replication mà CAP bỏ qua: strong consistency nghĩa là phải chờ replica khác." },
        { def: "Chọn theo cách bạn đọc và ghi, không theo mốt. Relational: query ad-hoc, join, transaction nhiều row (sổ cái, account). Key-value hay document store: tra theo key đã biết ở quy mô lớn, cấu trúc linh hoạt. Wide-column: lượng ghi rất cao theo key và thời gian. Cái giá là mất join và transaction, hoặc gánh nặng vận hành." },
        { def: "Bản sao của primary để phục vụ đọc. Replication thường bất đồng bộ nên replica có thể trễ: user có thể không thấy lần ghi của chính mình (vi phạm read-your-writes). Đưa các lần đọc nhạy cảm tới primary, hoặc chỉ đọc replica đã đuổi kịp." },
        { def: "Chia dữ liệu ra nhiều node theo shard key. Cần biết đánh đổi: key lệch tạo hot spot (một shard quá tải), query trải nhiều shard thì chậm và khó làm transaction, re-shard về sau rất đau. Chọn key khớp với query thường gặp nhất và rải tải đều." }
      ],
      ddiaFoundations: {
        chapter: "Chương 5 (Replication) và Chương 9 (Consistency and Consensus)",
        ideas: [
          "Với replication bất đồng bộ, follower được phép đi sau leader. User có thể ghi, rồi đọc từ follower đang trễ và thấy dữ liệu cũ của mình: đó là vấn đề read-your-writes. Cách chữa thường dùng là đọc các lần ghi gần đây của chính mình từ leader.",
          "Bất ngờ thứ hai của lag là thời gian chạy lùi: hai lần đọc rơi vào hai follower khác nhau và lần sau thấy dữ liệu cũ hơn lần trước (monotonic reads). Ghim một user vào một replica sẽ tránh được.",
          "Linearizability nghĩa là hệ thống cư xử như thể chỉ có một bản dữ liệu và mọi thao tác có hiệu lực tại một thời điểm. Đó là consistency mạnh nhất và đắt nhất; mọi cache đặt trước database, theo thiết kế, là chỗ bạn từ bỏ nó.",
          "CAP, theo chứng minh hình thức, nói đúng điều này: một service linearizable không thể tiếp tục trả lời ở mọi node trong khi có network partition. Đó là một phát biểu hẹp về một loại consistency và một loại sự cố, nên nó là vốn từ hữu ích nhưng tự thân là phương pháp thiết kế kém.",
          "Phần lớn hệ thống thật không 'CP' hay 'AP' toàn bộ. Chúng chọn theo từng thao tác: ghi sổ cái chờ quorum, danh sách sản phẩm được phục vụ từ replica cũ. Latency, không phải partition, mới là lý do hằng ngày để chấp nhận consistency yếu hơn (ý chính của PACELC)."
        ],
        read: "Ch 5: 'Problems with Replication Lag'. Ch 9: 'Linearizability' và 'The Cost of Linearizability'. Lướt Ch 6 'Partitioning of Key-Value Data' để hiểu hot spot."
      },
      setup: {
        desc: "Khởi động Redis và database lab; starter đã có sẵn dependency Redis, cache và TTL 30 s. Không có lab kit? Dùng phần setup thủ công trong Lab 1.",
        steps: [
          { text: "Khởi động Redis và Postgres:" },
          { text: "Chạy starter app:" },
          { text: "Dùng được redis-cli mà không cần cài (chạy ở mỗi terminal bạn dùng):" }
        ]
      },
      labs: [
        {
          title: "Redis cache-aside: hiện thực rồi phá",
          goal: "Hiện thực caching đúng, rồi cố tình giết Redis và xác minh service suy giảm êm thay vì crash.",
          setup: {
            desc: "Với lab kit, bỏ qua các bước này: Redis, dependency và cấu hình đã có sẵn. Đây là phương án dự phòng cho app của riêng bạn.",
            steps: [
              {},
              { text: "Thêm vào pom.xml:" },
              { text: "application.yml:" }
            ]
          },
          explore: [
            { text: "Thêm @Cacheable vào method tra account. Gọi hai lần và xác minh lần hai hit cache.", note: "Xem log: 'DB hit' chỉ xuất hiện ở lần gọi đầu. Lần thứ hai dòng log đó không xuất hiện (phục vụ từ cache)." },
            { text: "Xem trực tiếp entry đã cache trong Redis.", note: "Bạn sẽ thấy entry cache với TTL 30 giây." },
            {
              text: "Dừng Redis rồi gửi một request. App crash hay suy giảm êm?",
              predict: { ask: "Redis đã dừng còn service vẫn chạy. Một request cho account đã cache tới. Với cấu hình Spring Cache mặc định, user nhận account từ DB, lỗi, hay dữ liệu cũ?", answer: "Lỗi. Tầng cache đứng trước method của bạn và ném exception khi không tới được Redis, nên thân method không hề chạy. Cache nên là tối ưu hóa chứ không phải dependency: bạn phải bảo Spring coi lỗi cache là miss." },
              note: "Hành vi mặc định của Spring Cache: Redis sập thì method cache ném exception và request thất bại. Bạn cần cấu hình để nó rơi xuống DB."
            },
            { text: "Tìm hiểu: cấu hình Spring Cache thế nào để rơi xuống method thật khi Redis không khả dụng? Đánh đổi của cách này là gì?" },
            { text: "Xác định TTL phù hợp: cho số dư account, cho metadata account (tên/chi nhánh), cho danh mục sản phẩm. Cái giá của dữ liệu cũ trong mỗi trường hợp là gì?" }
          ],
          hints: [
            { label: "Fallback êm khi mất Redis", body: "Thêm bean CacheErrorHandler chỉ log lỗi mà không ném lại: @Override public void handleCacheGetError(RuntimeException e, Cache cache, Object key) { log.warn('Cache read error, falling through to DB: {}', e.getMessage()); }. Đăng ký nó qua @Configuration implement CachingConfigurer. Giờ lỗi cache âm thầm rơi xuống method thật." }
          ]
        },
        {
          title: "Các kiểu lỗi cache: stampede, penetration, avalanche",
          goal: "Tái hiện từng lỗi cache kinh điển bằng request song song, đo bằng cách đếm số lần load DB thật, rồi sửa và đo lại.",
          setup: {
            desc: "Dùng lại Redis và project Spring của lab 1. Thêm một 'DB' cố tình chậm có bộ đếm load, và một controller. Lab này cần TTL 10 s: restart starter bằng SPRING_CACHE_REDIS_TIMETOLIVE=10s ./labs/lab.sh app db,redis (với app của bạn, đặt time-to-live là 10s trong application.yml). Sau docker stop redis-lab, khởi động lại bằng ./labs/lab.sh up redis.",
            steps: [
              { text: "Record và service Product. Lệnh sleep đóng vai query đắt; bộ đếm là cách bạn đo áp lực lên DB:" },
              { text: "Controller:" },
              { text: "Bắt đầu với cache rỗng và xem bộ đếm. Mọi phép đo sau là hiệu giữa hai lần đọc /stats." }
            ]
          },
          explore: [
            {
              text: "Stampede. Làm nóng hot key, đợi hết hạn, rồi bắn 50 request song song vào nó. Dự đoán kết quả trước.",
              predict: { ask: "Key của product 1 vừa hết hạn và 50 request tới trong vài mili giây. Mỗi lần load DB mất 300 ms. Sau đó /stats cho thấy bao nhiêu lần load: 1, khoảng 50, hay khoảng 25?", answer: "Khoảng 50 (thường 40 tới 50). Cache-aside không có điều phối: mỗi request kiểm tra cache, thấy miss và load từ DB. Không ai thấy giá trị cho tới khi lần load đầu xong sau 300 ms, mà gần như mọi request đã tới trước đó. Chỉ những request tới sau 300 ms mới hit cache." },
              note: "EXISTS phải in 0 trước đợt bắn. Hiệu giữa hai giá trị /stats là cỡ của stampede. So với kịch bản Stampede trong simulation phía trên."
            },
            { text: "Sửa stampede bằng single-flight: chỉ một caller load, số còn lại chờ kết quả của nó. Spring làm sẵn với sync = true. Đổi annotation, lặp lại y hệt bước 1 và so sánh.", note: "Kỳ vọng 1 lần load thay vì khoảng 50, và mỗi trong 50 caller chờ khoảng 300 ms. Đánh đổi: request chờ chiếm thread, và lock của Spring chỉ nằm trong một JVM. Với 5 instance bạn có tối đa 5 lần load; lock dùng chung mọi instance cần chính Redis (SET lock:key value NX PX 5000), đổi lại phải xử lý lock hết hạn và lỗi." },
            {
              text: "Penetration. Request id không tồn tại, 50 lần tuần tự cho cùng id, đọc bộ đếm trước và sau.",
              predict: { ask: "Product -1 không tồn tại. Service ném 404 cho nó. Sau 50 request, /stats cho thấy bao nhiêu lần load DB, và trong Redis có gì ở products::-1?", answer: "50 lần load DB và Redis không có gì. Exception không phải kết quả cache được, nên request nào cũng miss và đi xuống DB. Một lần thì vô hại; scanner gửi id ngẫu nhiên, hoặc bug lặp trên một id đã xóa, biến cache thành đường ống thông thẳng." },
              note: "Cache không giúp được với dữ liệu không tồn tại, trừ khi bạn cache chính sự vắng mặt."
            },
            { text: "Sửa bằng negative caching: trả null cho product không tồn tại để 'not found' cũng được cache, và để controller đổi null thành 404. Lặp lại vòng lặp.", note: "Kỳ vọng 1 lần load cho 50 request. Redis cache của Spring mặc định lưu null, cùng TTL như giá trị thật. Đánh đổi: nếu product 5000 được tạo sau đó một phút, người đọc có thể thấy 'not found' tới khi entry hết hạn, nên hãy evict key khi tạo row và ưu tiên TTL ngắn hơn cho 'not found'. Khi không gian id rất lớn và kẻ tấn công chọn id, hãy biết tên công cụ tiếp theo: Bloom filter chứa mọi id hợp lệ loại phần lớn id không thể có trước cache hay DB, chấp nhận hiếm khi false positive." },
            {
              text: "Avalanche. Làm nóng 100 key song song để chúng có cùng TTL, đợi hết hạn, rồi request cả 100 một lượt. Ghi lại chênh lệch bộ đếm và độ ngắn của cửa sổ.",
              predict: { ask: "100 key khác nhau được ghi trong khoảng 2 giây với cùng TTL 10 giây. Lock single-flight ở bước 2 có giảm số lần load DB khi cả 100 được request sau khi hết hạn không?", answer: "Không. Single-flight gộp các lần load trùng của cùng một key; ở đây 100 key khác nhau đều cần load riêng, nên bạn có 100 lần load trong khoảng một giây. Vấn đề là hết hạn đồng bộ, thứ mà lock theo key không thấy được. Cách chữa là làm lệch pha: TTL jitter ngẫu nhiên." },
              note: "Ba TTL chênh nhau chỉ một hai giây: đó là avalanche đang hình thành. Xem kịch bản Avalanche trong simulation khi tắt jitter, rồi bật."
            },
            { text: "Sửa bằng TTL jitter: cho mỗi entry một TTL ngẫu nhiên riêng. Rồi lặp lại warm-up và đọc lại TTL.", note: "Cần Spring Data Redis 3.2 trở lên (overload nhận TTL function). Bean này thay cho time-to-live trong application.yml. Kỳ vọng TTL từ 10 tới 19 giây, nên việc hết hạn được rải trên 10 giây. Phòng thủ liên quan: warm cache từ từ sau restart, và giữ Redis highly available để một lần restart cache không làm rỗng mọi thứ cùng lúc." }
          ],
          hints: [
            { label: "Đợt bắn xargs không tái hiện được stampede", body: "Chắc chắn key đã thật sự biến mất: redis-cli EXISTS products::1 phải in 0. Cũng kiểm tra DB sleep là 300 ms và các request khởi động cùng lúc: xargs -P 50 mở 50 process curl, trên laptop chậm việc này có thể lâu hơn 300 ms. Tăng sleep lên 1000 ms nếu cần." },
            { label: "Sao không dùng TTL thật dài?", body: "TTL dài làm stampede hiếm hơn chứ không loại được, và khiến dữ liệu cũ tồn tại lâu hơn. Nó cũng không giúp gì cho penetration, còn eviction hay cache restart vẫn làm rỗng entry bất cứ lúc nào. TTL kiểm soát độ cũ; ba lớp phòng thủ kiểm soát chuyện xảy ra khi entry vắng mặt." },
            { label: "Refresh trước khi hết hạn (biết tên là đủ)", body: "Một lớp phòng stampede khác: tiếp tục phục vụ giá trị cũ trong khi một task nền refresh nó ngay trước hoặc sau khi hết hạn (refresh-ahead, stale-while-revalidate). User không bao giờ phải chờ dựng lại. Cái giá là độ phức tạp và phục vụ dữ liệu cũ hơn một chút." }
          ]
        }
      ],
      refs: [
        { desc: "Replication lag, read-your-writes và monotonic reads: vì sao replica và cache hiện dữ liệu cũ." },
        { desc: "Linearizability, cái giá của nó, và ý nghĩa hẹp của CAP." },
        { desc: "@Cacheable, sync, unless, @CacheEvict và hook CacheErrorHandler." },
        { desc: "RedisCacheConfiguration, TTL, giá trị null và tiền tố key." },
        { desc: "Vì sao nhãn CP hay AP quá thô để mô tả hệ thống thật." }
      ],
      qa: [
        { q: "Cache-aside, write-through và write-back: khi nào chọn cái nào?", a: "Cache-aside là mặc định: app đọc cache, rơi xuống DB và invalidate khi ghi; cache bỏ được, nhưng race giữa đọc và ghi có thể để lại entry cũ tới hết TTL. Write-through giữ cache và DB khớp nhau ở mỗi lần ghi, trả bằng latency ghi, hợp khi đọc ngay sau ghi phải mới. Write-back ghi nhanh nhất nhưng có thể mất dữ liệu đã xác nhận nếu cache chết trước khi flush, nên không dùng cho tiền." },
        { q: "Cache stampede là gì và chặn thế nào?", a: "Hot key hết hạn và nhiều request đồng thời cùng miss, cùng dựng lại một giá trị, làm DB quá tải. Single-flight (lock theo key, Spring sync = true) cho một request dựng lại, số còn lại chờ. Phương án khác là refresh trước khi hết hạn hoặc phục vụ bản cũ trong lúc kiểm tra lại. Đánh đổi: người chờ giữ thread, và lock trong process là theo instance chứ không phải toàn cluster." },
        { q: "Giải thích cache penetration và avalanche.", a: "Penetration là request cho key không tồn tại nên không gì được cache và DB hứng hết; sửa bằng negative caching và, với không gian id lớn, Bloom filter. Avalanche là nhiều key khác nhau hết hạn cùng lúc (cùng TTL, cold start, cache restart); sửa bằng TTL jitter và warm-up so le. Lock theo key giúp stampede nhưng không giúp avalanche." },
        { q: "Vì sao cache invalidation khó?", a: "Cache là bản sao còn DB thay đổi phía sau. Xóa khi ghi có thể race với một reader đồng thời đang load giá trị cũ rồi ghi ngược lại sau lúc xóa. Nhiều writer, nhiều service và entry dẫn xuất nhân vấn đề lên. TTL là lưới an toàn: nó giới hạn độ cũ ngay cả khi một lần invalidation bị mất." },
        { q: "Giữ cache nhất quán với DB thế nào?", a: "Thường bạn không làm nó nhất quán tuyệt đối mà giới hạn sự lệch. Ghi DB rồi evict (không update) key, giữ TTL làm chốt chặn, và với dữ liệu phải chính xác (số dư) thì đọc từ DB hoặc không cache. Phương án mạnh hơn như write-through hay invalidation theo change-data-capture tốn thêm độ phức tạp." },
        { q: "CAP và PACELC: mỗi cái bổ sung gì, kèm ví dụ ngân hàng?", a: "CAP: khi partition, chọn consistency (từ chối hoặc chặn) hay availability (trả lời, có thể cũ). Sổ cái hay kiểm tra số dư là CP: thà từ chối còn hơn chi hai lần. Danh mục sản phẩm hay gợi ý là AP: cũ cũng được. PACELC thêm trường hợp bình thường: không có partition bạn vẫn đổi latency lấy consistency, vì chờ replica xác nhận ghi thì chậm hơn. Phần lớn hệ thống chọn theo thao tác, không theo cả hệ thống." },
        { q: "User cập nhật profile và trang kế tiếp hiện dữ liệu cũ. App đọc từ replica. Chuyện gì xảy ra và có lựa chọn nào?", a: "Replication lag bất đồng bộ: lần ghi vào primary nhưng lần đọc rơi vào replica chưa đuổi kịp (vi phạm read-your-writes). Lựa chọn: đọc từ primary trong một khoảng ngắn sau lần ghi của user đó, hoặc với dữ liệu của chính họ; định tuyến theo vị trí replication hay timestamp; hoặc chấp nhận ở chỗ dữ liệu cũ vô hại. Replication đồng bộ xóa lag nhưng thêm latency ghi và rủi ro availability." },
        { q: "Chọn SQL hay NoSQL thế nào?", a: "Theo access pattern. Cần query ad-hoc, join và transaction ACID nhiều row (account, sổ cái): relational. Tra theo key đã biết ở quy mô lớn, cấu trúc linh hoạt: key-value hay document store. Lượng ghi rất cao theo key và thời gian: wide-column. Mỗi lựa chọn NoSQL đều bỏ join hoặc transaction, nên câu hỏi là hai năm nữa bạn cần chạy query gì, không phải database nào mới hơn." },
        { q: "Rủi ro của sharding là gì và chọn shard key thế nào?", a: "Hot spot khi key lệch (một tenant hoặc timestamp mới nhất nhận phần lớn traffic), query và transaction xuyên shard chậm hoặc không làm được, và re-shard tốn kém. Chọn key xuất hiện trong phần lớn query và rải tải đều; hash rải tải nhưng mất range scan, range partitioning giữ được scan nhưng dễ có hot spot." },
        { q: "App crash khi Redis sập. Sai ở đâu và sửa thế nào?", a: "Cache đã bị biến thành dependency cứng: lỗi từ tầng cache làm request thất bại. Đăng ký CacheErrorHandler chỉ log và không ném lại để lần đọc rơi xuống DB, và đặt timeout kết nối cùng lệnh ngắn để Redis chết thì fail nhanh. Đánh đổi: DB phải chịu nổi toàn bộ tải, nên cần đi kèm rate limiting hoặc load shedding." }
      ],
      checklist: [
        "Hiện thực cache-aside với Redis và xác minh cache hit qua log và redis-cli",
        "Dừng Redis và xác nhận app rơi xuống DB mà không crash",
        "Tái hiện stampede và giảm còn một lần load DB bằng single-flight",
        "Tái hiện penetration, sửa bằng negative caching, và gọi được tên phương án Bloom filter",
        "Tái hiện avalanche, thấy lock theo key không giúp, và sửa bằng TTL jitter",
        "Giải thích được CAP, PACELC và lag của read replica bằng một ví dụ CP và một ví dụ AP trong ngân hàng, cùng đánh đổi SQL vs NoSQL và sharding"
      ]
    }
  }
}
