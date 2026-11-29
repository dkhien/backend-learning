export default {
  id: "db",
  title: "Database Internals",
  desc: "Sự cố phải chữa cháy thường gặp nhất của team platform/backend: slow query, deadlock, vấn đề schema. Tuần 1–4 xây đủ độ sâu để chẩn đoán và sửa chúng một cách tự tin.",
  weeks: {
    "db-w1": {
      num: "Tuần 1",
      title: "B-tree Index & EXPLAIN ANALYZE",
      subtitle: "Postgres tìm row thế nào, và cách chứng minh",
      tagLabels: ["DB Internals", "~11 giờ"],
      ddia: {
        chapter: "Chương 3 — Storage and Retrieval",
        note: "Đọc phần B-Tree trước; nó giải thích mọi thứ bạn đo tuần này."
      },
      objectives: [
        "Giải thích B-tree tìm row trong O(log n)",
        "Đọc EXPLAIN ANALYZE: cost, time, rows, loops",
        "Đo mức tăng tốc 100 lần nhờ index đúng",
        "Nhận ra năm kiểu làm index bị bỏ qua"
      ],
      story: "Cuối tháng, màn hình sao kê mất 8 giây. Bảng tăng từ 5.000 lên 50 triệu row, và query của một account vẫn đọc mọi row. Thiếu một index là cả service trông như sập.",
      intuition: {
        analogy: "Index giống mục lục cuối sách: tra từ khóa, nhảy thẳng tới đúng trang.",
        breaks: "Mỗi lần ghi phải cập nhật mọi index. Và nếu từ xuất hiện ở hầu hết trang, đọc cả cuốn sách còn nhanh hơn."
      },
      diagram: {
        caption: "Duyệt B-tree so với sequential scan: mental model cốt lõi",
        intro: "Khi Postgres đánh giá mệnh đề WHERE trên cột có index, nó không scan mọi row mà duyệt một B-tree. Cấu trúc cây thu hẹp phạm vi tìm kiếm ở mỗi tầng, tới row cần tìm sau 3–4 lần đọc page bất kể bảng lớn cỡ nào. Dưới đây là cấu trúc bạn sẽ thấy phản ánh trong output EXPLAIN ANALYZE tuần này. Hãy so số lần đọc của index scan với sequential scan trên bảng 500 000 row."
      },
      setup: {
        desc: "Chạy database lab đã seed sẵn. Bạn dùng lại nó cho cả bốn tuần DB.",
        steps: [
          {
            text: "Khởi động Postgres và đợi seed xong:"
          },
          {
            text: "Mở SQL shell:"
          },
          {
            text: "Kiểm tra dữ liệu:"
          },
          {
            text: "Phương án dự phòng khi không có lab kit. Khởi động một container Postgres:"
          },
          {
            text: "Sau đó tạo schema và seed 500 000 row (mất khoảng 20 giây):"
          }
        ]
      },
      labs: [
        {
          title: "Quan sát sequential scan",
          goal: "Chạy ba query khi chưa có index và ghi lại thời gian gốc.",
          explore: [
            {
              text: "Chạy query này. Ghi execution time, node type và 'Rows Removed by Filter'.",
              predict: {
                ask: "500.000 row, ~50 row mỗi account, chưa có index. WHERE account_id = 42 đọc bao nhiêu row?",
                answer: "Cả 500.000. Không có index nên sequential scan đọc hết rồi bỏ gần như tất cả."
              },
              note: "Ghi lại Execution Time. Đây là mốc so sánh cho Lab 2."
            },
            {
              text: "Chạy query nhiều điều kiện. Planner chọn node type nào cho mỗi điều kiện?"
            },
            {
              text: "Chạy query join. Node nào tốn nhiều thời gian nhất?"
            },
            {
              text: "Nhìn 'Rows Removed by Filter: 499 951' ở query 1. Vì sao điều này tốn kém?"
            }
          ],
          hints: [
            {
              label: "Cách đọc output EXPLAIN ANALYZE",
              body: "Mỗi node có (cost=...) là ước tính của planner, và (actual time=... rows=... loops=...) là thực tế. 'Rows Removed by Filter' là công việc lãng phí. 'Execution Time' ở cuối là tổng."
            }
          ]
        },
        {
          title: "Thêm index và đo mức tăng tốc",
          goal: "Tạo index cho ba query, chạy lại và giải thích mỗi thay đổi của plan.",
          explore: [
            {
              text: "Tạo index trên account_id, rồi chạy lại query 1 của Lab 1.",
              note: "Node nào thay Seq Scan? Tính tỉ lệ tăng tốc."
            },
            {
              text: "Tạo composite index, chạy lại query 2, rồi đảo thứ tự cột và so sánh.",
              note: "Thứ tự nào thắng với query này, và vì sao?"
            },
            {
              text: "Tạo index trên 'amount' và chạy lại query 3. Planner có dùng không? Xem kích thước index.",
              note: "Seq Scan có thể là đúng. amount > 4000 khớp bao nhiêu phần row?"
            }
          ],
          hints: [
            {
              label: "Khi nào planner bỏ qua một index hợp lệ là đúng",
              body: "Khoảng 20% row khớp (~100.000). Dùng index nghĩa là 100.000 lần đọc page ngẫu nhiên, chậm hơn một lượt tuần tự. Thử với SET enable_seqscan = off, chỉ khi thí nghiệm."
            },
            {
              label: "Quy tắc thứ tự cột của composite index",
              body: "Index (status, created_at) sắp theo status trước, rồi tới ngày. Query chỉ lọc created_at không dùng được. Đặt cột equality trước, cột range sau."
            }
          ]
        },
        {
          title: "Năm bẫy index",
          goal: "Mỗi bẫy: xác nhận index bị bỏ qua, rồi ghi lại vì sao.",
          explore: [
            {
              text: "Bẫy 1: bọc cột trong DATE() và xác nhận index bị bỏ qua. Rồi sửa.",
              note: "Index lưu timestamp gốc, không phải DATE(...). Viết lại điều kiện trên cột trần."
            },
            {
              text: "Bẫy 2: reference_no là VARCHAR. Chạy cả hai phiên bản và so sánh plan.",
              predict: {
                ask: "reference_no là index VARCHAR. WHERE reference_no = 12345 xảy ra gì?",
                answer: "Postgres báo lỗi: operator does not exist. MySQL sẽ ép kiểu ngầm và bỏ index. Hãy bind đúng kiểu của cột."
              }
            },
            {
              text: "Bẫy 3: chạy cả hai pattern LIKE. Giải thích vì sao chỉ một cái dùng index.",
              note: "B-tree sắp từ trái sang phải nên chỉ prefix mới dùng được. Collation không phải C cần varchar_pattern_ops."
            },
            {
              text: "Bẫy 4: insert một batch lệch và để ý ước tính row sai. Rồi chạy ANALYZE.",
              note: "Statistics cũ gây plan tệ sau khi nạp nhiều dữ liệu."
            }
          ],
          hints: [
            {
              label: "Sửa bẫy DATE() trong JPA",
              body: "JPA hay sinh DATE(created_at) = :date. Tốt hơn: query theo khoảng ngày (>= start AND < end). Cách khác: expression index, nhưng thêm một index phải bảo trì."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Hướng dẫn index thực dụng nhất. Đọc Phần 1 và 2."
        },
        {
          desc: "Tài liệu chính thức. Bạn sẽ quay lại thường xuyên."
        },
        {
          desc: "Dán plan, nhận lời khuyên dễ hiểu."
        }
      ],
      qa: [
        {
          q: "B-tree index tìm một row thế nào, và vì sao nhanh trên bảng lớn?",
          a: "Cây đã sắp xếp. Postgres đi từ root, qua internal page, tới leaf, rồi theo pointer vào heap. Độ sâu tăng theo logarit. Mỗi index tốn disk và thời gian ghi."
        },
        {
          q: "Seq Scan, Index Scan, Index Only, Bitmap khác nhau thế nào?",
          a: "Seq đọc cả bảng. Index Scan lấy từng row một. Index Only bỏ qua heap nếu index đủ cột. Bitmap gom heap page cho độ chọn lọc trung bình."
        },
        {
          q: "Vì sao Postgres có thể bỏ qua một index đang tồn tại?",
          a: "Planner so sánh cost. Nếu nhiều row khớp, đọc ngẫu nhiên đắt hơn một lượt tuần tự. Hoặc index không dùng được, hoặc statistics đã cũ."
        },
        {
          q: "Chọn thứ tự cột trong composite index thế nào?",
          a: "Cột equality trước, rồi cột range hoặc sort. Query bỏ cột đầu thường không dùng tốt index. Index rộng phục vụ nhiều query hơn nhưng bảo trì đắt hơn."
        },
        {
          q: "Vì sao không index mọi cột?",
          a: "Mỗi index làm chậm ghi, tốn disk và cache, và có thể chặn heap-only update. Chỉ index cho query bạn chạy; xóa index không dùng."
        },
        {
          q: "Làm sao thêm index vào bảng production lớn một cách an toàn?",
          a: "Dùng CREATE INDEX CONCURRENTLY. Cho phép ghi nhưng chậm hơn, không chạy được trong transaction, và nếu lỗi sẽ để lại index invalid cần xóa."
        }
      ],
      checklist: [
        "Giải thích B-tree traversal và seq scan không cần ghi chú",
        "Đo được tăng tốc 100 lần từ một index",
        "Kể tên bốn loại scan node chính",
        "Giải thích vì sao Postgres bỏ qua index hợp lệ",
        "Sửa được bẫy DATE(column)"
      ]
    },
    "db-w1b": {
      num: "Tuần 1b",
      title: "Chuẩn hoá Database (Normalization)",
      subtitle: "Mỗi sự thật lưu một lần; chỉ copy có chủ đích",
      tagLabels: ["DB Design", "~6 giờ"],
      objectives: [
        "Nhận ra update, insert và delete anomaly",
        "Đưa một bảng phẳng lên 3NF",
        "Giải thích 2NF, 3NF và BCNF bằng ví dụ",
        "Denormalize có chủ đích và giữ bản copy đúng"
      ],
      story: "Support sửa email của Ann. Hôm sau một nửa hoá đơn vẫn gửi về địa chỉ cũ. Email đó nằm trong hàng nghìn row.",
      intuition: {
        analogy: "Giống danh bạ: lưu số một lần, mọi cuộc chat trỏ tới nó. Sửa một chỗ.",
        breaks: "Có bản copy là lịch sử. Hoá đơn phải giữ giá đã trả hôm đó."
      },
      terms: [
        { def: "Biết X là biết Y. Viết là X → Y." },
        { def: "Tập cột nhỏ nhất xác định đúng một row." },
        { def: "Một lần ghi làm sai, mất hoặc chặn dữ liệu." },
        { def: "Mỗi ô một giá trị. Không có danh sách." },
        { def: "Không cột nào phụ thuộc chỉ một phần của key." },
        { def: "Cột ngoài key không phụ thuộc cột ngoài key khác." },
        { def: "Mọi tập cột quyết định cột khác đều là key." },
        { def: "Bản copy có chủ đích để đọc rẻ hơn." }
      ],
      ddiaFoundations: {
        chapter: "Chương 2 — Data Models and Query Languages",
        ideas: [
          "Lưu ID thay vì copy chữ: giá trị chỉ đổi ở một chỗ.",
          "Bản copy giúp đọc nhanh, nhưng mọi nơi ghi phải giữ chúng khớp.",
          "Database không có join thì code ứng dụng phải tự join."
        ],
        read: "Quan hệ many-to-one"
      },
      setup: {
        desc: "Dùng Postgres của lab. Mọi thứ nằm trong schema norm riêng.",
        steps: [
          { text: "Khởi động database:" },
          { text: "Mở SQL shell và giữ nó mở:" }
        ]
      },
      labs: [
        {
          title: "Làm hỏng một bảng phẳng",
          goal: "Tự gây ra cả ba loại anomaly.",
          setup: {
            desc: "Một bảng chứa cả đơn hàng, sản phẩm và khách hàng."
          },
          explore: [
            {
              text: "Sửa email của Ann chỉ ở đơn 101, rồi đếm số email của Ann.",
              predict: {
                ask: "Sửa xong đơn 101, Ann có mấy email?",
                answer: "Hai. Một sự thật nằm ở ba row mà bạn chỉ sửa hai. Update anomaly."
              }
            },
            {
              text: "Thêm một sản phẩm chưa ai đặt. Đọc lỗi.",
              note: "Không có đơn, không có key, không có row. Insert anomaly."
            },
            {
              text: "Xoá đơn duy nhất của Bob, rồi tìm Bob.",
              predict: {
                ask: "Xoá đơn 102 xong, email của Bob ở đâu?",
                answer: "Không còn ở đâu. Xoá đơn hàng làm mất luôn khách hàng. Delete anomaly."
              }
            },
            {
              text: "Với mỗi cột, ghi ra cái gì quyết định nó. Cột nào chỉ cần một phần key?",
              note: "product_name chỉ cần product_id. Các cột khách hàng chỉ cần order_id."
            }
          ],
          hints: [
            {
              label: "Các dependency trong bảng này",
              body: "(order_id, product_id) quyết định qty, unit_price. product_id quyết định product_name. order_id quyết định customer_id, rồi customer_id quyết định customer_email."
            }
          ]
        },
        {
          title: "Chuẩn hoá lên 3NF",
          goal: "Tách bảng và chứng minh không mất dữ liệu.",
          explore: [
            {
              text: "Tự thiết kế bảng: mỗi determinant một bảng, có key và foreign key. Rồi so sánh."
            },
            {
              text: "Chuyển dữ liệu sang. Vì sao mọi query cần DISTINCT, trừ query cuối?",
              note: "Dữ liệu bẩn sẽ lỗi ở đây: một khách hai email làm vỡ primary key."
            },
            {
              text: "Join bốn bảng rồi trừ đi bảng phẳng. Kỳ vọng không có row nào.",
              note: "0 row: dựng lại được các row của bảng phẳng từ bốn bảng."
            },
            {
              text: "Sửa email của Ann lần nữa. Đọc số row bị đổi.",
              predict: {
                ask: "Lần này mấy row thay đổi?",
                answer: "Một. Mọi đơn đọc email qua customer_id."
              }
            },
            {
              text: "Insert một đơn cho khách hàng không tồn tại.",
              note: "Foreign key từ chối. Postgres không tự tạo index cho cột foreign key."
            }
          ],
          hints: [
            {
              label: "unit_price có trùng với price không?",
              body: "Không. price là giá hôm nay. unit_price là giá đơn này đã trả, một sự thật về dòng đơn hàng."
            }
          ]
        },
        {
          title: "Denormalize có chủ đích",
          goal: "Thêm cột total được cache và chặn nó lệch.",
          explore: [
            {
              text: "Tăng giá Pen, rồi tính đơn 101 từ order_items.",
              predict: {
                ask: "Pen tăng từ 2 lên 3. Tổng đơn 101 là bao nhiêu?",
                answer: "Vẫn 13. unit_price là giá đã trả nên lịch sử không đổi."
              }
            },
            {
              text: "Cache tổng của mỗi đơn lên orders để trang danh sách khỏi phải aggregate."
            },
            {
              text: "Đổi một số lượng, rồi so total đã cache với tổng thật.",
              predict: {
                ask: "Bạn đổi qty. orders.total có đổi theo không?",
                answer: "Không. Bản copy chỉ đổi khi có code đổi nó."
              },
              note: "Giữ query tìm lệch này: production chạy nó như job reconciliation."
            },
            {
              text: "Dùng trigger duy trì total, đổi số lượng lần nữa, rồi đọc các total.",
              note: "Row lock xếp hàng các lần ghi cùng đơn, nên không total nào tính từ dữ liệu cũ."
            }
          ],
          hints: [
            {
              label: "Vì sao lock trước khi UPDATE?",
              body: "Ở READ COMMITTED, một UPDATE phải chờ vẫn có thể cộng các item cũ. Lock trước giúp câu lệnh sau có snapshot mới."
            },
            {
              label: "Trigger hay materialized view?",
              body: "Trigger: luôn đúng, ghi chậm hơn. Materialized view: ghi rẻ, dữ liệu cũ tới lần REFRESH. Chọn theo độ trễ đọc chấp nhận được."
            }
          ]
        }
      ],
      refs: [
        { desc: "Primary key, foreign key, unique và check." },
        { desc: "Kết quả query được lưu, refresh khi cần." },
        { desc: "Normalization, join và document model." }
      ],
      qa: [
        {
          q: "Normalization là gì, để làm gì?",
          a: "Tổ chức bảng sao cho mỗi sự thật lưu một lần. Nó chặn update, insert và delete anomaly. Cái giá là nhiều join hơn khi đọc."
        },
        {
          q: "Giải thích 1NF, 2NF, 3NF trong một lượt.",
          a: "1NF: mỗi ô một giá trị. 2NF: không cột nào phụ thuộc một phần key. 3NF: cột ngoài key không phụ thuộc cột ngoài key khác."
        },
        {
          q: "BCNF khác 3NF thế nào?",
          a: "BCNF đòi mọi determinant phải là key. Với (student, course) → teacher và teacher → course, bảng đạt 3NF nhưng không đạt BCNF."
        },
        {
          q: "Khi nào bạn denormalize?",
          a: "Khi một lần đọc đã đo là quá chậm và index không đủ: total được cache, bảng báo cáo. Bạn phải lo nhất quán: trigger, cùng transaction hoặc reconciliation."
        },
        {
          q: "Lưu giá sản phẩm trên dòng đơn hàng có phải denormalization?",
          a: "Không. Nó ghi giá lúc bán, một sự thật khác với giá hôm nay. Join sang giá hiện tại sẽ viết lại lịch sử."
        },
        {
          q: "Chuẩn hoá ở OLTP và analytics khác nhau thế nào?",
          a: "OLTP thường nhắm 3NF để ghi cho đúng. Data warehouse dùng star schema với dimension table rộng: ít join hơn, nạp theo batch."
        },
        {
          q: "Schema đã chuẩn hoá có nhất thiết chậm?",
          a: "Thường là không. Join trên key có index rất rẻ. Xem EXPLAIN trước, và tự tạo index cho cột foreign key vì Postgres không tự làm."
        }
      ],
      checklist: [
        "Tái hiện đủ ba loại anomaly",
        "Liệt kê được dependency của bảng phẳng",
        "Đạt 3NF với key và foreign key",
        "Xác nhận không mất row sau khi tách",
        "Giải thích vì sao unit_price không thừa",
        "Giữ total đúng bằng trigger"
      ]
    },
    "db-w2": {
      num: "Tuần 2",
      title: "Partitioning, Trigger & Migration",
      subtitle: "Chế ngự bảng tỷ row và chứng minh ai sửa gì",
      tagLabels: ["DB Internals", "~12 giờ"],
      ddia: {
        chapter: "Chương 6 — Partitioning",
        note: "Đọc chương này để hiểu key-range vs hash partitioning và chi phí query xuyên partition."
      },
      objectives: [
        "Tạo bảng range partition theo tháng",
        "Kiểm chứng partition pruning bằng EXPLAIN",
        "Viết trigger PL/pgSQL để audit thay đổi",
        "Triển khai thay đổi schema an toàn với Liquibase"
      ],
      setup: {
        desc: "Dùng lại database Tuần 1 và starter app trong labs/starter.",
        steps: [
          {
            text: "Khởi động database:"
          },
          {
            text: "Cho Lab 3, chạy starter app:"
          }
        ]
      },
      story: "Bảng transactions có 2 tỷ row. Báo cáo tháng quét index của bảy năm, và lệnh DELETE theo retention chạy cả đêm. Rồi auditor hỏi ai đã sửa một row hồi tháng 3. Không ai biết.",
      intuition: {
        analogy: "Partitioning là tủ hồ sơ có một ngăn mỗi tháng. Audit trigger là camera trong tủ ghi lại mọi thay đổi.",
        breaks: "Tìm theo account thì phải mở mọi ngăn. Camera làm mọi lần ghi chậm hơn, và user có quyền cao có thể tắt nó."
      },
      labs: [
        {
          title: "Partition bảng transactions",
          goal: "Tạo range partition theo tháng và chứng minh pruning hoạt động.",
          setup: {
            desc: "Tạo bảng cha. Bạn tự thêm partition và index."
          },
          explore: [
            {
              text: "Đọc docs partitioning của Postgres và tạo partition theo tháng cho 2025. Upper bound là inclusive hay exclusive?",
              note: "Docs: postgresql.org/docs/current/ddl-partitioning.html. Sau hai tháng, dùng generate_series cho phần còn lại."
            },
            {
              text: "Seed dữ liệu cả 12 tháng, rồi chạy EXPLAIN. Partition nào xuất hiện trong plan?",
              note: "Partition bị prune sẽ không xuất hiện. Lúc execution bạn thấy 'Subplans Removed: N'."
            },
            {
              text: "Query chỉ theo account_id, không có partition key. So sánh plan.",
              predict: {
                ask: "Partition theo created_at, chỉ lọc account_id = 42. Quét bao nhiêu trong 12 partition?",
                answer: "Cả 12. Pruning cần filter theo partition key. Index account_id chỉ làm mỗi lần tra nhanh hơn."
              },
              note: "Thêm index phù hợp rồi chạy lại EXPLAIN."
            },
            {
              text: "Insert một row có ngày ngoài mọi partition. Lỗi gì xuất hiện, và production xử lý thế nào?"
            }
          ],
          hints: [
            {
              label: "Cú pháp partition + script tạo đủ 12",
              body: "Upper bound là exclusive. Một partition: CREATE TABLE transactions_part_2025_01 PARTITION OF transactions_part FOR VALUES FROM ('2025-01-01') TO ('2025-02-01'); Cả 12 bằng vòng lặp (xóa các partition tạo tay trước): DO $$ BEGIN FOR m IN 1..12 LOOP EXECUTE format('CREATE TABLE transactions_part_2025_%s PARTITION OF transactions_part FOR VALUES FROM (%L) TO (%L)', lpad(m::text, 2, '0'), make_date(2025, m, 1), make_date(2025, m, 1) + interval '1 month'); END LOOP; END $$;"
            },
            {
              label: "Sửa việc scan xuyên partition",
              body: "CREATE INDEX ON transactions_part(account_id); Postgres tự tạo trên mọi partition. Chạy lại EXPLAIN: bạn sẽ thấy Index Scan thay vì Seq Scan."
            }
          ]
        },
        {
          title: "Viết audit trigger",
          goal: "Ghi lại ai sửa row tài chính, khi nào, và giá trị cũ.",
          setup: {
            desc: "Tạo bảng audit mà trigger sẽ ghi vào."
          },
          explore: [
            {
              text: "Đọc docs trigger PL/pgSQL. OLD và NEW là gì? Viết trigger function và trigger.",
              note: "Docs: postgresql.org/docs/current/plpgsql-trigger.html."
            },
            {
              text: "Chạy một UPDATE và một DELETE, rồi đọc bảng audit."
            },
            {
              text: "Chỉ ghi log khi status hoặc amount đổi. Bỏ qua khi chỉ branch_id đổi."
            },
            {
              text: "Trigger cũng chạy với script và DBA. Tốt hay xấu? Khi nào Spring AOP aspect tốt hơn?"
            }
          ],
          hints: [
            {
              label: "Khung trigger function",
              body: "CREATE OR REPLACE FUNCTION audit_transactions() RETURNS TRIGGER AS $$ BEGIN IF TG_OP = 'DELETE' THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount); ELSIF TG_OP = 'UPDATE' THEN IF OLD.status != NEW.status OR OLD.amount != NEW.amount THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount, new_status, new_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount, NEW.status, NEW.amount); END IF; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql;"
            }
          ]
        },
        {
          title: "Migration với Liquibase",
          goal: "Chạy migration, thấy checksum bảo vệ, và rollback.",
          setup: {
            desc: "Starter app đã cấu hình sẵn Liquibase. Có lab kit thì bỏ qua các bước này.",
            steps: [
              {
                text: "Thêm vào pom.xml:"
              },
              {
                text: "Trỏ Liquibase tới changelog trong application.yml:"
              },
              {
                text: "Tạo thư mục:"
              }
            ]
          },
          explore: [
            {
              text: "Thêm changeSet tạo bảng trong db/changelog/changes/002-payments.yaml. Include vào file master, rồi chạy app.",
              note: "Liquibase ghi các changeSet đã chạy vào DATABASECHANGELOG. Hãy query nó."
            },
            {
              text: "Thêm changeSet thứ hai tạo index. Chạy app: chỉ cái mới được thực thi."
            },
            {
              text: "Sửa một changeSet đã chạy rồi restart. Chuyện gì xảy ra?",
              predict: {
                ask: "changeSet 002 đã chạy. Bạn sửa tên index và restart. Chuyện gì xảy ra?",
                answer: "Khởi động lỗi checksum. Lịch sử chỉ được thêm vào: hãy thêm changeSet mới."
              },
              note: "Checksum ngăn schema lệch âm thầm giữa các môi trường."
            },
            {
              text: "Rollback changeSet cuối từ labs/starter. Liquibase cần gì để làm được?",
              note: "createTable và createIndex tự rollback. SQL tùy biến cần khối rollback tường minh."
            }
          ],
          hints: [
            {
              label: "Liquibase vs Flyway",
              body: "Liquibase dùng changelog XML/YAML và có rollback sẵn. Flyway dùng file SQL thuần (V1__name.sql): đơn giản hơn nhưng không có rollback sẵn."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Tài liệu chính thức về declarative partitioning và pruning."
        },
        {
          desc: "OLD và NEW, giá trị trả về, thời điểm chạy."
        },
        {
          desc: "Key-range vs hash, secondary index."
        }
      ],
      qa: [
        {
          q: "Khi nào nên partition một bảng, khi nào không?",
          a: "Khi bảng rất lớn và query hoặc retention theo một key, thường là thời gian. Pruning bỏ qua dữ liệu và drop partition thay cho DELETE khổng lồ. Bảng nhỏ chỉ thêm overhead."
        },
        {
          q: "Range, list hay hash partitioning: chọn thế nào?",
          a: "Range hợp với thời gian và retention dễ, nhưng partition mới nhất nhận mọi lần ghi. List hợp với ít giá trị rời rạc. Hash chia đều tải nhưng chỉ prune khi so sánh bằng."
        },
        {
          q: "Bảng partition trong Postgres có những giới hạn nào?",
          a: "Primary và unique key phải chứa partition key. Không có global index. Partition phải có trước khi dữ liệu tới, hoặc dùng DEFAULT partition."
        },
        {
          q: "Trigger của database hay audit ở tầng ứng dụng?",
          a: "Trigger bắt mọi writer trong cùng transaction nhưng không biết ý đồ nghiệp vụ. Audit ở app có ngữ cảnh nhưng bỏ sót SQL trực tiếp. Hệ thống được quản lý thường dùng cả hai."
        },
        {
          q: "Vì sao không bao giờ sửa changeSet Liquibase đã áp dụng?",
          a: "Liquibase lưu checksum mỗi changeSet. Sửa sẽ fail validation và làm các môi trường lệch nhau. Hãy thêm changeSet mới."
        },
        {
          q: "Đổi tên cột mà không downtime thế nào?",
          a: "Expand and contract: thêm cột mới, ghi cả hai, backfill theo batch, chuyển đọc, rồi drop cột cũ sau. Cần vài lần deploy nhưng không gây gián đoạn."
        }
      ],
      checklist: [
        "Tạo range partition theo tháng",
        "Xác nhận pruning trong plan EXPLAIN",
        "Sửa cross-partition scan bằng index",
        "Audit trigger ghi giá trị cũ và mới",
        "Giải thích trigger vs audit ở app",
        "Apply và rollback changeSet Liquibase"
      ]
    },
    "db-w3": {
      num: "Tuần 3",
      title: "Optimizer, Statistics & Connection Pool",
      subtitle: "Vì sao query hỏng ở production và cách ngăn chặn",
      tagLabels: ["Hiệu năng DB", "~12 giờ"],
      ddia: {
        chapter: "Chương 7 — Transactions (phần MVCC)",
        note: "MVCC giải thích vì sao cần VACUUM và vì sao reader không chặn writer."
      },
      objectives: [
        "Giải thích planner dùng pg_stats để chọn plan",
        "Sửa bad plan do statistics cũ bằng ANALYZE",
        "Tái hiện cạn kiệt pool HikariCP",
        "Chọn size connection pool bằng công thức"
      ],
      diagram: {
        caption: "Cạn HikariCP pool: timeout dây chuyền trông thế nào",
        intro: "HikariCP là connection pool mặc định của Spring Boot. Nó giữ một số connection cố định tới database và phát cho thread của ứng dụng khi cần. Khi mọi connection đều bận, thread mới xếp hàng chờ tối đa connectionTimeout (mặc định 30 giây). Quá hạn đó là ăn exception. Sơ đồ dưới cho thấy pool 5 connection chịu tải từ 10 thread đồng thời: pattern bạn sẽ tái hiện và chẩn đoán trong tuần này."
      },
      setup: {
        desc: "Dùng lại database Tuần 1 và starter app trong labs/starter.",
        steps: [
          {
            text: "Khởi động database:"
          },
          {
            text: "Chạy starter app:"
          }
        ]
      },
      story: "Job đêm nạp hai triệu row. Sáng ra query 5 ms thành 40 giây. Query chậm giữ connection, pool 10 cạn, endpoint không liên quan cũng lỗi. Tăng pool lên 100 chỉ làm tệ hơn.",
      intuition: {
        analogy: "Planner là tài xế taxi dùng bản tin giao thông hôm qua. Connection pool là bãi taxi: hết xe thì khách xếp hàng.",
        breaks: "Database không quay xe giữa chừng. Và thêm taxi cũng vô ích khi đường (CPU, disk) mới là giới hạn."
      },
      labs: [
        {
          title: "Phá optimizer bằng statistics cũ",
          goal: "Làm statistics sai, xem plan tệ, rồi sửa bằng ANALYZE.",
          explore: [
            {
              text: "Đọc statistics hiện tại của các cột chính.",
              note: "n_distinct là số giá trị khác nhau planner đoán. Correlation thấp nghĩa là nhiều random I/O hơn."
            },
            {
              text: "Insert một batch lớn bị lệch, toàn account_id = 1. Planner chưa biết."
            },
            {
              text: "Xem row estimate TRƯỚC khi ANALYZE. Có chính xác không?",
              note: "Ghi lại 'rows=N'. Số thật là ~50.050."
            },
            {
              text: "Chạy ANALYZE rồi xem lại estimate. Plan có đổi không?",
              note: "Vì thế sau bulk load cần ANALYZE."
            },
            {
              text: "Tìm lần autovacuum chạy gần nhất và scale factor hiện tại.",
              note: "Analyze scale factor mặc định là 0.1. Bảng lớn nên đặt 0.01 hoặc thấp hơn."
            },
            {
              text: "Bật pg_stat_statements và tìm các query chậm nhất.",
              note: "total_exec_time là chi phí tích lũy. 10.000 lần gọi 5 ms là 50 giây mỗi phút."
            }
          ],
          hints: [
            {
              label: "Hạ scale factor",
              body: "ALTER TABLE transactions SET (autovacuum_analyze_scale_factor = 0.01); analyze khi đổi 1% thay vì 10%."
            }
          ]
        },
        {
          title: "Cạn kiệt pool HikariCP",
          goal: "Tái hiện 'Connection is not available', rồi tìm size pool đúng.",
          setup: {
            desc: "Lab kit đã có sẵn. Các bước dưới chỉ là phương án dự phòng.",
            steps: [
              {
                text: "Tạo project Spring Boot (Web, Data JPA, PostgreSQL, Actuator) hoặc thêm vào pom.xml:"
              },
              {
                text: "Cấu hình Postgres và pool HikariCP rất nhỏ trong application.yml:"
              },
              {
                text: "Thêm endpoint giữ connection 2 giây:"
              }
            ]
          },
          explore: [
            {
              text: "Chạy app và gọi /slow với 10 request đồng thời. Xem điều gì xảy ra sau request thứ ba.",
              predict: {
                ask: "Pool size 3, timeout 3 giây, mỗi request giữ 2 giây, 10 request cùng đến. Bao nhiêu lỗi?",
                answer: "4. Ba chạy ngay, ba nữa có connection ở giây 2, bốn cuối timeout ở giây 3."
              },
              note: "Tìm 'Connection is not available, request timed out after 3000ms'."
            },
            {
              text: "Khi request đang chạy, đọc metrics HikariCP từ actuator.",
              note: "'pending' khác 0 nghĩa là thread đang chờ. Hãy đặt alert cho nó."
            },
            {
              text: "Áp công thức pool_size = (cores x 2) + spindles cho 4 core. Đặt maximum-pool-size và chạy lại."
            },
            {
              text: "Đặt maximum-pool-size là 50 và lặp lại. Throughput có tăng không?"
            }
          ],
          hints: [
            {
              label: "Vì sao pool nhỏ thắng",
              body: "Mỗi connection tốn ~5-10 MB và một backend process. CPU 4 core chỉ chạy 4 việc cùng lúc; 50 thread chỉ làm thrash. 'Bạn cần hàng đợi, không phải đám đông chen lấn.' https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing"
            }
          ]
        },
        {
          title: "Vấn đề N+1",
          goal: "Thấy 101 query khi 1 query là đủ, rồi sửa.",
          setup: {
            desc: "Có lab kit thì chỉ cần bật SQL logging. Các bước dưới là dự phòng.",
            steps: [
              {
                text: "Thêm entity Account:"
              },
              {
                text: "Thêm repository và bật SQL logging:"
              },
              {
                text: "Thêm vào application.yml:"
              }
            ]
          },
          explore: [
            {
              text: "Load mọi account và đụng vào transactions của từng cái. Đếm số SQL query trong log.",
              predict: {
                ask: "100 account, relation LAZY, gọi getTransactions().size() cho từng cái. Khoảng bao nhiêu SELECT?",
                answer: "Khoảng 101: một cho account, một cho mỗi account khi collection được chạm tới. Code Java không thấy vòng lặp nào."
              },
              note: "Dùng @Transactional(readOnly = true). Số query tăng theo dữ liệu, ẩn tới khi scale."
            },
            {
              text: "Sửa bằng JOIN FETCH và so sánh SQL log.",
              note: "Một SELECT với LEFT OUTER JOIN. Đừng bao giờ load 10.000 account trong endpoint thật."
            },
            {
              text: "Đổi fetch type của @OneToMany và xem query thay đổi thế nào."
            },
            {
              text: "Thử @EntityGraph thay cho @Query JOIN FETCH. Khi nào chọn cái nào?",
              note: "@EntityGraph không cần @Query. JOIN FETCH kiểm soát tốt hơn."
            }
          ],
          hints: [
            {
              label: "Phát hiện N+1 ở production",
              body: "Trong pg_stat_statements, tìm query có tham số (WHERE id = $1) với 'calls' rất lớn và mean time thấp. Đó là dấu vân tay của N+1."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "pg_stats hoạt động ra sao và statistics target."
        },
        {
          desc: "Hướng dẫn chuẩn. Đọc trước khi đổi pool size."
        },
        {
          desc: "Nguyên nhân N+1 và mọi cách sửa trong Spring."
        }
      ],
      qa: [
        {
          q: "Planner của Postgres chọn plan thế nào, và điều gì khiến nó chọn tệ?",
          a: "Nó ước tính số row từ statistics của ANALYZE rồi chọn plan rẻ nhất. Statistics cũ hoặc lệch cho estimate sai. Sửa bằng ANALYZE hoặc hạ ngưỡng autovacuum, đổi lại tốn thêm bảo trì."
        },
        {
          q: "VACUUM và ANALYZE làm gì?",
          a: "MVCC để lại row version chết. VACUUM thu hồi chỗ trống, ANALYZE làm mới statistics. Transaction dài chặn việc dọn. VACUUM FULL thu nhỏ file nhưng khóa exclusive."
        },
        {
          q: "'Connection is not available'. Chẩn đoán thế nào?",
          a: "Xem pool metrics và pg_stat_activity. Nguyên nhân thường gặp: query chậm, remote call trong transaction, leak. Tăng pool chỉ che nguyên nhân; hãy rút ngắn thời gian giữ trước."
        },
        {
          q: "Bạn định kích thước pool HikariCP thế nào?",
          a: "Bắt đầu nhỏ: cores x 2 cộng spindles, rồi đo. Nhân với số instance app và giữ dưới max_connections. Quá nhỏ thì xếp hàng; quá lớn thì tranh chấp."
        },
        {
          q: "N+1 là gì và sửa ra sao?",
          a: "Một query cho N parent, rồi thêm một query cho mỗi parent. Sửa bằng JOIN FETCH, @EntityGraph, batch fetching hoặc DTO projection. Fetch join collection làm hỏng pagination ở DB."
        },
        {
          q: "FetchType.EAGER có sửa được N+1 không?",
          a: "Không. EAGER luôn load relation, và vẫn có thể bắn thêm select cho mỗi row. Giữ LAZY và chọn fetch plan theo từng query."
        }
      ],
      checklist: [
        "Cho thấy statistics cũ làm lệch row estimate",
        "Sửa plan bằng ANALYZE",
        "Giải thích autovacuum và table bloat",
        "Tìm query chậm nhất trong pg_stat_statements",
        "Tái hiện cạn pool và lỗi timeout",
        "Giải thích vì sao pool nhỏ thường thắng"
      ]
    },
    "db-w4": {
      num: "Tuần 4",
      title: "Locking, Deadlock & Isolation",
      subtitle: "Làm đúng tuyệt đối việc chuyển tiền đồng thời",
      tagLabels: ["DB Internals", "~13 giờ"],
      ddia: {
        chapter: "Chương 7 — Transactions (toàn bộ)",
        note: "Đọc toàn bộ Chương 7; các anomaly khớp với lab tuần này."
      },
      objectives: [
        "Tái hiện non-repeatable read rồi ngăn nó",
        "Sửa lost update bằng bốn cách",
        "Tái hiện deadlock và sửa bằng lock ordering",
        "Xây job queue với FOR UPDATE SKIP LOCKED"
      ],
      diagram: {
        caption: "Isolation level so với anomaly: mỗi level ngăn được gì",
        intro: "SQL định nghĩa bốn isolation level kiểm soát một transaction thấy được gì khi các transaction khác đang chạy đồng thời. Làm sai chỗ này trong ngân hàng nghĩa là đọc số dư cũ, thấy phantom row trong vòng retry, hoặc mất một update khi hai transaction sửa cùng bản ghi. Bảng dưới ánh xạ mỗi level với thứ nó ngăn, và hậu quả nghiệp vụ của từng lựa chọn."
      },
      story: "Ngày lương: khách có 100. Khoản thanh toán 30 và lệnh định kỳ 50 cùng đọc 100 rồi ghi lại. Số dư cuối là 50, không lỗi. Thử simulation bên dưới.",
      intuition: {
        analogy: "Mỗi transaction được phát một bản photocopy sổ cái để đọc. Ghi thì vào bản gốc, và row đang được ghi bị dán băng keo.",
        breaks: "Bản photocopy chỉ bảo vệ những gì bạn đọc. Quyết định từ nó rồi ghi vào bản gốc là ra lost update."
      },
      terms: [
        {
          term: "snapshot (MVCC)",
          def: "Một phiên bản dữ liệu đã commit mà transaction đọc. Reader không bao giờ chặn writer.",
          analogy: "Bản photocopy của sổ cái."
        },
        {
          term: "isolation level",
          def: "Mức transaction được che chắn khỏi hỗn loạn đồng thời: Read Committed, Repeatable Read, Serializable."
        },
        {
          term: "anomaly",
          def: "Kết quả không thể có nếu transaction chạy lần lượt, như lost update."
        },
        {
          term: "row lock",
          def: "Lock trên một row do UPDATE hoặc FOR UPDATE. Writer khác chờ; reader thì không.",
          analogy: "Băng keo dán lên row."
        },
        {
          term: "lost update",
          def: "Hai transaction đọc cùng giá trị; lần ghi thứ hai đè lần thứ nhất."
        },
        {
          term: "write skew",
          def: "Hai transaction đọc dữ liệu chung, ghi row khác nhau, và cùng nhau phá một quy tắc."
        },
        {
          term: "serialization failure (40001)",
          def: "SQLSTATE 40001: Postgres hủy transaction của bạn. Hãy retry cả transaction."
        },
        {
          term: "optimistic vs pessimistic locking",
          def: "Pessimistic khóa trước. Optimistic kiểm tra version lúc ghi rồi retry."
        }
      ],
      ddiaFoundations: {
        chapter: "Chương 7 — Transactions",
        ideas: [
          "Isolation cấu hình được và yếu hơn tên gọi; mặc định đánh đổi an toàn lấy throughput.",
          "Hãy hỏi code mình dính anomaly nào ở level đang dùng, không phải level nào tốt nhất.",
          "Serializable ở Postgres là optimistic, nên có transaction fail và phải retry."
        ],
        read: "Weak Isolation, Lost Update, Write Skew"
      },
      setup: {
        desc: "Dùng lại database Tuần 1. Mở hai session psql.",
        steps: [
          {
            text: "Khởi động database:"
          },
          {
            text: "Ở mỗi terminal:"
          }
        ]
      },
      labs: [
        {
          title: "Anomaly theo isolation level",
          goal: "Cho thấy non-repeatable read ở READ COMMITTED, và không có ở REPEATABLE READ.",
          setup: {
            desc: "Đảm bảo account id=1 có số dư đã biết."
          },
          explore: [
            {
              text: "Session A: bắt đầu transaction và đọc số dư. Đừng commit."
            },
            {
              text: "Session B: cập nhật số dư và commit khi A vẫn đang mở."
            },
            {
              text: "Session A: đọc lại cùng row. Bạn thấy giá trị nào?",
              predict: {
                ask: "A ở READ COMMITTED; B đã commit 99999.99. SELECT thứ hai của A trả về gì?",
                answer: "99999.99. READ COMMITTED lấy snapshot mới cho mỗi câu lệnh."
              },
              note: "Giá trị đổi giữa transaction: một non-repeatable read."
            },
            {
              text: "Lặp lại với REPEATABLE READ. Bắt đầu Session A như sau:",
              predict: {
                ask: "A giờ dùng REPEATABLE READ. SELECT thứ hai trả về gì? Còn UPDATE sau đó?",
                answer: "Vẫn 50000.00. UPDATE fail với 40001: row đã đổi sau snapshot của A."
              },
              note: "Một snapshot nhất quán cho cả transaction."
            },
            {
              text: "Viết kịch bản phantom read trên bảng transactions. Level nào ngăn được?"
            }
          ],
          hints: [
            {
              label: "Khi nào dùng REPEATABLE READ trong thực tế",
              body: "Đa số request handler là một transaction ngắn: READ COMMITTED là đủ. Dùng REPEATABLE READ khi đọc, tính toán rồi ghi, hoặc cần báo cáo nhiều query nhất quán. Đặt theo từng transaction."
            }
          ]
        },
        {
          title: "Tái hiện và sửa deadlock",
          goal: "Tạo deadlock theo ý muốn, kiểm tra nó, và sửa bằng lock ordering.",
          setup: {
            desc: "Đặt số dư đã biết cho cả hai account."
          },
          explore: [
            {
              text: "Session A: bắt đầu chuyển khoản 1 sang 2. Lock row 1, rồi tạm dừng."
            },
            {
              text: "Session B: bắt đầu chuyển khoản ngược lại. Lock row 2, rồi thử row 1.",
              predict: {
                ask: "A đang giữ lock row 1. UPDATE row 1 của B làm gì?",
                answer: "Nó chờ tới khi A commit hoặc rollback. Chỉ là chờ thường, chưa phải vòng."
              }
            },
            {
              text: "Session A: giờ lock row 2. Việc này khép kín vòng chờ.",
              predict: {
                ask: "A chờ row 2, B chờ row 1. Cái gì kết thúc việc treo?",
                answer: "Sau deadlock_timeout (1 giây) Postgres hủy một transaction với 40P01. Cái kia chạy tiếp."
              },
              note: "Đọc đầy đủ lỗi: nó nêu tên transaction và lock."
            },
            {
              text: "Khi deadlock còn treo, kiểm tra lock từ session thứ ba."
            },
            {
              text: "Sửa: cả hai session lock account_id nhỏ hơn trước. Xác nhận không còn deadlock.",
              note: "B giờ chờ A thay vì tạo thành vòng."
            }
          ],
          hints: [
            {
              label: "Xử lý deadlock trong Spring Boot",
              body: "Postgres ném 40P01; Spring map thành CannotAcquireLockException. @Retryable(maxAttempts = 3) là lưới an toàn. Lock ordering nhất quán mới là cách sửa thật."
            }
          ]
        },
        {
          title: "Lost update: bốn cách sửa",
          goal: "Tái hiện lost update, rồi sửa bốn cách và so sánh.",
          setup: {
            desc: "Thêm cột version. Chạy lại reset trước mỗi cách sửa.",
            steps: [
              {
                text: "Thêm cột version một lần:"
              },
              {
                text: "Reset trước mỗi thí nghiệm:"
              }
            ]
          },
          explore: [
            {
              text: "Tái hiện bug ở READ COMMITTED. Session A đọc số dư:",
              note: "A thấy 100 và sẽ tính 100 - 30 = 70."
            },
            {
              text: "B đọc row. Rồi A update và commit, sau đó B update và commit.",
              predict: {
                ask: "A rút 30, B rút 50 từ 100. Số dư cuối?",
                answer: "50, không phải 20. Cả hai ghi giá trị tuyệt đối; B đè A âm thầm. Lost update."
              },
              note: "Gốc rễ: read-modify-write trong application."
            },
            {
              text: "Cách 1, atomic UPDATE. Reset. A update chưa commit; B chạy câu tương tự.",
              predict: {
                ask: "A có balance = balance - 30 chưa commit. B chạy balance - 50. B sao?",
                answer: "B bị chặn, rồi đọc lại 70 đã commit và kết thúc ở 20."
              },
              note: "Rẻ nhất, nhưng chỉ cho phép tính SQL diễn đạt được."
            },
            {
              text: "Cách 2, pessimistic lock. Reset. Cả hai session lock row trước khi đọc.",
              predict: {
                ask: "SELECT FOR UPDATE của B bị chặn. Sau khi A commit, B thấy 100 hay 70?",
                answer: "70. Sau khi chờ, B nhận row đã commit mới nhất."
              },
              note: "Dùng được cho mọi logic. Giữ transaction ngắn và lock theo thứ tự."
            },
            {
              text: "Cách 3, kiểm tra version. Reset. Cả hai đọc trước; UPDATE chỉ thành công nếu version khớp.",
              note: "B nhận UPDATE 0. Rollback, đọc lại, retry. JPA @Version làm việc này."
            },
            {
              text: "Cách 4, SERIALIZABLE kèm retry. Reset, rồi bắt đầu cả hai transaction ở SERIALIZABLE.",
              predict: {
                ask: "Cùng code lỗi, cả hai SERIALIZABLE. UPDATE của B sao?",
                answer: "Lỗi 40001: could not serialize access. Rollback và chạy lại cả transaction."
              },
              note: "Chỉ SERIALIZABLE ngăn cả write skew, nếu mọi đường đều retry."
            },
            {
              text: "So sánh bốn cách trong simulation phía trên. Mỗi session chờ, fail, retry ở đâu?",
              note: "Atomic: đơn giản. FOR UPDATE: chặn. Version: retry khi hiếm. SERIALIZABLE: retry khi 40001."
            }
          ],
          hints: [
            {
              label: "Khi nào dùng cách nào?",
              body: "Ưu tiên một UPDATE có guard (WHERE status = 'PENDING'). Dùng FOR UPDATE khi xung đột thường xuyên, version column khi hiếm, SERIALIZABLE cho invariant nhiều row."
            },
            {
              label: "Retry trong Spring Boot",
              body: "Retry cả transaction, bên ngoài method @Transactional. 40001 map thành ConcurrencyFailureException; xung đột @Version thành ObjectOptimisticLockingFailureException. Giới hạn số lần, thêm back-off."
            }
          ]
        },
        {
          title: "Job queue với FOR UPDATE SKIP LOCKED",
          goal: "Cho hai worker nhận row khác nhau mà không chặn hay xử lý đôi.",
          setup: {
            desc: "Tạo bảng jobs với mười row đang chờ.",
            steps: [
              {
                text: "Tạo và seed bảng:"
              },
              {
                text: "Reset:"
              }
            ]
          },
          explore: [
            {
              text: "Cách ngây thơ: worker A nhận hai row bằng FOR UPDATE và giữ mở. Rồi worker B chạy cùng query.",
              predict: {
                ask: "A khóa job 1-2. B chạy cùng query FOR UPDATE. B làm gì?",
                answer: "Nó chờ job 1 tới khi A xong. Các worker bị tuần tự hóa."
              },
              note: "pg_stat_activity hiện wait_event_type = Lock. Rollback cả hai."
            },
            {
              text: "Thêm SKIP LOCKED. A nhận hai row và giữ mở; B xin hai row.",
              predict: {
                ask: "Cùng query với SKIP LOCKED. B trả về gì?",
                answer: "Job 3 và 4, ngay lập tức. Row bị khóa được bỏ qua, không chờ."
              },
              note: "Hai batch tách biệt, không chặn. Rollback cả hai."
            },
            {
              text: "Nhận và đánh dấu trong một câu lệnh. Chạy ở cả hai session, lần lượt.",
              note: "Đổi worker-A thành worker-B. Các row trả về không bao giờ trùng."
            },
            {
              text: "Xác nhận không job nào thuộc hai worker. Ghi nhận worker chết để lại gì.",
              note: "Worker chết để job kẹt ở RUNNING. Bước sau sửa việc này."
            },
            {
              text: "Thêm reaper đưa claim cũ về queue. Ở đây timeout là hai giây.",
              note: "Giao ít nhất một lần, nên handler phải idempotent."
            }
          ],
          hints: [
            {
              label: "Pattern này được dùng ở đâu",
              body: "Outbox poller, notification queue, scheduled-job runner, chia batch. Tránh broker khi lượng vừa phải và việc nhận phải atomic với thao tác DB khác."
            },
            {
              label: "Giới hạn của SKIP LOCKED",
              body: "SKIP LOCKED cho cái nhìn không nhất quán: ổn cho queue, sai cho query tổng quát. Index (status, id) và vacuum thường xuyên. Lượng lớn thì dùng broker thật."
            }
          ]
        }
      ],
      refs: [
        {
          desc: "Bốn level và hành vi riêng của Postgres."
        },
        {
          desc: "FOR UPDATE, NOWAIT, SKIP LOCKED."
        },
        {
          desc: "Vì sao Serializable có thể fail với 40001."
        },
        {
          desc: "Write skew và ví dụ bác sĩ trực."
        }
      ],
      qa: [
        {
          q: "Kể năm anomaly và level nào của PostgreSQL ngăn từng cái.",
          a: "<p>Dirty read: không bao giờ ở Postgres. Non-repeatable read và phantom: có thể ở Read Committed, bị ngăn ở Repeatable Read. Lost update: 40001 ở Repeatable Read. Write skew: chỉ Serializable ngăn được.</p>"
        },
        {
          q: "Một lần update số dư làm mất một lần rút đồng thời. Đưa ra bốn cách sửa và đánh đổi.",
          a: "<p>Atomic UPDATE: đơn giản, giới hạn trong một câu lệnh. FOR UPDATE: mọi logic, nhưng writer xếp hàng. Version column: không lock, retry khi xung đột. Serializable: database phát hiện, bạn retry.</p>"
        },
        {
          q: "Tránh deadlock thế nào, và PostgreSQL làm gì khi xảy ra?",
          a: "<p>Loại bỏ vòng chờ: lock theo thứ tự nhất quán và giữ transaction ngắn. Postgres hủy một nạn nhân với 40P01 sau deadlock_timeout. Retry chỉ là lưới an toàn.</p>"
        },
        {
          q: "SELECT ... FOR UPDATE SKIP LOCKED dùng để làm gì, và phải đánh đổi gì?",
          a: "<p>Cho worker lấy batch tách biệt mà không chờ. Bạn mất cái nhìn nhất quán và cần reaper cho trường hợp crash, nên giao ít nhất một lần.</p>"
        },
        {
          q: "Giải thích write skew bằng ví dụ ngân hàng và cách ngăn.",
          a: "<p>Hai account phải có tổng lớn hơn 0. Hai transaction cùng đọc 200 và rút 150 từ các row khác nhau; cả hai commit, tổng là -100. Ngăn bằng Serializable hoặc lock các row bạn đọc.</p>"
        },
        {
          q: "Vì sao chỉ retry câu lệnh 40001 bị lỗi là sai?",
          a: "<p>Serialization failure làm mọi lần đọc trước đó mất hiệu lực. Rollback và chạy lại cả transaction, bên ngoài ranh giới @Transactional, với số lần giới hạn và back-off.</p>"
        }
      ],
      checklist: [
        "Cho thấy non-repeatable read trong hai session",
        "Kể tên năm anomaly và level ngăn chúng",
        "Sửa lost update bằng bốn cách",
        "Tái hiện deadlock và sửa thứ tự lock",
        "Chạy hai worker SKIP LOCKED không nhận trùng",
        "Giải thích write skew và cách ngăn"
      ]
    }
  }
}
