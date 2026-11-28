export default {
  id: "design",
  title: "System Design",
  desc: "Caching, các kiểu lỗi của nó, và định lý CAP. Vốn từ và mental model để lập luận về quyết định kiến trúc: mức kỳ vọng ở một Senior Software Engineer.",
  weeks: {
    "design-w16": {
      num: "Tuần 16",
      title: "Caching & CAP Theorem",
      subtitle: "Đọc nhanh mà không nói dối, và gọi tên sự đánh đổi",
      tagLabels: ["System Design", "~10 giờ"],
      ddia: {
        chapter: "Chương 5 và 9",
        note: "Chương 5 và 9 nói về replication lag, linearizability và CAP."
      },
      objectives: [
        "Cài cache-aside với Redis trong Spring Boot",
        "Giữ app sống khi Redis chết",
        "Tái hiện và sửa stampede, penetration, avalanche",
        "Giải thích CAP và PACELC bằng ví dụ ngân hàng"
      ],
      story: "Black Friday, 12:00: một cache key nóng hết hạn. 2.000 request cùng miss và chạy cùng một query. Database sập. Thử trong simulation bên dưới.",
      intuition: {
        analogy: "Cache là tờ giấy nhớ ghi câu trả lời bạn bị hỏi mười lần hôm nay. Nhanh vì là bản sao; bản sao có thể cũ.",
        breaks: "Giấy nhớ thật không rơi hết cùng lúc, và 2.000 đồng nghiệp không cùng chạy vào kho lưu trữ. Cache thì có."
      },
      terms: [
        {
          def: "Đọc cache; miss thì đọc DB rồi nạp cache. Ghi vào DB rồi xóa entry."
        },
        {
          def: "Ghi đi qua cache xuống DB đồng bộ. Đọc luôn mới, ghi chậm hơn."
        },
        {
          def: "Ghi vào cache trước, flush xuống DB sau. Nhanh, nhưng có thể mất dữ liệu. Không dùng cho tiền.",
          term: "write-back"
        },
        {
          def: "Entry được phục vụ bao lâu. Nó chặn độ cũ; chọn theo chi phí của dữ liệu cũ."
        },
        {
          def: "Key nóng hết hạn và nhiều request cùng rebuild. Sửa: một request rebuild, còn lại chờ."
        },
        {
          def: "Request cho key không tồn tại luôn lọt qua cache. Sửa: cache 'not found' ngắn hạn."
        },
        {
          def: "Nhiều key hết hạn cùng lúc dồn vào DB. Sửa: TTL jitter ngẫu nhiên."
        },
        {
          def: "Khi network partition, chọn consistency (từ chối request) hoặc availability (trả lời có thể cũ)."
        }
      ],
      ddiaFoundations: {
        chapter: "Chương 5 (Replication) và Chương 9 (Consistency and Consensus)",
        ideas: [
          "Follower bị trễ nên user có thể không thấy ghi của mình. Đọc ghi gần đây từ leader.",
          "Linearizability mạnh và đắt nhất. Cache bỏ nó ngay từ thiết kế.",
          "Hệ thống chọn consistency theo từng thao tác. Latency, không phải partition, là lý do hằng ngày."
        ],
        read: "Ch 5 replication lag; Ch 9 linearizability"
      },
      setup: {
        desc: "Khởi động Redis và Postgres; starter có TTL 30 s.",
        steps: [
          {
            text: "Khởi động Redis và Postgres:"
          },
          {
            text: "Chạy starter app:"
          },
          {
            text: "Dùng được redis-cli mà không cần cài (chạy ở mỗi terminal bạn dùng):"
          }
        ]
      },
      labs: [
        {
          title: "Redis cache-aside",
          goal: "Cài cache, rồi tắt Redis mà service vẫn sống.",
          setup: {
            desc: "Có lab kit thì bỏ qua các bước này. Chúng là phương án dự phòng.",
            steps: [
              {},
              {
                text: "Thêm vào pom.xml:"
              },
              {
                text: "application.yml:"
              }
            ]
          },
          explore: [
            {
              text: "Thêm @Cacheable vào hàm tra account. Gọi hai lần. Lần hai có trúng cache không?",
              note: "'DB hit' chỉ log ở lần gọi đầu."
            },
            {
              text: "Kiểm tra trực tiếp entry đã cache trong Redis.",
              note: "Entry có TTL 30 giây."
            },
            {
              text: "Dừng Redis và gửi request. App crash hay degrade?",
              predict: {
                ask: "Redis chết. Request account đã cache. Kết quả từ DB, lỗi, hay dữ liệu cũ?",
                answer: "Lỗi. Cache layer ném exception trước khi method chạy. Hãy cho Spring coi lỗi cache là miss."
              },
              note: "Cache nên là tối ưu hóa, không phải dependency."
            },
            {
              text: "Tìm cách cho Spring Cache rơi xuống method khi Redis chết. Đánh đổi là gì?"
            },
            {
              text: "Chọn TTL cho balance, metadata account và product catalogue. Dữ liệu cũ tốn gì ở mỗi cái?"
            }
          ],
          hints: [
            {
              label: "Fallback êm khi mất Redis",
              body: "Thêm bean CacheErrorHandler chỉ log, không rethrow: @Override public void handleCacheGetError(RuntimeException e, Cache cache, Object key) { log.warn('Cache read error, falling through to DB: {}', e.getMessage()); }. Đăng ký qua CachingConfigurer."
            }
          ]
        },
        {
          title: "Stampede, penetration, avalanche",
          goal: "Tái hiện từng lỗi, đếm DB load thật, sửa, đo lại.",
          setup: {
            desc: "Dùng lại Redis và project. Cần TTL 10 s: khởi động lại starter như hướng dẫn.",
            steps: [
              {
                text: "Record và service Product. Sleep giả query đắt; bộ đếm đo tải DB:"
              },
              {
                text: "Controller:"
              },
              {
                text: "Bắt đầu với cache rỗng. Mỗi phép đo là hiệu giữa hai lần đọc /stats."
              }
            ]
          },
          explore: [
            {
              text: "Stampede. Warm key, chờ hết hạn, bắn 50 request song song. Hãy dự đoán trước.",
              predict: {
                ask: "Product 1 vừa hết hạn; 50 request đến cùng lúc. DB load sau đó: 1, ~50, hay ~25?",
                answer: "Khoảng 50. Cache-aside không phối hợp; không ai thấy giá trị cho tới khi lần load 300 ms đầu xong."
              },
              note: "EXISTS phải in 0 trước đợt bắn. Hiệu /stats là quy mô stampede."
            },
            {
              text: "Sửa bằng single-flight: đặt sync = true, lặp lại bước 1, so sánh.",
              note: "Kỳ vọng 1 load. Lock chỉ trong một JVM; lock toàn cluster cần Redis SET NX PX."
            },
            {
              text: "Penetration. Gọi id không tồn tại 50 lần và so sánh bộ đếm.",
              predict: {
                ask: "Product -1 không tồn tại, trả 404. Sau 50 request, DB load và nội dung Redis?",
                answer: "50 load, Redis rỗng. Exception được ném ra không cache được."
              },
              note: "Cache không giúp được dữ liệu không tồn tại, trừ khi cache chính sự vắng mặt."
            },
            {
              text: "Sửa bằng negative caching: trả null cho product không tồn tại. Lặp lại vòng lặp.",
              note: "Kỳ vọng 1 load. Xóa key khi tạo row. Không gian id lớn thì thêm Bloom filter."
            },
            {
              text: "Avalanche. Warm 100 key cùng lúc, chờ hết hạn, gọi cả 100. Ghi lại hiệu bộ đếm.",
              predict: {
                ask: "100 key chung một TTL 10 s. Lock single-flight có giảm load sau khi hết hạn không?",
                answer: "Không. Nó gộp load trùng của một key; 100 key vẫn load 100 lần. Hãy làm lệch TTL."
              },
              note: "Xem kịch bản Avalanche khi tắt jitter, rồi bật."
            },
            {
              text: "Sửa bằng TTL jitter: mỗi entry một TTL ngẫu nhiên. Warm lại và đọc TTL.",
              note: "Cần Spring Data Redis 3.2+. Thời điểm hết hạn giờ trải ra 10 giây."
            }
          ],
          hints: [
            {
              label: "Đợt bắn không tái hiện stampede",
              body: "Kiểm tra redis-cli EXISTS products::1 in 0 và DB sleep là 300 ms. Laptop chậm có thể cần 1000 ms, vì xargs -P 50 mất thời gian để spawn."
            },
            {
              label: "Sao không dùng TTL thật dài?",
              body: "Nó làm stampede hiếm hơn, không loại bỏ, và dữ liệu cũ tồn tại lâu hơn. Không giúp gì cho penetration hay restart."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Replication lag và read-your-writes."
        },
        {
          desc: "Linearizability và nghĩa hẹp của CAP."
        },
        {
          desc: "@Cacheable, sync, CacheErrorHandler."
        },
        {
          desc: "Vì sao nhãn CAP quá thô."
        }
      ],
      qa: [
        {
          q: "Cache-aside, write-through và write-back: khi nào chọn cái nào?",
          a: "Cache-aside là mặc định: cache dùng-bỏ, nhưng race có thể để lại entry cũ tới khi hết TTL. Write-through giữ hai bên khớp nhưng ghi chậm. Write-back nhanh nhất nhưng có thể mất dữ liệu đã ack."
        },
        {
          q: "Cache stampede là gì và chặn thế nào?",
          a: "Key nóng hết hạn và nhiều request cùng rebuild. Single-flight cho một request rebuild, còn lại chờ. Cái giá: thread chờ, và lock trong process chỉ theo từng instance."
        },
        {
          q: "Giải thích cache penetration và avalanche.",
          a: "Penetration là request cho key không tồn tại; sửa bằng negative caching hoặc Bloom filter. Avalanche là nhiều key hết hạn cùng lúc; sửa bằng TTL jitter. Lock theo key không ngăn avalanche."
        },
        {
          q: "CAP và PACELC: mỗi cái bổ sung gì, kèm ví dụ ngân hàng?",
          a: "CAP: khi partition, chọn consistency (ledger từ chối) hoặc availability (catalogue trả dữ liệu cũ). PACELC thêm trường hợp bình thường: chờ replica xác nhận tốn latency. Chọn theo từng thao tác."
        },
        {
          q: "User sửa profile nhưng vẫn thấy dữ liệu cũ. Vì sao?",
          a: "Replication lag: lần đọc rơi vào replica chưa bắt kịp. Đọc ghi của chính mình từ primary, hoặc route theo replication position. Replication đồng bộ sửa được nhưng thêm write latency."
        },
        {
          q: "App crash khi Redis sập. Sai ở đâu và sửa thế nào?",
          a: "Cache đã thành hard dependency. Đăng ký CacheErrorHandler chỉ log, không rethrow, và đặt timeout Redis ngắn. DB phải chịu nổi toàn bộ tải."
        }
      ],
      checklist: [
        "Cài cache-aside và xác nhận cache hit",
        "Xác nhận fallback về DB khi Redis chết",
        "Giảm stampede còn một DB load",
        "Sửa penetration bằng negative caching",
        "Sửa avalanche bằng TTL jitter",
        "Giải thích CAP, PACELC và replica lag"
      ]
    }
  }
}
