// Vietnamese overlay for data/03_spring.js — arrays align by index with the English file.
export default {
  id: "spring",
  title: "Spring Boot Internals",
  desc: "Hiểu Spring làm gì lúc startup và lúc runtime. Nắm bên trong Spring giúp bạn đọc code Backbase, debug lỗi khởi động và suy luận về @Transactional mà không phải đoán.",
  weeks: {

  "spring-w7": {
    num: "Tuần 7",
    title: "IoC Container & Vòng đời Bean",
    subtitle: "Spring làm gì lúc startup — và vì sao lỗi nâng cấp Backbase hay xảy ra ở đây",
    tagLabels: ["Spring Internals", "~11 giờ"],
    story: "Một lần nâng cấp thư viện được đưa lên và service không khởi động nổi: một bean bỗng bị định nghĩa hai lần, một bean khác lặng lẽ biến mất. Không ai sửa đoạn code đó. Người coi Spring là phép màu chỉ còn cách thử annotation ngẫu nhiên; người biết container dựng bean ra sao sẽ đọc conditions report và tìm ra nguyên nhân.",
    intuition: {
      analogy: "Container là một dây chuyền lắp ráp. Trước hết nó gom bản thiết kế (bean definition), rồi dựng từng bộ phận, cắm các bộ phận cần thiết vào, cho các thanh tra chỉnh sửa hoặc bọc lại, rồi mới đặt lên kệ cho bên khác dùng.",
      breaks: "Dây chuyền không đi từng công đoạn cho mọi bean cùng lúc: tạo một singleton sẽ đệ quy tạo dependency của nó trước. Và thứ nằm trên kệ có thể không phải object bạn dựng, vì thanh tra có thể thay bằng một proxy."
    },
    qa: [
      { q: "Constructor injection hay field injection?", a: "Constructor injection làm dependency hiện rõ, cho phép field final và test dễ mà không cần container, đồng thời lộ circular dependency ngay lúc startup. Field injection ngắn hơn nhưng che mất một class phụ thuộc bao nhiêu thứ." },
      { q: "Vì sao @Transactional không đáng tin trong @PostConstruct?", a: "@PostConstruct chạy trên instance gốc, trước bước after-initialisation tạo proxy, nên lời gọi đó không bị chặn. Hãy chạy việc này từ ApplicationRunner hoặc listener của ApplicationReadyEvent, đổi lại nó chạy muộn hơn trong quá trình startup." },
      { q: "Auto-configuration quyết định nhường chỗ thế nào?", a: "Các class auto-configuration mang điều kiện như @ConditionalOnClass, @ConditionalOnProperty, @ConditionalOnMissingBean và được xử lý sau cấu hình của người dùng. Tự định nghĩa bean thường khiến mặc định lùi lại. Tiện lợi phải trả bằng khả năng quan sát, nên hãy dùng conditions report." },
      { q: "BeanFactory khác ApplicationContext thế nào?", a: "BeanFactory là container cơ bản để tạo và nối bean. ApplicationContext thêm việc tạo singleton sớm, tự đăng ký post-processor, event, nạp resource và message source. Ứng dụng gần như luôn dùng context." },
      { q: "BeanPostProcessor để làm gì, rủi ro là gì?", a: "Nó có thể kiểm tra, sửa hoặc thay mọi bean quanh lúc khởi tạo; AOP proxy được tạo theo cách này. Sức mạnh mang tính toàn cục: một cái chậm hoặc lỗi ảnh hưởng mọi bean, và các bean nó phụ thuộc bị tạo sớm nên có thể bỏ lỡ xử lý." },
      { q: "Xử lý hai bean cùng kiểu thế nào?", a: "Đánh dấu một cái @Primary, chọn bằng @Qualifier, hoặc cho bean mặc định chỉ tạo khi bean kia vắng mặt. @Primary đơn giản nhưng ngầm định; @Qualifier tường minh nhưng rải tên khắp code." }
    ],
    objectives: [
      "Mô tả trọn vòng đời bean từ khởi tạo qua @PostConstruct đến @PreDestroy",
      "Viết một BeanPostProcessor móc vào mọi sự kiện tạo bean",
      "Giải thích cách các annotation @Conditional điều khiển autoconfiguration",
      "Dùng /actuator/conditions để debug vì sao một bean được hoặc không được tạo",
      "Xử lý ConflictingBeanDefinitionException do một Backbase starter gây ra"
    ],
    setup: {
      desc: "Dùng app starter với profile db, nên autoconfiguration của DataSource hoạt động cho lab 2. Các actuator endpoint đã được expose sẵn. Không dùng lab kit? Làm theo các lệnh thủ công bên dưới.",
      steps: [
        { text: "Khởi động Postgres (Windows: <code>.\\labs\\lab.ps1</code> với cùng lệnh):" },
        { text: "Chạy app. Không có profile <code>db</code> thì DataSourceAutoConfiguration hiện là bị loại trừ:" },
        { text: "Chỉ cho cách thủ công (app của bạn): thêm vào pom.xml:" },
        { text: "Chỉ cho cách thủ công: bật mọi actuator endpoint trong application.yml:" }
      ]
    },
    labs: [
      {
        title: "Móc vào container bằng BeanPostProcessor",
        goal: "Cách tốt nhất để hiểu container của Spring là gắn thiết bị đo vào nó. Viết một BeanPostProcessor chạy cho từng bean mà container tạo ra.",
        setup: {
          desc: "Dùng banking-app từ Tuần 3. Mọi bước lab chạy trên app sẵn có đó — không cần tạo project mới.",
          steps: [
            { text: "Đảm bảo app khởi động sạch với <code>./labs/lab.sh app db</code> (dự phòng: mvn spring-boot:run hoặc IntelliJ). Bạn sẽ thấy log startup của Spring và /actuator/health trả UP tại http://localhost:8080/actuator/health" }
          ]
        },
        explore: [
          {
            text: "Viết một class implement BeanPostProcessor với cả hai method. Log tên bean và class của mọi bean. Khởi động app và đếm xem một app Spring Boot tối giản tạo bao nhiêu bean.",
            predict: {
              ask: "Bạn chỉ viết vài class. Log sẽ hiện khoảng bao nhiêu bean?",
              answer: "Nhiều hơn hẳn số bạn viết, thường hàng trăm, vì auto-configuration đăng ký các bean hạ tầng. Vài bean được tạo trước khi post-processor của bạn được đăng ký sẽ không hiện."
            },
            note: "Một web app Spring Boot tối giản thường tạo 200–400 bean. Phần lớn là bean hạ tầng nội bộ của Spring."
          },
          {
            text: "Lọc các bean bị proxy — bean có tên class chứa '$$'. Log chúng kèm class thật. Thêm một @Service có @Transactional. Nó có bị proxy không? Tên class thực của nó là gì?",
            note: "CGLIB proxy hiện dạng YourClass$$SpringCGLIB$$0. Bean có @Transactional, @Async hay @Cacheable đều bị bọc kiểu này. Đó là cách Spring thêm hành vi mà không sửa mã nguồn của bạn."
          },
          { text: "Tìm hiểu: BeanFactory khác ApplicationContext thế nào? ApplicationContext cung cấp thêm dịch vụ gì mà BeanFactory không có?" }
        ],
        hints: [
          { label: "Vì sao bean bị proxy", body: "Spring tạo subclass CGLIB (proxy) cho mọi bean cần chặn method: @Transactional (bọc method trong transaction), @Async (chạy method trên thread pool), @Cacheable (xem cache trước khi gọi method). Proxy bọc bean thật. Khi code bên ngoài gọi method, proxy chặn lại và thêm hành vi. Vì vậy self-invocation làm hỏng @Transactional — lời gọi this.method() bên trong đi vòng qua proxy." }
        ]
      },
      {
        title: "Hiểu autoconfiguration",
        goal: "Phép 'thêm dependency là chạy' của Spring Boot chính là autoconfiguration. Khi nó hỏng — hoặc khi bạn cần override nó cho Backbase — bạn phải hiểu cơ chế.",
        explore: [
          { text: "Khởi động app và gọi endpoint conditions. Tìm DataSourceAutoConfiguration và đọc xem annotation @Conditional nào khiến nó kích hoạt (hoặc không)." },
          {
            text: "Viết một configuration có điều kiện và test cả hai trạng thái.",
            predict: {
              ask: "Khi không có banking.audit.enabled, app sẽ fail hay chỉ là AuditConfig không được áp dụng?",
              answer: "App khởi động bình thường và AuditConfig bị bỏ qua; conditions report liệt kê nó trong negativeMatches. Chỉ fail nếu có bean khác bắt buộc cần AuditService."
            },
            note: "Test với banking.audit.enabled=true trong application.properties, rồi bỏ đi. Gọi /actuator/conditions cả hai lần và tìm AuditConfig trong output — nó sẽ nằm trong positiveMatches hoặc negativeMatches."
          },
          {
            text: "Tái hiện hai kiểu xung đột bean. Đầu tiên cho hai class được component scan cùng simple name <code>AuditClient</code> ở hai package khác nhau rồi khởi động app. Sau đó, thay vào đó, khai báo hai method @Bean trả cùng kiểu và inject kiểu đó một lần.",
            note: "Trùng tên bean khi scan sẽ ra ConflictingBeanDefinitionException. Hai ứng viên cùng kiểu sẽ ra NoUniqueBeanDefinitionException tại điểm inject: sửa bằng @Primary hoặc @Qualifier. Tự khai báo bean ObjectMapper không gây lỗi nào cả: mặc định của Boot có @ConditionalOnMissingBean nên tự lùi. Các library starter dùng annotation đó để bean của bạn được ưu tiên."
          }
        ],
        hints: [
          { label: "Đọc output của /actuator/conditions", body: "Response có ba phần chính: positiveMatches (điều kiện đạt — bean được tạo), negativeMatches (điều kiện không đạt — bean KHÔNG được tạo) và unconditionalClasses (luôn được tạo). Mỗi mục cho biết annotation @Conditional nào được đánh giá và kết quả. Đây là công cụ hữu ích nhất để debug 'vì sao bean của Backbase không được tạo?'" }
        ]
      }
    ],
    refs: [
      { desc: "Mục 1.1–1.7: bean definition, dependency, scope, lifecycle callback." },
      { desc: "Cách @Conditional điều khiển autoconfiguration. Thiết yếu để hiểu các Backbase starter." }
    ],
    checklist: [
      "BeanPostProcessor log mọi bean — đã đếm tổng số bean lúc startup",
      "Xác định mọi bean bị proxy và annotation gây ra",
      "Dùng /actuator/conditions để giải thích một conditional bean kích hoạt hay không",
      "Tái hiện xung đột bean definition và xử lý bằng @ConditionalOnMissingBean",
      "Giải thích được khác biệt giữa BeanFactory và ApplicationContext"
    ]
  },

  "spring-w8": {
    num: "Tuần 8",
    title: "AOP, @Transactional & chuỗi filter của Spring Security",
    subtitle: "Cơ chế proxy đằng sau những tính năng quan trọng nhất của Spring — và chỗ auth của Backbase móc vào",
    tagLabels: ["Spring Internals", "~12 giờ"],
    story: "Một method thanh toán có @Transactional, test pass, và trên production một lần validate thất bại vẫn để lại một dòng payment đã lưu. Annotation nằm ngay trong code. Lời gọi đến từ một method khác của cùng class, nên Spring không hề thấy và không transaction nào được mở.",
    intuition: {
      analogy: "Proxy là lễ tân đứng trước một chuyên gia. Khách từ ngoài đi qua lễ tân, người này mở hồ sơ (transaction) trước và đóng lại sau. Khi chuyên gia tự hỏi chính mình, không ai đi qua lễ tân, nên không hồ sơ nào được mở.",
      breaks: "Lễ tân là một người riêng mà bạn nhận ra được; proxy thì vô hình và cùng kiểu với class của bạn. Còn với AspectJ weaving, hành vi được biên dịch thẳng vào class nên self-call cũng bị chặn."
    },
    setup: {
      desc: "Dùng app starter với profile db; spring-boot-starter-aop và JPA đã có sẵn. Không dùng lab kit? Làm theo các lệnh thủ công bên dưới.",
      steps: [
        { text: "Khởi động Postgres:" },
        { text: "Cho Hibernate tạo các bảng lab của tuần này (đặt class của bạn dưới <code>com.banking.app</code>):" },
        { text: "Dự phòng: app của Tuần 7 kèm spring-boot-starter-aop, spring-boot-starter-data-jpa và một datasource." }
      ]
    },
    qa: [
      { q: "Vì sao self-invocation bỏ qua @Transactional?", a: "Trong AOP dựa trên proxy mặc định, advice chỉ chạy khi lời gọi đi qua proxy. this.method() đi thẳng vào object đích. Hãy chuyển method sang bean khác, hoặc chấp nhận độ phức tạp của self-injection, TransactionTemplate hay AspectJ weaving." },
      { q: "Mặc định exception nào gây rollback?", a: "RuntimeException và Error gây rollback; checked exception thì không, trừ khi rollbackFor chỉ định. Bắt exception bên trong method làm interceptor không thấy nó, nên transaction commit trừ khi đã bị đánh dấu rollback-only." },
      { q: "REQUIRED hay REQUIRES_NEW?", a: "REQUIRED tham gia transaction hiện có nên mọi thứ cùng commit hoặc cùng fail. REQUIRES_NEW tạm treo nó và commit độc lập, hợp với bản ghi audit, nhưng giữ thêm một connection cùng lúc và có thể làm cạn pool hoặc deadlock trên row mà transaction ngoài đã lock." },
      { q: "Method @Transactional chạy lâu thì trả giá gì?", a: "Nó giữ DB connection và row lock suốt thời gian chạy. Gọi remote bên trong biến một đối tác chậm thành cạn pool. Transaction ngắn hơn thì phải xử lý lỗi một phần một cách tường minh, như idempotency hoặc outbox." },
      { q: "Spring Security nằm ở đâu trong một request?", a: "Nó là một servlet filter ủy quyền cho SecurityFilterChain, nên chạy trước DispatcherServlet và controller của bạn. Vì vậy authentication và authorization có thể từ chối request từ sớm; method security thêm một lớp kiểm tra thứ hai dựa trên proxy." },
      { q: "JDK proxy hay CGLIB proxy?", a: "JDK proxy implement các interface của bean; CGLIB tạo subclass của class, và Spring Boot mặc định dùng CGLIB. Subclass không chặn được method final hay private, nên annotation trên đó không được proxy áp dụng." }
    ],
    objectives: [
      "Giải thích CGLIB proxy hiện thực AOP thế nào mà không sửa mã nguồn",
      "Tái hiện bug self-invocation của @Transactional và xác nhận lỗi thầm lặng",
      "Sửa bug đúng cách bằng một service class riêng",
      "Phân biệt propagation REQUIRED và REQUIRES_NEW — và giải thích khi nào mỗi cái đúng trong ngân hàng",
      "Lần theo một request qua Spring Security FilterChain"
    ],
    diagram: {
      caption: "CGLIB proxy chặn lời gọi — @Transactional thực sự hoạt động thế nào",
      intro: "@Transactional, @Cacheable và @Async không sửa trực tiếp code của bạn — Spring bọc bean trong một CGLIB proxy lúc startup. Khi caller bên ngoài gọi method, proxy chặn lời gọi trước và áp dụng hành vi của annotation (mở transaction, xem cache, dispatch async). Cái bẫy chí mạng là self-invocation: khi method của bạn gọi method khác trong cùng class, nó gọi thẳng bean thật — proxy không tham gia và annotation bị lờ đi trong im lặng. Đây là nguồn bug @Transactional phổ biến nhất trong code Spring trên production."
    },
    labs: [
      {
        title: "Phá @Transactional bằng self-invocation",
        goal: "Lỗi Spring phổ biến nhất ở mọi trình độ. Tái hiện lỗi thầm lặng, xác minh bằng tên transaction, hiểu cơ chế, rồi sửa đúng cách.",
        setup: {
          desc: "Tạo PaymentService trong đó một method không transactional gọi một method @Transactional của cùng class, cộng thêm một JPA repository.",
          steps: [{}]
        },
        explore: [
          {
            text: "Gọi processPayment với số tiền âm. Lệnh save() có được rollback không? Kiểm tra database để xác minh.",
            predict: {
              ask: "validateAndNotify() có @Transactional và ném exception. Dòng đã lưu có được rollback không?",
              answer: "Không. Lời gọi là this.validateAndNotify(), bỏ qua proxy, nên không có transaction bao quanh. repo.save() đã tự commit trước khi có exception."
            },
            note: "Hành vi (bị lỗi) mong đợi: dòng dữ liệu vẫn còn dù validateAndNotify() ném exception. Self-call đi vòng qua proxy, nên không transaction cấp method nào được mở và save() commit trong transaction ngắn của riêng nó."
          },
          {
            text: "Đọc dòng log in tên transaction trong validateAndNotify(). Khi gọi qua self-invocation nó là null. Khi gọi từ class khác nó hiện tên transaction. Xác minh cả hai trường hợp.",
            note: "Tên transaction null = không có transaction context = annotation @Transactional không có tác dụng."
          },
          { text: "Vẽ luồng gọi ra giấy: caller ngoài → proxy → PaymentService.processPayment() thật → this.validateAndNotify() (gọi thẳng, không qua proxy). Đánh dấu chính xác chỗ proxy rời khỏi cuộc chơi." },
          { text: "Sửa bug bằng cách chuyển validateAndNotify() sang một class @Service riêng. Gọi nó qua injection. Chạy lại test và xác minh rollback giờ hoạt động đúng." }
        ],
        hints: [
          { label: "Vì sao cách sửa (c) — REQUIRES_NEW — không hiệu quả", body: "Thêm REQUIRES_NEW vào validateAndNotify() không sửa được self-invocation. REQUIRES_NEW được hiện thực trên proxy, không phải trên method. Lời gọi this.validateAndNotify() bỏ qua hoàn toàn proxy — Spring không có cơ hội mở transaction mới. Cách (a) — class riêng — luôn sạch nhất. Cách (b) — tự inject chính mình — chạy được nhưng có mùi circular dependency. Cách (c) — REQUIRES_NEW — không hiệu quả." }
        ]
      },
      {
        title: "REQUIRES_NEW — audit log độc lập",
        goal: "Trong ngân hàng, audit log phải được ghi kể cả khi transaction chính thất bại. REQUIRES_NEW tạo một transaction độc lập đúng cho mục đích này.",
        explore: [
          {
            text: "Dựng kịch bản: đánh dấu method của PaymentService là @Transactional; nó lưu payment và gọi AuditService.logAudit() — dùng REQUIRED (mặc định). Ném RuntimeException sau lời gọi audit. Kiểm tra database — audit log có còn không?",
            note: "Với REQUIRED: audit log thuộc cùng transaction với payment. Khi payment rollback, audit log cũng rollback. Audit log bị mất."
          },
          {
            text: "Đổi AuditService sang REQUIRES_NEW. Lặp lại test. Giờ audit log có sống sót qua rollback của payment không?",
            predict: {
              ask: "Transaction payment bên ngoài rollback sau khi lời gọi audit đã trả về. Trong database còn lại gì?",
              answer: "Dòng audit còn, dòng payment mất. Transaction bên trong đã commit trước khi transaction ngoài fail. Trong lúc nó chạy, request giữ hai connection."
            },
            note: "Với REQUIRES_NEW: Spring tạm treo transaction ngoài, mở transaction trong mới cho audit, commit ngay, rồi tiếp tục transaction ngoài. Audit log được commit độc lập."
          },
          { text: "Câu hỏi thiết kế: một luồng xử lý thanh toán có các bước — validate → giữ tiền → gọi API thanh toán ngoài → ghi lệnh chuyển → gửi thông báo. Bước nào nên chung transaction? Bước nào cần riêng? Viết câu trả lời và lý do." }
        ],
        hints: [
          { label: "REQUIRED vs REQUIRES_NEW — dùng khi nào", body: "REQUIRED (mặc định): tham gia transaction hiện có nếu có, không thì tạo mới. Mọi bước atomic cùng nhau — bất kỳ lỗi nào rollback tất cả. Dùng cho: thao tác nhiều bước phải atomic (ghi nợ + ghi có trong chuyển tiền). REQUIRES_NEW: luôn tạo transaction mới, tạm treo transaction ngoài. Dùng cho: audit log (phải sống qua rollback ngoài), bản ghi idempotency, sự kiện thông báo (fire-and-forget). Đừng bao giờ dùng REQUIRES_NEW cho business logic chính — nó phá tính atomic." }
        ]
      }
    ],
    refs: [
      { desc: "Giải thích cơ chế proxy. Đọc 'Understanding the Spring Framework Declarative Transaction Mechanism'." },
      { desc: "Các loại proxy, pointcut, advice. Đọc mục 5.1–5.8." },
      { desc: "Sơ đồ FilterChain — thiết yếu để hiểu auth của Backbase tích hợp thế nào." }
    ],
    checklist: [
      "Tái hiện bug self-invocation — xác minh save() KHÔNG được rollback",
      "Xác nhận qua log tên transaction rằng method được self-call không có transaction",
      "Sửa bug bằng service class riêng — xác minh rollback hoạt động",
      "Chứng minh REQUIRES_NEW: audit log vẫn còn khi payment rollback",
      "Giải thích được các mức propagation và khi nào dùng REQUIRED hay REQUIRES_NEW"
    ]
  }

  }
}
