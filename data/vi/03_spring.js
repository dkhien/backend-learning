// Vietnamese overlay for data/03_spring.js — arrays align by index with the English file.
export default {
  id: "spring",
  title: "Spring Boot Internals",
  desc: "Hiểu Spring làm gì lúc startup và lúc runtime. Nắm bên trong Spring giúp bạn đọc code Backbase, debug lỗi khởi động và suy luận về @Transactional mà không phải đoán.",
  weeks: {

  "spring-w7": {
    num: "Tuần 7",
    title: "IoC Container & Vòng đời Bean",
    subtitle: "Xem Spring dựng bean lúc startup",
    tagLabels: ["Spring Internals", "~11 giờ"],
    story: "Sau nâng cấp thư viện, service không khởi động: một bean định nghĩa hai lần, một bean biến mất. Không ai đụng code đó. Xem vòng đời bean bên dưới.",
    intuition: {
      analogy: "Dây chuyền: gom bản thiết kế (bean definition), dựng từng bộ phận, cắm thứ nó cần, cho thanh tra bọc lại, rồi lên kệ.",
      breaks: "Tạo một bean sẽ dựng dependency của nó trước. Thanh tra có thể thay bằng proxy."
    },
    qa: [
      { q: "Constructor hay field injection?", a: "Constructor injection làm dependency hiện rõ, cho phép field final, test không cần container và lộ circular dependency sớm. Field injection ngắn hơn nhưng che mất class cần bao nhiêu thứ." },
      { q: "Vì sao @Transactional không đáng tin trong @PostConstruct?", a: "@PostConstruct chạy trên instance gốc trước khi proxy tồn tại, nên không gì chặn. Dùng ApplicationRunner hoặc listener ApplicationReadyEvent; đổi lại chạy muộn hơn." },
      { q: "Auto-configuration quyết định nhường chỗ thế nào?", a: "Class của nó mang điều kiện như @ConditionalOnMissingBean và chạy sau cấu hình của bạn, nên bean của bạn thắng. Cái giá là khả năng quan sát; hãy đọc conditions report." },
      { q: "BeanFactory khác ApplicationContext thế nào?", a: "BeanFactory tạo và nối bean. ApplicationContext thêm singleton tạo sớm, post-processor, event, resource và message. Ứng dụng dùng context." },
      { q: "BeanPostProcessor là gì, rủi ro gì?", a: "Nó có thể kiểm tra hoặc thay mọi bean quanh lúc khởi tạo; AOP proxy tạo theo cách này. Sức mạnh mang tính toàn cục: một cái chậm làm chậm mọi bean." },
      { q: "Xử lý hai bean cùng kiểu thế nào?", a: "Dùng @Primary, @Qualifier hoặc mặc định có điều kiện. @Primary đơn giản nhưng ngầm; @Qualifier tường minh nhưng rải tên khắp code." }
    ],
    objectives: [
      "Mô tả vòng đời bean từ tạo đến hủy",
      "Viết BeanPostProcessor thấy mọi bean",
      "Giải thích @Conditional điều khiển autoconfiguration",
      "Debug bean thiếu bằng /actuator/conditions"
    ],
    setup: {
      desc: "Starter với profile db; actuator đã expose. Không có lab kit? Lệnh thủ công.",
      steps: [
        { text: "Khởi động Postgres (Windows: <code>.\\labs\\lab.ps1</code> với cùng lệnh):" },
        { text: "Chạy app. Không có <code>db</code>, DataSourceAutoConfiguration hiện là bị loại trừ:" },
        { text: "Chỉ cho cách thủ công (app của bạn): thêm vào pom.xml:" },
        { text: "Chỉ cho cách thủ công: bật mọi actuator endpoint trong application.yml:" }
      ]
    },
    labs: [
      {
        title: "Móc vào container bằng BeanPostProcessor",
        goal: "Viết BeanPostProcessor chạy cho mọi bean.",
        setup: {
          desc: "Dùng banking-app Tuần 3; không cần project mới.",
          steps: [
            { text: "Khởi động app với <code>./labs/lab.sh app db</code> (dự phòng: mvn spring-boot:run). /actuator/health phải là UP." }
          ]
        },
        explore: [
          {
            text: "Implement BeanPostProcessor, log tên và class từng bean, rồi đếm bean lúc startup.",
            predict: {
              ask: "Bạn viết vài class. Log hiện khoảng bao nhiêu bean?",
              answer: "Hàng trăm, vì auto-configuration đăng ký bean hạ tầng. Bean tạo trước post-processor của bạn sẽ không hiện."
            },
            note: "Web app tối giản tạo 200–400 bean, phần lớn là hạ tầng Spring."
          },
          {
            text: "Log bean có tên class chứa '$$'. Thêm @Service có @Transactional: class thật của nó là gì?",
            note: "CGLIB proxy có dạng YourClass$$SpringCGLIB$$0. @Transactional, @Async, @Cacheable đều tạo ra một cái."
          },
          { text: "Tìm hiểu: ApplicationContext thêm gì so với BeanFactory?" }
        ],
        hints: [
          { label: "Vì sao bean bị proxy", body: "Bean cần chặn (@Transactional, @Async, @Cacheable) nhận một subclass CGLIB bọc bean thật. Lời gọi từ ngoài đi qua proxy trước. Lời gọi this.method() bên trong đi vòng, nên self-invocation làm hỏng @Transactional." }
        ]
      },
      {
        title: "Hiểu autoconfiguration",
        goal: "Xem điều kiện bật tắt bean thế nào.",
        explore: [
          { text: "Gọi /actuator/conditions và tìm DataSourceAutoConfiguration. @Conditional nào khiến nó khớp?" },
          {
            text: "Viết một configuration có điều kiện và test cả hai trạng thái.",
            predict: {
              ask: "Không có banking.audit.enabled. App fail, hay AuditConfig chỉ bị bỏ qua?",
              answer: "App khởi động và AuditConfig bị bỏ qua, nằm trong negativeMatches. Chỉ fail nếu bean khác cần AuditService."
            },
            note: "Bật tắt property, gọi /actuator/conditions, tìm AuditConfig trong positiveMatches hoặc negativeMatches."
          },
          {
            text: "Tái hiện hai xung đột: hai class scan tên <code>AuditClient</code> ở hai package; rồi hai method @Bean cùng kiểu inject một lần.",
            note: "Trùng tên bean: ConflictingBeanDefinitionException. Hai ứng viên: NoUniqueBeanDefinitionException; sửa bằng @Primary hoặc @Qualifier. ObjectMapper của bạn tự thắng."
          }
        ],
        hints: [
          { label: "Đọc /actuator/conditions", body: "positiveMatches: điều kiện đạt, bean được tạo. negativeMatches: không đạt, không có bean. unconditionalClasses: luôn tạo. Mỗi mục nêu điều kiện được đánh giá." }
        ]
      }
    ],
    refs: [
      { desc: "Mục 1.1–1.7: definition, scope, lifecycle callback." },
      { desc: "Cách @Conditional điều khiển autoconfiguration." },
      { desc: "Các endpoint conditions và beans." }
    ],
    checklist: [
      "Log mọi bean và đếm được số lượng",
      "Tìm bean bị proxy và annotation gây ra",
      "Giải thích conditional bean qua /actuator/conditions",
      "Xử lý được xung đột bean definition",
      "Phân biệt BeanFactory và ApplicationContext"
    ]
  },

  "spring-w8": {
    num: "Tuần 8",
    title: "AOP, @Transactional & Security Chain",
    subtitle: "Vì sao proxy làm nên hoặc phá @Transactional",
    tagLabels: ["Spring Internals", "~12 giờ"],
    story: "Method thanh toán @Transactional fail validate, vậy mà dòng payment vẫn được lưu. Lời gọi đến từ cùng class, nên Spring không hề thấy.",
    intuition: {
      analogy: "Proxy là lễ tân trước chuyên gia: khách ngoài qua lễ tân, người mở và đóng hồ sơ. Tự hỏi nội bộ thì bỏ qua.",
      breaks: "Proxy vô hình. AspectJ weaving biên dịch hành vi vào class, nên self-call cũng bị chặn."
    },
    setup: {
      desc: "Starter với profile db; AOP và JPA có sẵn. Không có lab kit? Xem dự phòng.",
      steps: [
        { text: "Khởi động Postgres:" },
        { text: "Cho Hibernate tạo bảng lab tuần này (đặt class dưới <code>com.banking.app</code>):" },
        { text: "Dự phòng: app Tuần 7 cộng spring-boot-starter-aop, data-jpa và một datasource." }
      ]
    },
    qa: [
      { q: "Vì sao self-invocation bỏ qua @Transactional?", a: "Advice chỉ chạy khi lời gọi đi qua proxy; this.method() đi thẳng vào target. Chuyển method sang bean khác, hoặc chấp nhận self-injection, TransactionTemplate hay AspectJ." },
      { q: "Mặc định exception nào gây rollback?", a: "RuntimeException và Error. Checked exception cần rollbackFor. Exception bị bắt thì interceptor không thấy, nên transaction commit." },
      { q: "REQUIRED hay REQUIRES_NEW?", a: "REQUIRED tham gia transaction hiện có: cùng commit hoặc cùng fail. REQUIRES_NEW commit độc lập, hợp với audit, nhưng giữ thêm connection và có thể deadlock với lock của transaction ngoài." },
      { q: "Method @Transactional chạy lâu tốn gì?", a: "Một connection và row lock suốt thời gian chạy. Gọi remote bên trong biến đối tác chậm thành cạn pool. Transaction ngắn hơn cần idempotency hoặc outbox." },
      { q: "Spring Security nằm ở đâu trong request?", a: "Trong chuỗi servlet filter trước DispatcherServlet, nên từ chối request sớm. Method security thêm lớp kiểm tra thứ hai dựa trên proxy." },
      { q: "JDK proxy hay CGLIB proxy?", a: "JDK proxy implement interface; CGLIB tạo subclass của class và là mặc định của Boot. Subclass không chặn được method final hoặc private, nên annotation ở đó bị bỏ qua." }
    ],
    objectives: [
      "Giải thích CGLIB proxy hiện thực AOP",
      "Tái hiện và sửa bug self-invocation",
      "Chọn REQUIRED hay REQUIRES_NEW cho ca ngân hàng",
      "Lần theo request qua security filter chain"
    ],
    diagram: {
      caption: "CGLIB proxy chặn lời gọi — @Transactional thực sự hoạt động thế nào",
      intro: "@Transactional, @Cacheable và @Async hoạt động vì Spring bọc bean trong CGLIB proxy. Lời gọi từ ngoài đi qua proxy trước. Self-call đi thẳng vào bean thật, nên annotation bị lờ đi trong im lặng."
    },
    labs: [
      {
        title: "Phá @Transactional bằng self-invocation",
        goal: "Tái hiện lỗi thầm lặng, hiểu nó, rồi sửa.",
        setup: {
          desc: "PaymentService gọi method @Transactional của chính nó; thêm một JPA repository.",
          steps: [{}]
        },
        explore: [
          {
            text: "Gọi processPayment với số tiền âm. Kiểm tra database: dòng đó có còn không?",
            predict: {
              ask: "validateAndNotify() có @Transactional và ném exception. Dòng đã lưu có rollback không?",
              answer: "Không. this.validateAndNotify() bỏ qua proxy, nên không transaction nào bao quanh. save() đã commit rồi."
            },
            note: "Dòng vẫn còn: self-call đi vòng proxy, nên save() commit riêng."
          },
          {
            text: "Đọc log tên transaction trong validateAndNotify(). So self-call với gọi từ ngoài.",
            note: "Tên null nghĩa là không có transaction: annotation không có tác dụng."
          },
          { text: "Vẽ luồng: caller → proxy → processPayment() → this.validateAndNotify(). Đánh dấu chỗ proxy biến mất." },
          { text: "Chuyển validateAndNotify() sang @Service riêng, inject nó, chạy lại. Rollback giờ chạy chưa?" }
        ],
        hints: [
          { label: "Vì sao REQUIRES_NEW không sửa được", body: "REQUIRES_NEW nằm trong proxy, mà this.validateAndNotify() đi vòng proxy. Cách sạch nhất: class riêng. Tự inject chạy được nhưng có mùi circular dependency. Chỉ REQUIRES_NEW thì không có tác dụng." }
        ]
      },
      {
        title: "REQUIRES_NEW — audit log độc lập",
        goal: "Ghi audit log sống sót qua transaction payment thất bại.",
        explore: [
          {
            text: "Method payment @Transactional, lưu rồi gọi AuditService.logAudit() (REQUIRED). Ném RuntimeException sau đó. Dòng audit còn không?",
            note: "REQUIRED dùng chung transaction với payment, nên audit cũng rollback."
          },
          {
            text: "Đổi AuditService sang REQUIRES_NEW và lặp lại. Audit còn không?",
            predict: {
              ask: "Payment ngoài rollback sau khi audit trả về. Database còn gì?",
              answer: "Dòng audit còn; payment mất. Transaction trong commit trước. Request giữ hai connection."
            },
            note: "Spring treo transaction ngoài, commit audit, rồi tiếp tục."
          },
          { text: "Thiết kế: validate → giữ tiền → gọi API → ghi lệnh chuyển → thông báo. Bước nào chung transaction, bước nào riêng?" }
        ],
        hints: [
          { label: "REQUIRED vs REQUIRES_NEW", body: "REQUIRED (mặc định): tham gia hoặc mở transaction; dùng cho việc nhiều bước phải atomic như ghi nợ cộng ghi có. REQUIRES_NEW: treo transaction ngoài; dùng cho audit và idempotency. Đừng dùng cho logic chính." }
        ]
      }
    ],
    refs: [
      { desc: "Cơ chế proxy hoạt động thế nào." },
      { desc: "Các loại proxy, pointcut và advice." },
      { desc: "Sơ đồ FilterChain: authentication gắn vào đâu." }
    ],
    checklist: [
      "Tái hiện self-invocation; save() không rollback",
      "Thấy tên transaction null trong self-call",
      "Sửa bằng service riêng; rollback chạy",
      "Chứng minh REQUIRES_NEW giữ audit sau rollback",
      "Giải thích được REQUIRED và REQUIRES_NEW"
    ]
  }

  }
}
