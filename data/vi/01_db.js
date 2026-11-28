export default {
  id: "db",
  title: "Database Internals",
  desc: "Sự cố phải chữa cháy thường gặp nhất của team platform/backend: slow query, deadlock, vấn đề schema. Tuần 1–4 xây đủ độ sâu để chẩn đoán và sửa chúng một cách tự tin.",
  weeks: {
    "db-w1": {
      num: "Tuần 1",
      title: "B-tree Index & EXPLAIN ANALYZE",
      subtitle: "Hiểu Postgres tìm row ở mức vật lý thế nào: nền tảng của mọi việc tune query",
      tagLabels: ["DB Internals", "~11 giờ"],
      ddia: { chapter: "Chương 3 — Storage and Retrieval", note: "Đọc phần B-Tree trước khi làm lab. Nó cho bạn mental model đằng sau mọi thứ bạn sẽ đo trong tuần này." },
      objectives: [
        "Giải thích B-tree index lưu và tìm row trong O(log n) như thế nào",
        "Đọc được mọi dòng của output EXPLAIN ANALYZE: cost, actual time, rows, loops",
        "Đo được mức tăng tốc thật hơn 100× nhờ thêm đúng index",
        "Nhận ra năm pattern phổ biến âm thầm khiến index không được dùng",
        "Chọn đúng thứ tự cột cho composite index"
      ],
      story: "Cuối tháng, màn hình sao kê từng hiện tức thì khi test giờ mất 8 giây. Không ai sửa code. Bảng đã lớn từ 5 000 row lên 50 triệu, và query cho một account vẫn đọc mọi row để tìm ra 40 row. Mỗi request chiếm cứng một CPU core và một connection, request xếp hàng, và cả service trông như 'sập' chỉ vì thiếu một index.",
      intuition: {
        analogy: "Index giống bảng tra cứu cuối một cuốn sách dày. Không có nó, muốn tìm mọi chỗ nhắc tới một từ bạn phải đọc từng trang. Có nó, bạn tra từ trong danh sách đã sắp xếp rồi nhảy thẳng tới đúng trang.",
        breaks: "Sách in một lần, còn bảng thay đổi liên tục: mọi INSERT và nhiều UPDATE cũng phải cập nhật từng index, tốn thời gian ghi và dung lượng đĩa. Và nếu từ đó xuất hiện trên gần hết các trang thì nhảy qua nhảy lại còn chậm hơn đọc từ đầu tới cuối, nên planner bỏ qua index là có lý."
      },
      diagram: { caption: "Duyệt B-tree so với sequential scan: mental model cốt lõi", intro: "Khi Postgres đánh giá mệnh đề WHERE trên cột có index, nó không scan mọi row mà duyệt một B-tree. Cấu trúc cây thu hẹp phạm vi tìm kiếm ở mỗi tầng, tới row cần tìm sau 3–4 lần đọc page bất kể bảng lớn cỡ nào. Dưới đây là cấu trúc bạn sẽ thấy phản ánh trong output EXPLAIN ANALYZE tuần này. Hãy so số lần đọc của index scan với sequential scan trên bảng 500 000 row." },
      setup: {
        desc: "Khởi động database lab đã seed sẵn (10 000 account, 500 000 transaction). Bạn dùng lại nó cho cả bốn tuần DB. Chạy lệnh từ thư mục gốc của repository; trên Windows dùng .\\labs\\lab.ps1 với cùng các verb. Không có lab kit? Dùng các lệnh thủ công bên dưới.",
        steps: [
          { text: "Khởi động Postgres và đợi seed xong:" },
          { text: "Mở SQL shell:" },
          { text: "Kiểm tra dữ liệu:" },
          { text: "Phương án dự phòng khi không có lab kit. Khởi động một container Postgres:" },
          { text: "Sau đó tạo schema và seed 500 000 row (mất khoảng 20 giây):" }
        ]
      },
      labs: [
        {
          title: "Quan sát sequential scan",
          goal: "Chạy ba query khi chưa có index nào. Ghi lại chính xác thời gian thực thi: đó là số baseline để bạn vượt qua ở lab sau.",
          explore: [
            {
              text: "Chạy query này và ghi lại: execution time, loại node và 'Rows Removed by Filter'.",
              predict: { ask: "Bảng có 500 000 row, khoảng 50 row mỗi account, và không có index nào ngoài primary key. Với WHERE account_id = 42, Postgres phải đọc bao nhiêu row để trả về ~50 row đó?", answer: "Cả 500 000. Không có index trên account_id thì không có chỗ nào để nhảy tới, nên plan là sequential scan (có thể chạy song song) đọc mọi row rồi vứt gần hết. 'Rows Removed by Filter' cho thấy phần lãng phí; trong parallel plan con số này tính theo mỗi worker." },
              note: "Ghi lại Execution Time tính bằng ms. Đây là baseline cho Lab 2."
            },
            { text: "Chạy một query nhiều điều kiện. Với mỗi điều kiện, xác định planner đã chọn loại node nào." },
            { text: "Chạy một query có join. Nhìn toàn bộ plan: phần lớn thời gian thực thi nằm ở đâu?" },
            { text: "Trả lời bằng văn bản: 'Rows Removed by Filter: 499 951' cho bạn biết gì về cách database tiêu thời gian ở query 1? Vì sao việc này tốn kém?" }
          ],
          hints: [
            { label: "Cách đọc output EXPLAIN ANALYZE", body: "Mỗi node hiện hai phần. (cost=X..Y rows=N width=W) là ước lượng của planner trước khi chạy. (actual time=X..Y rows=N loops=L) là điều thật sự xảy ra. Các số quan trọng nhất: 'actual time' (mili giây), 'rows' (node này sinh ra bao nhiêu row), 'Rows Removed by Filter' (row đọc rồi bỏ = công vô ích). 'Execution Time' ở cuối là tổng thời gian thực." }
          ]
        },
        {
          title: "Thêm index và đo mức tăng tốc",
          goal: "Tạo index cho ba query ở trên, chạy lại, so sánh plan và thời gian. Hiểu vì sao mỗi plan thay đổi.",
          explore: [
            { text: "Tạo index trên account_id, rồi chạy lại query 1 của Lab 1.", note: "Node nào đã thay Seq Scan? Thời gian giảm bao nhiêu? Tính tỉ lệ tăng tốc." },
            { text: "Tạo composite index và chạy lại query 2. Sau đó thử đảo thứ tự cột và so sánh.", note: "Thứ tự cột nào cho query này chạy tốt hơn? Vì sao?" },
            { text: "Kiểm tra planner có dùng index trên 'amount' cho query 3 không, và đo kích thước index.", note: "Nếu planner chọn Seq Scan dù index tồn tại thì có thể điều đó đúng. Hãy nghĩ xem vì sao: amount > 4000 khớp bao nhiêu phần số row?" }
          ],
          hints: [
            { label: "Khi nào planner bỏ qua một index hợp lệ là đúng", body: "Postgres ước lượng chi phí index scan có thấp hơn seq scan không. Với amount > 4000, khoảng 20% row khớp (~100 000 row). Lấy 100 000 heap page rải rác qua index (random I/O) thường chậm hơn đọc tuần tự mọi page. Planner dùng tương quan giữa random_page_cost và seq_page_cost. Có thể ép dùng index bằng SET enable_seqscan = off để so sánh, nhưng chỉ khi thử nghiệm, không bao giờ ở production." },
            { label: "Quy tắc thứ tự cột của composite index", body: "Index trên (status, created_at) sắp xếp theo status trước, rồi theo ngày trong từng nhóm status. Query chỉ filter created_at hầu như không dùng index này hiệu quả được, vì không có thứ tự ngày độc lập với status. Quy tắc: đặt cột so sánh bằng trước (status = 'PENDING'), rồi tới cột theo khoảng (created_at > X). Đảo thứ tự và chạy lại EXPLAIN để thấy plan thay đổi." }
          ]
        },
        {
          title: "Bẫy index: năm pattern âm thầm làm hỏng index",
          goal: "Pattern nào cũng phổ biến trong codebase ngân hàng, nhất là khi JPA sinh SQL. Với mỗi cái: xác nhận index bị bỏ qua, rồi hiểu và viết ra vì sao.",
          explore: [
            { text: "Bẫy 1: hàm bọc cột. Xác nhận việc bọc cột trong DATE() khiến index không được dùng, rồi sửa.", note: "Vì sao DATE() làm hỏng index? Vì index lưu giá trị timestamptz gốc, không phải kết quả của DATE(). Cách sửa là viết lại điều kiện để dùng thẳng cột." },
            {
              text: "Bẫy 2: ép kiểu ngầm. reference_no là VARCHAR. Chạy cả hai phiên bản và so sánh plan.",
              predict: { ask: "reference_no là VARCHAR và có index. Với WHERE reference_no = 12345 (literal số nguyên) thì sao: index scan, sequential scan, hay một thứ khác?", answer: "Một thứ khác: PostgreSQL từ chối với lỗi 'operator does not exist: character varying = integer'. Nó không âm thầm ép kiểu cột. Một số database khác (ví dụ MySQL) có chuyển kiểu rồi bỏ qua index, còn trong Java lỗi tương tự xuất hiện khi bind số vào cột text. Luôn bind đúng kiểu của cột." }
            },
            { text: "Bẫy 3: wildcard đứng đầu. Chạy cả hai pattern LIKE và giải thích từ nguyên lý gốc vì sao một cái dùng được index còn cái kia không.", note: "B-tree lưu giá trị sắp xếp từ trái sang phải, nên prefix cho một điểm bắt đầu còn suffix thì không. Hai lưu ý với Postgres: với collation khác C (mặc định của image Docker), index thường không phục vụ được LIKE theo prefix, hãy tạo index với reference_no varchar_pattern_ops; và mọi giá trị seed đều bắt đầu bằng REF, nên dùng prefix chọn lọc như 'REF1234%' để thấy index được chọn." },
            { text: "Bẫy 4: statistics cũ. Insert một lô lớn bị lệch, quan sát ước lượng số row sai, rồi sửa.", note: "So sánh 'rows=N' trong ước lượng trước và sau ANALYZE. Ước lượng sai trước ANALYZE chính là cách plan tệ xuất hiện ở production sau các đợt load dữ liệu lớn." }
          ],
          hints: [
            { label: "Sửa bẫy DATE() trong JPA", body: "JPA/JPQL thường sinh WHERE DATE(created_at) = :date khi bạn dùng LocalDate trong query. Có hai cách sửa: (1) đổi query Java sang khoảng ngày (>= start AND < end), hoặc (2) tạo expression index trên biểu thức ngày (với timestamptz, biểu thức phải immutable, ví dụ cố định time zone). Cách 1 sạch hơn và không phải bảo trì thêm index." }
          ]
        }
      ],
      refs: [
        { desc: "Tài liệu thực hành về index tốt nhất. Đọc Part 1 (Anatomy) và Part 2 (Where Clause) trong tuần này." },
        { desc: "Hướng dẫn chính thức. Hãy bookmark, bạn sẽ quay lại liên tục." },
        { desc: "Dán output EXPLAIN vào để nhận giải thích dễ đọc kèm khuyến nghị." },
        { desc: "B-tree page giải thích lý do đằng sau mọi thí nghiệm trong lab này." }
      ],
      qa: [
        { q: "B-tree index tìm một row thế nào, và vì sao nhanh trên bảng lớn?", a: "Cây được sắp xếp; Postgres đi từ root qua các internal page tới leaf page, rồi theo con trỏ row đã lưu vào bảng (heap). Độ sâu tăng theo logarit nên hàng triệu row chỉ cần vài lần đọc page. Cái giá là thêm đĩa và thêm công khi ghi cho mỗi index." },
        { q: "Seq Scan, Index Scan, Index Only Scan và Bitmap Heap Scan khác nhau ở đâu?", a: "Seq Scan đọc cả bảng. Index Scan duyệt index và lấy từng row khớp từ heap. Index Only Scan trả lời chỉ từ index khi index chứa đủ cột cần và visibility map cho phép bỏ qua heap. Bitmap Heap Scan gom trước các vị trí khớp rồi đọc mỗi heap page một lần, là phương án trung gian khi độ chọn lọc vừa phải." },
        { q: "Vì sao Postgres có thể bỏ qua một index đang tồn tại?", a: "Planner so chi phí ước lượng. Nếu phần lớn row khớp thì nhiều lần đọc heap ngẫu nhiên đắt hơn một lượt tuần tự, nên bỏ index là đúng. Index cũng có thể không dùng được (hàm bọc cột, wildcard đứng đầu) hoặc ước lượng sai vì statistics cũ." },
        { q: "Chọn thứ tự cột trong composite index thế nào?", a: "Đặt cột filter bằng lên trước, rồi cột theo khoảng hoặc sort: (status, created_at) phục vụ tốt status = 'PENDING' AND created_at > X. Query bỏ cột đầu thường không dùng index hiệu quả được. Một index rộng phục vụ được nhiều query, nhưng to hơn và bảo trì chậm hơn." },
        { q: "Vì sao không index mọi cột?", a: "Mỗi index phải được bảo trì khi ghi, tốn đĩa và bộ nhớ cache, và có thể làm mất heap-only update rẻ khi cột có index thay đổi. Trên bảng transaction ghi nhiều, cái giá đó là thật. Hãy index cho query bạn thật sự chạy và bỏ index không dùng." },
        { q: "Làm sao thêm index vào bảng production lớn một cách an toàn?", a: "CREATE INDEX thường sẽ chặn ghi suốt thời gian build. CREATE INDEX CONCURRENTLY cho phép ghi, nhưng chậm hơn, không chạy được trong transaction block, và nếu lỗi sẽ để lại một invalid index phải drop." }
      ],
      checklist: [
        "Giải thích được duyệt B-tree so với seq scan từ trí nhớ, không cần ghi chú",
        "Đo được mức tăng tốc hơn 100× chỉ từ một index chọn đúng",
        "Nhận diện được các loại node EXPLAIN chính: Seq Scan, Index Scan, Index Only Scan, Bitmap Heap Scan",
        "Tìm được trường hợp Postgres bỏ qua index hợp lệ một cách đúng đắn và giải thích được vì sao",
        "Chứng minh DATE(column) làm mất tác dụng index và viết lại cách sửa",
        "Giải thích từ nguyên lý gốc vì sao wildcard đứng đầu không dùng được B-tree"
      ]
    },

    "db-w2": {
      num: "Tuần 2",
      title: "Partitioning, Thiết kế DB & Trigger",
      subtitle: "Xử lý bảng transaction hàng tỉ row và yêu cầu audit của ngân hàng",
      tagLabels: ["DB Internals", "~12 giờ"],
      ddia: { chapter: "Chương 6 — Partitioning", note: "Đọc cả chương. Kleppmann giải thích partitioning theo key range so với hash, chiến lược secondary index và chi phí query xuyên partition rõ hơn phần lớn tài liệu chính thức." },
      objectives: [
        "Thiết kế và tạo bảng range-partitioned với partition theo tháng",
        "Xác minh partition pruning bằng EXPLAIN: xác nhận partition nào được bỏ qua",
        "Viết audit trigger bằng PL/pgSQL ghi lại UPDATE và DELETE kèm giá trị cũ và mới",
        "Giải thích khi nào dùng trigger của DB, khi nào dùng logic audit ở tầng ứng dụng",
        "Hiểu ba chiến lược partitioning và đánh đổi của chúng"
      ],
      setup: {
        desc: "Dùng database của Tuần 1. Starter app trong labs/starter đã cấu hình sẵn Liquibase và datasource. Không có lab kit? Dùng lệnh thủ công của Tuần 1 và phần setup thủ công trong Lab 3.",
        steps: [
          { text: "Khởi động database:" },
          { text: "Cho Lab 3, chạy starter app:" }
        ]
      },
      story: "Bảng transaction giữ bảy năm dữ liệu: 2 tỉ row. Báo cáo tháng chỉ lọc một tháng nhưng phải lê qua các index phủ cả bảy năm, còn việc xóa dữ liệu quá hạn lưu trữ chạy suốt đêm, làm bảng phình to và làm chậm thanh toán. Rồi auditor hỏi ai đã đổi một transaction từ FAILED sang COMPLETED hồi tháng 3 năm ngoái, và không ai trả lời được: ứng dụng chỉ log việc nó làm, không log việc một script hay một người làm trực tiếp.",
      intuition: {
        analogy: "Partitioning là tủ hồ sơ mỗi tháng một ngăn kéo. Muốn tìm tháng 4 bạn mở một ngăn, muốn bỏ dữ liệu cũ bạn nhấc cả ngăn ra thay vì rút từng tờ. Audit trigger là camera đặt trong tủ, ghi lại mọi thay đổi, dù ai làm.",
        breaks: "Tủ chỉ giúp ích khi bạn biết tháng. Tìm theo số account thì phải mở mọi ngăn. Camera cũng không miễn phí và không toàn năng: nó thêm việc cho mọi lần ghi, và người đủ quyền có thể tắt nó."
      },
      labs: [
        {
          title: "Thiết kế bảng transaction có partition",
          goal: "Tạo bảng range-partitioned với partition theo tháng. Mục tiêu là hiểu vì sao cú pháp được cấu trúc như vậy: vừa làm vừa tra tài liệu Postgres thay vì chép đáp án sẵn.",
          setup: { desc: "Tạo bảng cha để partition. Việc của bạn là tạo các partition theo tháng và index." },
          explore: [
            { text: "Tra tài liệu partitioning của Postgres và tạo partition theo tháng cho tháng 1–12/2025. Cú pháp nào khai báo một bảng là partition của bảng khác? Upper bound nghĩa là gì: inclusive hay exclusive?", note: "Tài liệu Postgres: https://www.postgresql.org/docs/current/ddl-partitioning.html, xem phần Declarative Partitioning. Mẹo: khi đã hiểu pattern từ hai tháng đầu, dùng generate_series hoặc vòng lặp để tạo phần còn lại thay vì gõ 12 câu giống nhau." },
            { text: "Seed dữ liệu trải đều 12 tháng, rồi chạy EXPLAIN để xác minh partition pruning đang diễn ra.", note: "Khi pruning hoạt động, plan chỉ liệt kê transactions_part_2025_04; các partition khác không xuất hiện (nếu pruning diễn ra lúc execution bạn sẽ thấy 'Subplans Removed: N'). Nếu cả 12 được liệt kê, kiểm tra mệnh đề WHERE và bound của partition." },
            {
              text: "Giờ query mà không có partition key và quan sát khác biệt.",
              predict: { ask: "Bảng partition theo created_at. Bạn chỉ filter account_id = 42. Postgres scan bao nhiêu trong 12 partition?", answer: "Cả 12. Pruning chỉ hoạt động khi mệnh đề WHERE ràng buộc partition key. Index trên account_id làm việc tra ở mỗi partition rẻ đi, nhưng vẫn là 12 lần tra, và chi phí đó tăng theo số partition." },
              note: "Có phải mọi partition đều bị scan? Điều này nói gì về các index bạn cần trên bảng partition? Sửa rồi chạy lại."
            },
            { text: "Insert một row có ngày nằm ngoài mọi bound và quan sát. Postgres báo lỗi gì? Ở production bạn xử lý chuyện này thế nào?" }
          ],
          hints: [
            { label: "Cú pháp partition + script tạo đủ 12", body: "Một partition: CREATE TABLE transactions_part_2025_01 PARTITION OF transactions_part FOR VALUES FROM ('2025-01-01') TO ('2025-02-01'); upper bound là exclusive. Để tạo đủ 12 sau khi đã hiểu pattern (drop những cái bạn tạo tay trước): DO $$ BEGIN FOR m IN 1..12 LOOP EXECUTE format('CREATE TABLE transactions_part_2025_%s PARTITION OF transactions_part FOR VALUES FROM (%L) TO (%L)', lpad(m::text, 2, '0'), make_date(2025, m, 1), make_date(2025, m, 1) + interval '1 month'); END LOOP; END $$;" },
            { label: "Sửa việc scan xuyên partition", body: "CREATE INDEX ON transactions_part(account_id); Postgres tự tạo index này trên mọi partition. Chạy lại EXPLAIN. Giờ bạn sẽ thấy Index Scan trên từng partition thay vì Seq Scan trên tất cả." }
          ]
        },
        {
          title: "Viết audit trigger cho ngân hàng",
          goal: "Cơ quan quản lý yêu cầu mọi sửa đổi trên bản ghi tài chính phải được log: ai đổi, lúc nào, giá trị cũ là gì. Tự thiết kế và xây từ đầu.",
          setup: { desc: "Tạo bảng audit bóng mà trigger sẽ ghi vào." },
          explore: [
            { text: "Tìm hiểu trigger function PL/pgSQL trong tài liệu Postgres. Cần hiểu: OLD và NEW là gì? Khi nào NEW là null? AFTER trigger nên return gì? Sau đó viết trigger function và định nghĩa trigger.", note: "Tài liệu: https://www.postgresql.org/docs/current/plpgsql-trigger.html, xem 'Overview of Trigger Behavior' và các record variable OLD/NEW." },
            { text: "Test trigger bằng cách chạy UPDATE và DELETE, rồi kiểm tra bảng audit." },
            { text: "Cải tiến trigger để chỉ log khi status hoặc amount thật sự đổi, bỏ qua nếu chỉ branch_id đổi. Trong PL/pgSQL so sánh OLD và NEW có điều kiện thế nào (kể cả khi giá trị là NULL)?" },
            { text: "Trả lời câu hỏi thiết kế: trigger này chạy cho mọi ứng dụng đụng vào bảng, gồm migration script, query tay của DBA và service Spring Boot của bạn. Vậy là tốt hay xấu? Khi nào bạn thích một AOP aspect trong Spring hơn?" }
          ],
          hints: [
            { label: "Khung trigger function, mở khi đã sẵn sàng", body: "CREATE OR REPLACE FUNCTION audit_transactions() RETURNS TRIGGER AS $$ BEGIN IF TG_OP = 'DELETE' THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount); ELSIF TG_OP = 'UPDATE' THEN IF OLD.status != NEW.status OR OLD.amount != NEW.amount THEN INSERT INTO transactions_audit(txn_id, operation, old_status, old_amount, new_status, new_amount) VALUES (OLD.id, TG_OP, OLD.status, OLD.amount, NEW.status, NEW.amount); END IF; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql;" }
          ]
        },
        {
          title: "Database migration với Liquibase",
          goal: "Mọi thay đổi schema trong hệ thống ngân hàng production đều đi qua công cụ migration, không bao giờ ALTER TABLE trực tiếp. Backbase dùng Liquibase. Hiểu mô hình changelog, chạy migration và rollback an toàn.",
          setup: {
            desc: "Với lab kit, labs/starter đã có dependency, application.yml và thư mục db/changelog: bỏ qua các bước này. Thêm mỗi changeSet mới thành một file trong db/changelog/changes/ và include nó từ db.changelog-master.yaml. Các bước thủ công bên dưới là phương án dự phòng cho app Spring Boot tối giản của riêng bạn.",
            steps: [
              { text: "Thêm vào pom.xml:" },
              { text: "Khai báo cho Liquibase vị trí changelog trong application.yml:" },
              { text: "Tạo cấu trúc thư mục:" }
            ]
          },
          explore: [
            { text: "Viết một changeSet tạo một bảng đơn giản. Trong labs/starter, đặt nó vào file mới db/changelog/changes/002-payments.yaml và include file đó từ db.changelog-master.yaml (không có kit thì viết thẳng vào file master). Khởi động app và xem log.", note: "Khi khởi động, Liquibase chạy mọi changeSet chưa được ghi trong bảng DATABASECHANGELOG. Kiểm tra: SELECT * FROM databasechangelog;" },
            { text: "Thêm changeSet thứ hai tạo index. Chạy app: chỉ changeSet mới được thực thi." },
            {
              text: "Sửa một changeSet đã chạy rồi thử khởi động app. Chuyện gì xảy ra và vì sao Liquibase ngăn lại?",
              predict: { ask: "changeSet 002 đã chạy. Bạn đổi tên index trong nó rồi restart. Liquibase áp dụng phiên bản mới, lờ thay đổi đi, hay báo lỗi?", answer: "Nó fail lúc khởi động với lỗi checksum validation, nên ứng dụng không start. Lịch sử là append-only: muốn thay đổi gì thì thêm changeSet mới." },
              note: "Liquibase lưu checksum của từng changeSet. Nếu nội dung đổi, checksum không còn khớp và Liquibase báo lỗi thay vì âm thầm áp dụng một migration khác. Nhờ vậy tránh được schema drift giữa các môi trường."
            },
            { text: "Rollback 1 changeSet cuối. Liquibase cần gì để hỗ trợ rollback?", note: "Chạy lệnh này từ labs/starter, nơi Maven plugin đã được cấu hình. Liquibase tự sinh rollback cho createTable (DROP TABLE) và createIndex (DROP INDEX). Với SQL tùy ý bạn phải viết khối rollback tường minh. Quy tắc: luôn test rollback trước khi deploy lên production." }
          ],
          hints: [
            { label: "Liquibase vs Flyway", body: "Cả hai đều giải bài toán schema migration. Liquibase dùng changelog XML/YAML và hỗ trợ rollback tường minh, được Backbase dùng. Flyway dùng file SQL thuần (V1__name.sql), setup đơn giản hơn nhưng bản miễn phí không có rollback. Backbase chọn Liquibase vì khả năng rollback và hỗ trợ nhiều định dạng." }
          ]
        }
      ],
      refs: [
        { desc: "Hướng dẫn chính thức. Gồm declarative partitioning, pruning và các cạm bẫy từ Postgres 10+." },
        { desc: "Record variable OLD và NEW, giá trị return, điều kiện WHEN, thời điểm chạy." },
        { desc: "Partitioning theo key range so với hash, chiến lược secondary index, query xuyên partition." }
      ],
      qa: [
        { q: "Khi nào nên partition một bảng, khi nào không?", a: "Partition khi bảng rất lớn và phần lớn query hoặc thao tác retention bám theo một key, thường là thời gian: pruning bỏ qua dữ liệu, còn drop hoặc detach partition thay cho một DELETE khổng lồ. Đừng partition bảng cỡ vừa hoặc bảng bị query theo nhiều key không liên quan: bạn thêm overhead planning và vận hành, query còn có thể chậm hơn." },
        { q: "Range, list hay hash partitioning: chọn thế nào?", a: "Range hợp với thời gian hoặc key có thứ tự và làm retention dễ, nhưng partition mới nhất gánh toàn bộ write. List hợp với tập giá trị rời rạc nhỏ như region. Hash rải tải đều nhưng chỉ prune được với phép bằng và không có cách dễ để bỏ dữ liệu cũ." },
        { q: "Bảng partition trong Postgres có những giới hạn nào?", a: "Primary key hay unique constraint phải chứa partition key, nên không thể ép unique toàn cục chỉ trên id. Không có global index: index trên bảng cha thành mỗi partition một index. Partition phải được tạo trước (hoặc giữ DEFAULT partition, thứ làm việc thêm partition mới phức tạp hơn)." },
        { q: "Trigger của database hay audit ở tầng ứng dụng?", a: "Trigger bắt được mọi nguồn ghi, kể cả script và SQL tay, trong cùng transaction, nhưng biết rất ít về user nghiệp vụ hay ý định, và giấu logic khỏi code ứng dụng. Audit ở ứng dụng giàu ngữ cảnh nhưng bỏ sót mọi thứ đi vòng qua app. Hệ thống chịu quản lý thường dùng cả hai, truyền user vào database session." },
        { q: "Vì sao không bao giờ sửa changeSet Liquibase đã áp dụng?", a: "Liquibase lưu checksum cho từng changeSet; sửa nó làm validation fail, và nếu không thì môi trường đã chạy sẽ khác môi trường mới. Hãy thêm changeSet mới. Cái giá là lịch sử cứ dài ra, thỉnh thoảng bạn phải baseline." },
        { q: "Đổi tên cột mà không downtime thế nào?", a: "Expand and contract: thêm cột mới, ghi cả hai (ứng dụng hoặc trigger), backfill theo lô, chuyển đọc sang cột mới, rồi drop cột cũ ở release sau. Tốn nhiều lần deploy, nhưng phiên bản app cũ và mới chạy song song được." }
      ],
      checklist: [
        "Tạo được bảng range-partitioned với partition theo tháng",
        "Xác minh partition pruning: plan chỉ liệt kê các partition trong khoảng",
        "Tìm ra vấn đề scan xuyên partition và đặt index cho nó (Postgres tạo mỗi partition một local index)",
        "Audit trigger log UPDATE và DELETE với đúng giá trị cũ và mới",
        "Thêm logging có điều kiện: bỏ qua audit khi chỉ các cột không quan trọng thay đổi",
        "Giải thích được khi nào dùng trigger DB, khi nào audit ở tầng ứng dụng",
        "Tạo changelog Liquibase cho việc tạo bảng và index, xác minh trong DATABASECHANGELOG",
        "Hiểu vì sao Liquibase ngăn sửa changeSet sau khi đã chạy"
      ]
    },

    "db-w3": {
      num: "Tuần 3",
      title: "Query Optimizer, Statistics & Connection Pool",
      subtitle: "Vì sao query trở nên tệ ở production, và cách phòng ngừa",
      tagLabels: ["Hiệu năng DB", "~12 giờ"],
      ddia: { chapter: "Chương 7 — Transactions (phần MVCC)", note: "MVCC giải thích vì sao cần VACUUM và Postgres xử lý đọc đồng thời mà không chặn writer thế nào: liên quan trực tiếp tới phần statistics và locking của tuần này." },
      objectives: [
        "Giải thích query planner dùng pg_stats để chọn plan thế nào",
        "Tái hiện plan tệ do statistics cũ, rồi sửa bằng ANALYZE",
        "Hiểu VACUUM làm gì và vì sao bảng phình to khi thiếu nó",
        "Cấu hình HikariCP và tái hiện cạn connection pool",
        "Áp dụng đúng công thức tính kích thước pool cho một service ngân hàng"
      ],
      diagram: { caption: "Cạn HikariCP pool: timeout dây chuyền trông thế nào", intro: "HikariCP là connection pool mặc định của Spring Boot. Nó giữ một số connection cố định tới database và phát cho thread của ứng dụng khi cần. Khi mọi connection đều bận, thread mới xếp hàng chờ tối đa connectionTimeout (mặc định 30 giây). Quá hạn đó là ăn exception. Sơ đồ dưới cho thấy pool 5 connection chịu tải từ 10 thread đồng thời: pattern bạn sẽ tái hiện và chẩn đoán trong tuần này." },
      setup: {
        desc: "Dùng database của Tuần 1 và starter app (labs/starter), đã có sẵn entity, pool 3 connection và endpoint /slow. Không có lab kit? Dùng phần setup thủ công trong từng lab.",
        steps: [
          { text: "Khởi động database:" },
          { text: "Chạy starter app:" }
        ]
      },
      story: "Một job đêm bulk load hai triệu row. Sáng hôm sau, query vốn mất 5 ms giờ mất 40 giây, vì planner vẫn tin vào phân bố dữ liệu cũ. Những query chậm giữ chặt connection, pool 10 connection cạn, và các endpoint chẳng liên quan bắt đầu lỗi 'Connection is not available'. Cách chữa đầu tiên của team là tăng pool lên 100, và database càng chậm hơn.",
      intuition: {
        analogy: "Planner là tài xế taxi chọn đường theo bản tin giao thông hôm qua; bản tin cũ thì đường chọn có thể rất tệ. Connection pool là bến taxi: số xe cố định, khi xe đi hết thì khách xếp hàng và cuối cùng bỏ cuộc.",
        breaks: "Tài xế thấy kẹt xe thì quay đầu; database nói chung giữ nguyên plan đã chọn cho lần thực thi đó. Và thêm taxi không giúp gì khi chính con đường (CPU, đĩa) là giới hạn: thêm connection chỉ thêm kẹt xe."
      },
      labs: [
        {
          title: "Phá optimizer bằng statistics cũ",
          goal: "Planner quyết định dựa trên statistics của bảng chứ không phải dữ liệu hiện tại. Làm statistics sai, quan sát plan tệ sinh ra, rồi sửa. Đây đúng là chuyện xảy ra sau các đợt bulk load lớn ở production.",
          explore: [
            { text: "Trước hết, đọc statistics hiện tại của các cột quan trọng.", note: "n_distinct = số giá trị khác nhau mà planner tin là có. correlation = dữ liệu được sắp vật lý tới mức nào (1.0 = sắp hoàn hảo, 0 = ngẫu nhiên). Correlation thấp nghĩa là index scan cần nhiều random I/O hơn." },
            { text: "Insert một lô lớn bị lệch: mọi row đều account_id = 1. Việc này làm statistics sai mà planner không hề biết." },
            { text: "Kiểm tra ước lượng số row của planner TRƯỚC khi chạy ANALYZE. Nó có chính xác không?", note: "Ghi lại ước lượng 'rows=N'. Số thật giờ khoảng 50 050 nhưng statistics vẫn phản ánh phân bố cũ." },
            { text: "Chạy ANALYZE rồi kiểm tra ước lượng lần nữa. Plan có đổi không?", note: "So ước lượng mới với số row thật. Đây là lý do ANALYZE quan trọng sau bulk load ở production, và vì sao nên hạ autovacuum_analyze_scale_factor cho bảng lớn, hoạt động nhiều." },
            { text: "Kiểm tra autovacuum chạy trên bảng lần cuối khi nào, và xem scale factor hiện tại.", note: "autovacuum_analyze_scale_factor mặc định là 0.1 (10%). Với bảng 500k row, phải đổi khoảng 50k row thì auto-analyze mới chạy. Với bảng ngân hàng ghi nhiều, đặt 0.01 hoặc thấp hơn ở mức bảng." },
            { text: "Bật pg_stat_statements và tìm các query chậm nhất: đây là phiên bản production của EXPLAIN.", note: "Ở production bạn không thể tái hiện mọi query chậm trên máy mình. pg_stat_statements cho biết query nào thật sự gây hại trên toàn bộ traffic: total_exec_time là chi phí cộng dồn, mean_exec_time là chi phí mỗi lần gọi. Query được gọi 10 000 lần mỗi phút, trung bình 5ms, tốn 50 giây thời gian DB mỗi phút." }
          ],
          hints: [
            { label: "Hạ scale factor cho bảng hoạt động nhiều", body: "ALTER TABLE transactions SET (autovacuum_analyze_scale_factor = 0.01); kích hoạt analyze sau khi 1% thay đổi (5 000 row với bảng 500k). Nhạy hơn nhiều so với mặc định." }
          ]
        },
        {
          title: "Cạn HikariCP connection pool",
          goal: "Cạn pool là một trong những sự cố production phổ biến nhất của app ngân hàng dùng Spring Boot. Trông như lỗi database nhưng thật ra là lỗi cấu hình. Tái hiện, quan sát lỗi, rồi hiểu kích thước pool đúng.",
          setup: {
            desc: "Với lab kit, bỏ qua các bước này: labs/starter đã có sẵn. Đừng dán SlowController vào starter vì /slow đã tồn tại và mapping thứ hai sẽ làm app không start. Các bước bên dưới là phương án dự phòng cho app của riêng bạn.",
            steps: [
              { text: "Tạo project Spring Boot mới trên start.spring.io với các dependency: Spring Web, Spring Data JPA, PostgreSQL Driver, Spring Boot Actuator. Hoặc tự thêm vào pom.xml:" },
              { text: "application.yml: cấu hình kết nối Postgres và HikariCP với pool cố tình rất nhỏ cho lab này:" },
              { text: "Thêm endpoint chậm giữ một DB connection trong 2 giây:" }
            ]
          },
          explore: [
            {
              text: "Khởi động app, rồi bắn 10 request đồng thời vào endpoint /slow. Xem chuyện gì xảy ra sau request thứ 3.",
              predict: { ask: "Pool 3, connection-timeout 3 s, mỗi request giữ connection 2 s, 10 request tới cùng lúc. Bao nhiêu request lỗi?", answer: "4. Ba request chạy ngay; tới giây thứ 2 chúng nhả connection và 3 request đang chờ nhận được (vẫn trong hạn 3 s). 4 request cuối vẫn đang chờ ở giây thứ 3 và timeout. Vậy 6 thành công, 4 lỗi." },
              note: "Bạn sẽ thấy 'BankingPool - Connection is not available, request timed out after 3000ms' trong log (tiền tố là tên pool). 3 request chạy cùng lúc, 3 request nữa lấy được connection sau khoảng 2 giây, 4 request còn lại timeout ở giây thứ 3."
            },
            { text: "Trong lúc request đang chạy, xem metric HikariCP qua actuator.", note: "Giá trị 'pending' khác 0 nghĩa là đang có thread chờ connection. Ở production, alert khi metric này > 1 là cảnh báo sớm tốt trước khi timeout lan dây chuyền." },
            { text: "Đọc bài về kích thước pool của HikariCP (link ở References). Áp dụng công thức: pool_size = (core_count × 2) + effective_spindle_count. Với server 4 core dùng SSD, kích thước khuyến nghị là bao nhiêu? Đổi maximum-pool-size sang giá trị đó và chạy lại load test." },
            { text: "Thử đặt maximum-pool-size là 50 và lặp lại load test. Throughput có tốt hơn không? Tìm hiểu vì sao pool quá lớn thực ra có thể hại hiệu năng phía Postgres." }
          ],
          hints: [
            { label: "Vì sao pool nhỏ thường thắng pool lớn", body: "Mỗi connection Postgres tốn cỡ vài MB bộ nhớ server và một backend process. Với hàng trăm connection, Postgres mất đáng kể thời gian quản lý chúng. Quan trọng hơn: CPU 4 core chỉ chạy được 4 việc cùng lúc. 50 thread tranh 4 core làm scheduler quay cuồng, overhead context switch ăn hết phần lợi. Wiki HikariCP nói: bạn muốn một hàng đợi, không phải một đám đông tranh giành. Đọc: https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing" }
          ]
        },
        {
          title: "Vấn đề N+1: bug ORM phổ biến nhất",
          goal: "N+1 xảy ra khi code load N entity rồi bắn thêm 1 query cho mỗi entity để load quan hệ. Kết quả: 101 query thay vì 1. Codebase JPA nào cũng có. Học cách nhìn ra, đo và sửa nó.",
          setup: {
            desc: "Với lab kit, entity và repository đã có: chỉ cần đặt show-sql: true và org.hibernate.SQL: DEBUG trong phần db của labs/starter/src/main/resources/application.yml. Account.transactions đã được map; findAllWithTransactions() là phần bạn tự viết. Các bước bên dưới là phương án dự phòng.",
            steps: [
              { text: "Thêm entity Account (trong banking-app của Lab 2):" },
              { text: "Thêm repository và bật SQL logging trong application.yml:" },
              { text: "Thêm vào application.yml:" }
            ]
          },
          explore: [
            {
              text: "Viết service load account và truy cập transaction của từng cái. Chạy và đếm số câu SQL trong log.",
              predict: { ask: "Bạn load 100 account bằng một lời gọi repository, rồi gọi getTransactions().size() trên từng cái. Quan hệ là LAZY. Khoảng bao nhiêu câu SELECT chạm vào database?", answer: "Khoảng 101: một cho danh sách account, rồi mỗi account một câu khi collection lazy của nó được chạm lần đầu (dùng Page còn thêm một câu count). Trong code Java chẳng có gì trông giống vòng lặp query, nên nó lọt qua review." },
              note: "Gọi từ method có @Transactional(readOnly = true). Page giới hạn 100 account (seed có 10 000). Với 100 account: 1 query load account + 100 query load transaction của từng account = 101 query, cộng một câu count cho Page. Đó là N+1. Số query tăng theo dữ liệu: vô hình cho tới khi scale."
            },
            { text: "Sửa bằng JOIN FETCH và so sánh SQL log.", note: "Giờ chỉ 1 query (trên bộ seed đầy đủ nó load cả 10 000 account cùng transaction, nên sẽ rất nặng và đừng bao giờ làm vậy trong endpoint thật). Xem SQL log: một câu SELECT với LEFT OUTER JOIN thay vì 101 câu rời." },
            { text: "Hiểu fetch type. Đổi annotation @OneToMany và quan sát hành vi query thay đổi thế nào." },
            { text: "Thử @EntityGraph như phương án gọn hơn @Query JOIN FETCH. Khi nào bạn chọn cái nào?", note: "@EntityGraph hoạt động với cách đặt tên method của Spring Data (không cần @Query). JOIN FETCH cho bạn kiểm soát nhiều hơn với điều kiện phức tạp. Cả hai đều sinh SQL JOIN: kiểm chứng trong log." }
          ],
          hints: [
            { label: "Phát hiện N+1 ở production", body: "Trong pg_stat_statements: tìm query có tham số (WHERE id = $1) có 'calls' rất cao và 'mean_exec_time' thấp. Query gọi 10 000 lần, trung bình 2ms = 20 giây thời gian DB. Dấu hiệu đó (calls cao, mỗi lần rẻ, tổng cao) là vân tay của N+1 ở production." }
          ]
        }
      ],
      refs: [
        { desc: "pg_stats hoạt động ra sao và cách tăng statistics target để ước lượng tốt hơn." },
        { desc: "Tài liệu chuẩn về kích thước pool. Đọc trước khi đụng vào maximum-pool-size ở production." },
        { desc: "Đi qua chi tiết nguyên nhân N+1 và mọi cách sửa trong Spring." },
        { desc: "Công cụ phân tích plan EXPLAIN trực quan: dán output để có bản phân tích dễ đọc." }
      ],
      qa: [
        { q: "Planner của Postgres chọn plan thế nào, và điều gì khiến nó chọn tệ?", a: "Nó ước lượng số row từ statistics do ANALYZE thu thập, rồi chọn plan rẻ nhất theo mô hình chi phí. Statistics cũ sau bulk load, giá trị lệch hoặc cột tương quan nhau cho ước lượng sai và chọn join hoặc scan tệ. Cách chữa là ANALYZE, hạ ngưỡng autovacuum theo bảng hoặc extended statistics, đổi lại thêm chi phí bảo trì." },
        { q: "VACUUM và ANALYZE làm gì?", a: "Với MVCC, update và delete để lại phiên bản row đã chết; VACUUM giúp tái sử dụng chỗ đó và bảo trì visibility map, ANALYZE làm mới statistics cho planner. Autovacuum làm cả hai, nhưng transaction chạy lâu chặn việc dọn và bảng phình ra. VACUUM FULL trả dung lượng cho OS nhưng giữ exclusive lock." },
        { q: "Service báo 'Connection is not available'. Bạn chẩn đoán thế nào?", a: "Xem metric của pool (active, pending) và những kẻ đang giữ connection làm gì trong pg_stat_activity. Nguyên nhân thường là query chậm, transaction chứa lời gọi remote, rò connection, hoặc pool quá nhỏ so với tải thật. Tăng pool che mất nguyên nhân và có thể đẩy database quá tải; hãy giảm thời gian giữ trước." },
        { q: "Bạn định kích thước pool HikariCP thế nào?", a: "Bắt đầu nhỏ: heuristic của wiki là số core x 2 + effective spindle tính cho database server, rồi đo. Nhớ nhân với số instance ứng dụng và giữ dưới max_connections. Quá nhỏ thì xếp hàng trong app; quá lớn thì tranh chấp và tốn bộ nhớ ở database." },
        { q: "N+1 là gì và sửa ra sao?", a: "Một query load N cha, rồi mỗi cha thêm một query load quan hệ. Sửa bằng JOIN FETCH hoặc @EntityGraph, batch fetching, hoặc DTO projection. Join fetch một collection làm nhân số row và phá phân trang phía database, nên với danh sách phân trang thì batch fetching hoặc query thứ hai theo id thường tốt hơn." },
        { q: "FetchType.EAGER có sửa được N+1 không?", a: "Không. EAGER load quan hệ dù bạn cần hay không, và với JPQL hay derived query Hibernate vẫn có thể bắn thêm select cho từng row. Giữ quan hệ LAZY và chọn fetch plan theo từng query; cái giá là thêm chút code cho mỗi use case." }
      ],
      checklist: [
        "Chứng minh statistics cũ gây ước lượng số row sai (ước lượng và thực tế chênh 10× trở lên)",
        "Sửa ước lượng sai bằng ANALYZE và xác nhận plan đã đổi",
        "Giải thích được autovacuum làm gì và vì sao bảng phình khi thiếu nó",
        "Dùng pg_stat_statements để tìm query chậm nhất theo tổng thời gian",
        "Tái hiện cạn HikariCP pool và quan sát đúng lỗi timeout",
        "Áp dụng công thức kích thước pool và giải thích được vì sao pool nhỏ thường thắng pool lớn"
      ]
    },

    "db-w4": {
      num: "Tuần 4",
      title: "Locking, Deadlock & Isolation Level",
      subtitle: "Tuần database quan trọng nhất: giao dịch tài chính phụ thuộc vào việc làm đúng chỗ này",
      tagLabels: ["DB Internals", "~13 giờ"],
      ddia: { chapter: "Chương 7 — Transactions (toàn bộ)", note: "Đây là chương DDIA quan trọng nhất cho vai trò của bạn. Isolation level yếu, dirty read, non-repeatable read, write skew. Ví dụ ngân hàng trong lab này song song trực tiếp với ví dụ của Kleppmann. Đọc hết Chương 7 trong tuần này." },
      objectives: [
        "Tái hiện non-repeatable read ở Read Committed và xác nhận Repeatable Read ngăn được",
        "Giải thích năm anomaly (dirty read, non-repeatable read, phantom, lost update, write skew) và level nào của PostgreSQL ngăn từng cái",
        "Tái hiện lost update bằng hai session và sửa theo bốn cách: atomic UPDATE, SELECT FOR UPDATE, cột version, SERIALIZABLE có retry khi gặp 40001",
        "Chọn giữa chiến lược blocking, retry và optimistic theo mức contention và biện minh được đánh đổi",
        "Tái hiện deadlock một cách chắc chắn, phát hiện bằng pg_locks và pg_stat_activity, sửa bằng thứ tự lock nhất quán",
        "Xây job queue trong đó hai worker nhận row mà không chặn nhau và không xử lý trùng, bằng FOR UPDATE SKIP LOCKED"
      ],
      diagram: { caption: "Isolation level so với anomaly: mỗi level ngăn được gì", intro: "SQL định nghĩa bốn isolation level kiểm soát một transaction thấy được gì khi các transaction khác đang chạy đồng thời. Làm sai chỗ này trong ngân hàng nghĩa là đọc số dư cũ, thấy phantom row trong vòng retry, hoặc mất một update khi hai transaction sửa cùng bản ghi. Bảng dưới ánh xạ mỗi level với thứ nó ngăn, và hậu quả nghiệp vụ của từng lựa chọn." },
      story: `<p>Ngày lương, 09:00. Một khách có <strong>100</strong> trong account. Hai request đến cách nhau vài mili giây: thanh toán thẻ 30 và lệnh chuyển định kỳ 50. Mỗi handler làm việc hiển nhiên: <code>SELECT balance</code>, trừ trong Java, <code>UPDATE balance = :new</code>. Cả hai đọc được 100. Một bên ghi 70, bên kia ghi 50. Số dư cuối là <strong>50</strong>: 80 đã rời account nhưng chỉ 50 được ghi nhận. Không exception, không dòng log, không test nào fail, vì từng request riêng lẻ đều đúng.</p>
<p>Cặp request thứ hai còn tệ hơn. Một khách có hai account và quy tắc là <span class="term" data-def="Write skew: hai transaction cùng kiểm tra một điều kiện trên một tập row, rồi mỗi bên ghi một row khác nhau; cả hai lần kiểm tra đều đúng lúc thực hiện nhưng kết hợp lại thì phá quy tắc.">tổng số dư</span> của chúng không được âm. Cả hai request kiểm tra tổng (200), cả hai rút 150 từ hai account khác nhau, cả hai commit. Tổng số dư: -100. Row khác nhau nên không row lock nào va chạm.</p>
<p>Những bug này chỉ xuất hiện khi có concurrency, unit test không tái hiện được, và chúng làm mất tiền. Tuần này bạn học chính xác database hứa gì khi các transaction chồng lên nhau, và bạn phải tự bổ sung gì.</p>`,
      intuition: {
        analogy: `Hãy coi database là cuốn sổ cái trong văn phòng dùng chung. Khi bắt đầu transaction, bạn được phát một <strong>bản photocopy</strong> của sổ để đọc, trong khi mọi người vẫn viết vào bản gốc. <em>Read Committed</em> nghĩa là trước mỗi câu hỏi bạn nhận một bản photocopy mới. <em>Repeatable Read</em> nghĩa là một bản duy nhất cho cả transaction. Việc ghi luôn vào bản gốc, và dòng mà người khác đang viết bị dán băng keo cho tới khi họ xong (row lock).`,
        breaks: `Bản photocopy chỉ bảo vệ những gì bạn <em>đọc</em>. Nếu bạn quyết định dựa trên bản sao rồi ghi vào bản gốc thì bản gốc có thể đã đi tiếp, đó chính là lost update. Hai người sửa hai dòng khác nhau không bao giờ chạm cùng miếng băng keo, nên write skew lọt qua. Và Serializable không phải "bản photocopy to hơn": PostgreSQL theo dõi transaction nào đã đọc thứ transaction khác ghi, và hủy một bên khi sự kết hợp đó không thể xảy ra nếu chạy lần lượt.`
      },
      terms: [
        { term: "snapshot (MVCC)", def: "PostgreSQL giữ nhiều phiên bản của một row (multi-version concurrency control). Snapshot là tập phiên bản đã commit tại một thời điểm; một statement hoặc transaction đọc từ một snapshot, nên reader không bao giờ chặn writer.", analogy: "Bản photocopy của sổ cái." },
        { term: "isolation level", def: "Thiết lập cho biết transaction được bảo vệ khỏi bao nhiêu rắc rối của concurrency: Read Committed (snapshot mới mỗi statement), Repeatable Read (một snapshot mỗi transaction), Serializable (như thể các transaction chạy lần lượt).", analogy: "Bạn làm mới bản photocopy thường xuyên cỡ nào, và văn phòng có kiểm tra xung đột không." },
        { term: "anomaly", def: "Một kết quả không thể xảy ra nếu các transaction chạy hoàn toàn lần lượt: dirty read, non-repeatable read, phantom, lost update, write skew." },
        { term: "row lock", def: "Lock trên một row do UPDATE, DELETE hoặc SELECT ... FOR UPDATE giữ. Writer khác của row đó phải chờ tới khi người giữ commit hoặc rollback; đọc thường thì không chờ.", analogy: "Băng keo dán lên dòng trong sổ gốc." },
        { term: "lost update", def: "Hai transaction đọc cùng một giá trị, cùng tính giá trị mới từ nó, và lần ghi thứ hai âm thầm đè lần đầu. Nguyên nhân là read-modify-write làm ở ứng dụng." },
        { term: "write skew", def: "Hai transaction đọc dữ liệu chồng nhau rồi ghi các row khác nhau; mỗi bên riêng lẻ giữ đúng quy tắc nhưng cùng nhau thì phá. Snapshot isolation (Repeatable Read) cho phép nó; Serializable thì không." },
        { term: "serialization failure (40001)", def: "SQLSTATE 40001: PostgreSQL hủy transaction của bạn vì hoàn tất nó sẽ phá isolation level bạn yêu cầu. SQL của bạn không sai; phản ứng đúng là retry cả transaction." },
        { term: "optimistic vs pessimistic locking", def: "Pessimistic: lấy lock trước (SELECT ... FOR UPDATE) và bắt người khác chờ. Optimistic: không lock, kiểm tra lúc ghi rằng chưa có gì đổi (cột version) và retry nếu đã đổi." }
      ],
      ddiaFoundations: {
        chapter: "Chương 7 — Transactions",
        ideas: [
          "ACID là một tập lời hứa thuộc về những chủ khác nhau. Atomicity (tất cả hoặc không gì khi lỗi) và durability là việc của database. Isolation (transaction đồng thời cư xử như chạy tuần tự) cấu hình được và thường yếu hơn cái tên gợi ý. Consistency (quy tắc nghiệp vụ được giữ) là trách nhiệm của ứng dụng: database chỉ ép được những quy tắc bạn khai báo thành constraint.",
          "Phần lớn database mặc định ở level yếu hơn serializable vì isolation mạnh tốn throughput. Mỗi level được định nghĩa bởi những race condition nó còn cho phép, nên câu hỏi hữu ích không phải 'level nào tốt nhất' mà là 'code của tôi có thể dính anomaly nào ở level đang chạy'.",
          "Snapshot isolation được xây trên việc giữ nhiều phiên bản của mỗi row: mỗi transaction đọc một snapshot nhất quán trong khi writer tạo phiên bản mới, nên đọc và ghi không chặn nhau. Repeatable Read của PostgreSQL chính là mô hình này, và đó cũng là lý do nó che luôn phantom row.",
          "Lost update là một chu trình read-modify-write bị hỏng. Cách chữa: để database tính toán một cách atomic, lock row trước khi đọc, compare-and-set bằng version, hoặc dùng isolation level phát hiện xung đột và abort một bên.",
          "Write skew và phantom là một kiểu lỗi khác: quyết định dựa trên một tiền đề (một tổng, một số đếm, 'có người đang trực') mà transaction khác làm sai đi bằng cách ghi các row khác. Row lock trên row bạn ghi không giúp được, nên cần serializable hoặc phải lock cả những row bạn chỉ đọc.",
          "Có ba cách đạt serializability thật: chạy transaction đúng lần lượt từng cái, two-phase locking (reader và writer chặn nhau), hoặc serializable snapshot isolation (optimistic, phát hiện phụ thuộc đọc/ghi nguy hiểm lúc commit). PostgreSQL dùng cách thứ ba, nên transaction serializable có thể fail và phải được retry."
        ],
        read: "Weak Isolation Levels, Preventing Lost Updates, Write Skew và Phantoms, Serializability"
      },
      setup: {
        desc: "Dùng database của Tuần 1. Mở hai terminal, mỗi cái một session psql. Không có lab kit? Chạy docker exec -it pg-lab psql -U postgres ở mỗi terminal.",
        steps: [
          { text: "Khởi động database:" },
          { text: "Ở mỗi terminal:" }
        ]
      },
      labs: [
        {
          title: "Chứng minh các anomaly theo isolation level",
          goal: "Mở hai session psql riêng (hoặc hai tab DBeaver, mỗi tab một connection). Làm đúng từng bước: thứ tự giữa hai session là quan trọng.",
          setup: { desc: "Đảm bảo account id=1 có số dư đã biết." },
          explore: [
            { text: "Session A: bắt đầu transaction và đọc số dư. CHƯA commit." },
            { text: "Session B: update và commit trong khi transaction của Session A vẫn mở." },
            {
              text: "Session A: đọc lại đúng row đó mà không đóng transaction. Bạn thấy giá trị nào?",
              predict: { ask: "Session A ở READ COMMITTED và Session B đã commit 99999.99. SELECT lần hai của A trả về giá trị nào, 50000.00 hay 99999.99?", answer: "99999.99. Ở READ COMMITTED mỗi statement lấy snapshot mới, nên nó thấy mọi thứ đã commit trước khi statement đó bắt đầu." },
              note: "Ở READ COMMITTED (mặc định của Postgres): bạn thấy 99999.99, giá trị đã đổi ngay trong transaction của bạn. Đó là non-repeatable read. Nó là rủi ro với các thao tác ngân hàng nhiều bước."
            },
            {
              text: "Lặp lại thí nghiệm với isolation REPEATABLE READ. Bắt đầu Session A bằng đoạn này:",
              predict: { ask: "Thí nghiệm như cũ nhưng Session A dùng REPEATABLE READ. SELECT lần hai của A trả gì, và nếu sau đó A thử UPDATE row đó thì sao?", answer: "A vẫn thấy 50000.00 vì snapshot được cố định từ query đầu tiên. UPDATE row đó sẽ fail với 40001 (could not serialize access due to concurrent update), vì row đã đổi sau snapshot của A." },
              note: "Ở REPEATABLE READ: lần đọc thứ hai vẫn trả 50000.00. Transaction thấy một snapshot nhất quán từ lúc bắt đầu. Đây là hành vi đúng cho một lần kiểm tra số dư nhiều bước."
            },
            { text: "Tìm hiểu: phantom read là gì? Viết một kịch bản trên bảng transactions có thể xảy ra phantom read. Isolation level nào ngăn được?" }
          ],
          hints: [
            { label: "Khi nào dùng REPEATABLE READ trong thực tế", body: "Phần lớn handler HTTP là một transaction ngắn đọc dữ liệu một lần: READ COMMITTED là đủ. Dùng REPEATABLE READ một cách tường minh khi: (1) bạn đọc một giá trị, tính toán, rồi ghi dựa trên kết quả trong cùng transaction, (2) cần báo cáo nhất quán qua nhiều query. Với thao tác tài chính quan trọng: đặt isolation level tường minh cho từng transaction thay vì đổi mặc định của server." }
          ]
        },
        {
          title: "Tái hiện, phát hiện và sửa deadlock",
          goal: "Lab quan trọng nhất của module database. Deadlock trong luồng thanh toán là có thật và xảy ra ở production. Làm đúng từng bước: thời điểm giữa hai session là quan trọng.",
          setup: { desc: "Đặt số dư đã biết cho cả hai account." },
          explore: [
            { text: "Session A: bắt đầu chuyển tiền từ account 1 sang account 2. Lock row 1, rồi DỪNG trước khi lock row 2." },
            {
              text: "Session B: bắt đầu một lệnh chuyển ngược chiều. Lock row 2, rồi thử lock row 1.",
              predict: { ask: "Session A đang giữ lock trên row 1. UPDATE thứ hai của Session B (trên row 1) sẽ làm gì?", answer: "Nó chờ. B không fail và không thấy thay đổi chưa commit của A; nó chỉ bị chặn tới khi A commit hoặc rollback. Chưa có gì sai, vì đây là chờ thường chứ chưa phải vòng." }
            },
            {
              text: "Session A: giờ thử lock row 2. Thao tác này tạo ra vòng chờ.",
              predict: { ask: "A giữ row 1 và chờ row 2; B giữ row 2 và chờ row 1. Hai session treo bao lâu, và cái gì kết thúc nó?", answer: "Không treo mãi. PostgreSQL kiểm tra vòng sau deadlock_timeout (mặc định 1 giây), chọn một transaction làm nạn nhân và abort với SQLSTATE 40P01. Bên còn lại chạy tiếp." },
              note: "Một session nhận ERROR: deadlock detected. Đọc toàn bộ thông báo lỗi: nó cho biết transaction nào liên quan và giữ lock gì."
            },
            { text: "Khi deadlock đang treo (trong bước 3, trước khi Postgres giải quyết), xem trạng thái lock ở session thứ ba." },
            { text: "Thiết kế cách sửa: lock theo thứ tự nhất quán. Viết lại lệnh chuyển để cả hai session luôn lock account_id nhỏ hơn trước. Xác nhận không còn deadlock.", note: "Chạy hai lệnh chuyển cạnh tranh cùng lúc. Với thứ tự nhất quán, Session B chờ Session A thay vì tạo vòng. Không còn deadlock." }
          ],
          hints: [
            { label: "Xử lý deadlock trong Spring Boot", body: "Postgres ném mã lỗi 40P01 (deadlock_detected). Spring dịch nó thành một exception con của ConcurrencyFailureException (ví dụ CannotAcquireLockException). Bạn có thể retry bằng @Retryable với maxAttempts = 3. Nhưng cách sửa tốt hơn là lock theo thứ tự nhất quán, khi đó deadlock không xảy ra ngay từ đầu. Retry là lưới an toàn, không thay thế được việc lock đúng." }
          ]
        },
        {
          title: "Lost update: bốn cách sửa",
          goal: "Tái hiện lost update bằng hai session psql, rồi sửa theo bốn cách (atomic UPDATE, SELECT FOR UPDATE, cột version, SERIALIZABLE có retry) và so sánh hành vi của từng cách khi có contention.",
          setup: {
            desc: "Dùng bảng accounts của Tuần 1. Thêm cột version và đặt account 1 về trạng thái đã biết. Chạy lại câu reset trước mỗi cách sửa.",
            steps: [
              { text: "Thêm cột version một lần:" },
              { text: "Reset trước mỗi thí nghiệm:" }
            ]
          },
          explore: [
            { text: "Tái hiện bug. Cả hai session chạy ở READ COMMITTED mặc định và đọc số dư trước. Session A:", note: "A thấy 100 và sẽ rút 30 (ứng dụng tính 100 - 30 = 70)." },
            {
              text: "Session B đọc cùng row, rồi cả hai ghi giá trị mình tính. Chạy SELECT của B trước, rồi UPDATE và COMMIT của A, rồi UPDATE và COMMIT của B.",
              predict: { ask: "A rút 30 và B rút 50 từ số dư 100. Số dư cuối là bao nhiêu?", answer: "50, không phải 20. Cả hai đọc 100 và ghi giá trị tuyệt đối. Lần ghi của B thay thế của A mà không có lỗi nào, nên lần rút của A bị mất. Đó là lost update." },
              note: "Gốc rễ là read-modify-write ở ứng dụng: giá trị 50 được tính từ một lần đọc đã cũ vào lúc nó được ghi."
            },
            {
              text: "Cách sửa 1, atomic UPDATE. Reset, rồi để database tính toán. A update nhưng chưa commit; B chạy câu cùng loại và bị chặn.",
              predict: { ask: "A có một UPDATE ... balance = balance - 30 chưa commit. B chạy balance = balance - 50 trên cùng row. B ra sao, và số dư cuối sau khi A commit là bao nhiêu?", answer: "B bị chặn bởi row lock của A. Khi A commit, B đánh giá lại mệnh đề WHERE trên row đã commit mới (70), trừ 50 và ra 20. Ứng dụng không hề giữ giá trị cũ nào." },
              note: "Số dư cuối 20. UPDATE 0 nghĩa là không đủ tiền. Cách rẻ nhất, nhưng chỉ dùng được khi giá trị mới là hàm của giá trị cũ mà SQL diễn đạt được."
            },
            {
              text: "Cách sửa 2, pessimistic lock. Reset. Cả hai session lock row trước khi đọc. B chờ ở SELECT chứ không phải ở UPDATE.",
              predict: { ask: "SELECT ... FOR UPDATE của B bị chặn khi A giữ lock. Sau khi A commit, B nhận số dư nào: 100 hay 70?", answer: "70. Sau khi chờ, B nhận phiên bản commit mới nhất của row, không phải bản cũ, nên phép tính bắt đầu từ sự thật." },
              note: "Dùng được cho mọi phép tính, kể cả thứ SQL không diễn đạt được. Cái giá: writer khác xếp hàng sau lock suốt transaction, nên giữ nó ngắn và lock row theo thứ tự nhất quán (Lab 2)."
            },
            { text: "Cách sửa 3, optimistic bằng version. Reset. Không ai lock; UPDATE chỉ thành công nếu version vẫn là giá trị bạn đã đọc. Đọc row ở cả hai session trước.", note: "UPDATE của B báo UPDATE 0: version giờ là 2. Ứng dụng phải coi 0 row là xung đột, ROLLBACK, đọc lại và retry. JPA @Version làm việc này cho bạn. Không lock nào bị giữ trong lúc user 'suy nghĩ', nhưng khi contention cao thì nhiều lần thử fail rồi retry." },
            {
              text: "Cách sửa 4, SERIALIZABLE có retry. Reset, rồi lặp lại đoạn read-modify-write lỗi ban đầu nhưng bắt đầu cả hai transaction ở SERIALIZABLE.",
              predict: { ask: "Code y như bản lỗi nhưng cả hai session dùng ISOLATION LEVEL SERIALIZABLE. UPDATE của B ra sao?", answer: "B fail với ERROR 40001: could not serialize access due to concurrent update. Database không cho B đè lên row đã đổi sau snapshot của nó; ứng dụng phải rollback và chạy lại cả transaction." },
              note: "REPEATABLE READ cũng báo lỗi này cho pattern này. SERIALIZABLE còn chặn thêm write skew, nhưng chỉ khi mọi đường code có thể fail với 40001 đều retry."
            },
            { text: "So sánh bốn cách và quyết định. Mở simulation isolation-timeline ở trên, chọn Lost update, thử từng cách ở từng level. Ghi lại cho mỗi trường hợp: session chờ ở đâu, fail ở đâu, và ứng dụng phải làm gì.", note: "Atomic UPDATE: không chờ gì ngoài row lock, không cần retry, giới hạn ở phép tính đơn giản. FOR UPDATE: có chờ (blocking), không retry, có nguy cơ deadlock và giữ lock lâu. Cột version: không chờ, retry khi xung đột, tốt nhất khi xung đột hiếm. SERIALIZABLE: đọc không phải chờ, retry khi 40001, là lựa chọn duy nhất bao luôn write skew." }
          ],
          hints: [
            { label: "Khi nào dùng cách nào?", body: "Bắt đầu từ cách đơn giản nhất phù hợp: nếu thay đổi là phép tính hoặc chuyển trạng thái, viết thành một UPDATE có điều kiện bảo vệ trong WHERE (UPDATE ... SET status = 'PAID' WHERE id = :id AND status = 'PENDING'). Nếu bắt buộc phải đọc, quyết định trong code rồi ghi lại, thì dùng FOR UPDATE khi xung đột thường xuyên và transaction ngắn, dùng cột version khi xung đột hiếm hoặc 'thời gian suy nghĩ' dài (user sửa form). Dùng SERIALIZABLE khi invariant trải trên nhiều row và bạn chấp nhận vòng retry." },
            { label: "Retry trong Spring Boot", body: "Retry phải bọc cả transaction, không phải một statement bên trong, nên đặt retry (ví dụ @Retryable) trên method nằm ngoài ranh giới @Transactional và làm cho method transactional an toàn khi chạy lại. 40001 được dịch thành một subtype của ConcurrencyFailureException; xung đột JPA @Version hiện ra là ObjectOptimisticLockingFailureException. Giới hạn số lần thử và thêm back-off ngẫu nhiên nhỏ." }
          ]
        },
        {
          title: "Job queue với FOR UPDATE SKIP LOCKED",
          goal: "Cho hai worker cùng nhận row từ một bảng mà không chờ nhau và không xử lý một row hai lần. Đây là lõi của outbox poller và job queue dựa trên database.",
          setup: {
            desc: "Tạo bảng jobs nhỏ với mười row đang chờ. Chạy lại reset trước các thí nghiệm khi được nhắc.",
            steps: [
              { text: "Tạo và seed bảng:" },
              { text: "Reset:" }
            ]
          },
          explore: [
            {
              text: "Bắt đầu bằng cách ngây thơ. Worker A nhận hai row bằng FOR UPDATE thường và giữ transaction mở. Sau đó worker B chạy cùng query.",
              predict: { ask: "Worker A đang giữ lock trên job 1 và 2 trong transaction mở. Worker B chạy cùng SELECT ... LIMIT 2 FOR UPDATE. B nhận job 3 và 4, kết quả rỗng, hay phải chờ?", answer: "Nó chờ. B scan theo thứ tự id, gặp job 1 đang bị A lock và bị chặn tới khi A commit hoặc rollback. Các worker thực tế bị tuần tự hóa, và khi A nhả, B thậm chí có thể nhận đúng các job đó nếu A không đánh dấu đã nhận." },
              note: "Xem pg_stat_activity: B có wait_event_type = Lock. Giờ ROLLBACK ở A, để B trả kết quả, rồi ROLLBACK ở B."
            },
            {
              text: "Thêm SKIP LOCKED. Lặp lại thí nghiệm: A nhận hai row và để mở, B xin hai row.",
              predict: { ask: "Vẫn hai worker đó, nhưng query kết thúc bằng FOR UPDATE SKIP LOCKED. B trả về gì, và mất bao lâu?", answer: "Job 3 và 4, ngay lập tức. SKIP LOCKED khiến scan lặng lẽ đi qua các row đang bị transaction khác lock thay vì chờ." },
              note: "Hai lô tách rời, không blocking. Rollback cả hai session trước bước tiếp theo."
            },
            { text: "Nhận và đánh dấu trong một statement để việc nhận được bền vững. Chạy ở cả hai session, lần lượt (mỗi bên ở chế độ autocommit).", note: "Đổi worker-A thành worker-B ở session thứ hai. Các row RETURNING không bao giờ trùng. Lock chỉ sống trong statement; cột status mới là thứ bảo vệ row sau đó." },
            { text: "Xác minh không job nào bị giao cho hai worker, rồi xem một worker crash để lại gì: một job kẹt ở RUNNING.", note: "Mỗi id chỉ xuất hiện dưới đúng một worker. Nếu worker-A chết lúc này, ba job của nó sẽ kẹt ở RUNNING mãi; bước sau xử lý việc đó." },
            { text: "Thêm reaper trả các claim quá hạn về queue. Ở production timeout tính bằng phút; ở đây ta chờ hai giây.", note: "Cách này cho xử lý at-least-once: một worker chậm (chưa chết) vẫn có thể làm xong job đã được đưa lại vào queue, nên handler phải idempotent." }
          ],
          hints: [
            { label: "Pattern này được dùng ở đâu", body: "Outbox poller (đọc event chưa gửi rồi publish), queue gửi email/thông báo, runner cho scheduled job, chia batch cho nhiều worker. Nó tránh phải dựng broker riêng khi khối lượng vừa phải và bạn muốn việc nhận job atomic cùng các thao tác database khác." },
            { label: "Giới hạn của SKIP LOCKED", body: "Tài liệu PostgreSQL nói SKIP LOCKED cho một góc nhìn không nhất quán về bảng: ổn với bảng kiểu queue, sai với query thông thường. Không đảm bảo thứ tự chặt giữa các worker, và bảng queue nóng cần index trên (status, id) cùng vacuum đều đặn vì update liên tục. Nếu cần throughput vượt xa khả năng một bảng hoặc fan-out tới nhiều consumer, hãy dùng broker thật (Kafka, RabbitMQ). NOWAIT là lựa chọn anh em: báo lỗi thay vì chờ." }
          ]
        }
      ],
      refs: [
        { desc: "Cả bốn level với hành vi riêng của Postgres. Lưu ý: trong Postgres, Read Uncommitted cư xử như Read Committed." },
        { desc: "SELECT FOR UPDATE, FOR SHARE, NOWAIT, SKIP LOCKED. SKIP LOCKED là pattern then chốt cho job queue ngân hàng." },
        { desc: "Vì sao reader không chặn writer: nhiều phiên bản row và snapshot." },
        { desc: "PostgreSQL hiện thực Serializable thế nào và vì sao bạn phải retry khi gặp 40001." },
        { desc: "Record lock, gap lock và next-key lock; đọc để thấy Repeatable Read của InnoDB khác PostgreSQL thế nào." },
        { desc: "Write skew và anomaly serialization. Ví dụ bác sĩ trực song song trực tiếp với việc kiểm tra số dư ngân hàng." }
      ],
      qa: [
        { q: "PostgreSQL mặc định Read Committed còn MySQL InnoDB là Repeatable Read. Thực tế khác nhau ở đâu?", a: `<p>Read Committed của PostgreSQL lấy snapshot mới cho mỗi statement. Repeatable Read của InnoDB giữ một snapshot cho đọc thường (consistent read), nhưng locking read và ghi (UPDATE, DELETE, SELECT ... FOR UPDATE) làm việc trên dữ liệu commit mới nhất và lấy next-key lock (record lock cộng gap lock) chặn insert vào khoảng đã scan. Vậy InnoDB dùng lock để chặn phantom cho locking read, đổi lại blocking nhiều hơn và deadlock do gap lock, và UPDATE sau một commit đồng thời cứ chạy tiếp trên row mới. Repeatable Read của PostgreSQL là snapshot isolation thuần và ném 40001 khi bạn update row đã đổi sau snapshot. Cùng tên, khác bảo đảm: đừng bao giờ mang giả định về isolation từ engine này sang engine kia.</p>` },
        { q: "Kể năm anomaly và level nào của PostgreSQL ngăn từng cái.", a: `<p>Dirty read (thấy dữ liệu chưa commit): không bao giờ xảy ra trong PostgreSQL vì Read Uncommitted cư xử như Read Committed. Non-repeatable read và phantom: có thể ở Read Committed, bị ngăn ở Repeatable Read (snapshot của PostgreSQL chặt hơn chuẩn SQL) và Serializable. Lost update: có thể ở Read Committed trừ khi dùng atomic update, lock hoặc version; ở Repeatable Read và Serializable writer thứ hai nhận 40001. Write skew: được phép ở Repeatable Read, chỉ Serializable ngăn được (hoặc lock các row bạn đọc).</p>` },
        { q: "Một lần update số dư làm mất một lần rút đồng thời. Đưa ra bốn cách sửa và đánh đổi.", a: `<p>(1) Atomic UPDATE (<code>SET balance = balance - x WHERE ... AND balance >= x</code>): đơn giản nhất, không retry, nhưng giới hạn trong những gì một statement diễn đạt được. (2) <code>SELECT ... FOR UPDATE</code>: pessimistic, dùng được cho mọi logic, nhưng writer xếp hàng và transaction dài dễ sinh deadlock. (3) Cột version: optimistic, không lock trong lúc suy nghĩ, nhưng xung đột tốn một lần retry nên hợp với contention thấp. (4) Repeatable Read hoặc Serializable có retry khi 40001: database phát hiện xung đột, bạn trả giá bằng vòng retry, và Serializable bao luôn write skew.</p>` },
        { q: "Vì sao unique index ngăn được row trùng từ hai INSERT đồng thời ngay cả ở Read Committed?", a: `<p>Tính duy nhất được kiểm tra trên index, không phải trên snapshot của bạn. Khi người insert thứ hai thấy một entry của transaction chưa kết thúc, nó chờ transaction đó: nếu commit thì insert thứ hai fail với unique violation (23505); nếu rollback thì insert thứ hai chạy tiếp. Điều này đúng ở mọi isolation level, nên 'SELECT kiểm tra rồi INSERT' bị race còn constraint UNIQUE thì không. Dùng <code>INSERT ... ON CONFLICT DO NOTHING</code> khi trùng là kết quả có thể lường trước.</p>` },
        { q: "Tránh deadlock thế nào, và PostgreSQL làm gì khi xảy ra?", a: `<p>Deadlock cần một vòng chờ, nên hãy phá vòng: luôn lấy lock theo cùng thứ tự (ví dụ <code>SELECT ... WHERE id IN (...) ORDER BY id FOR UPDATE</code> trước khi update), giữ transaction ngắn, và lock mọi thứ cần ngay từ đầu. PostgreSQL phát hiện vòng sau <code>deadlock_timeout</code> (mặc định 1 giây), abort một transaction với 40P01 và cho bên kia chạy tiếp. Retry khi 40P01 là lưới an toàn, không phải thiết kế.</p>` },
        { q: "SELECT ... FOR UPDATE SKIP LOCKED dùng để làm gì, và phải đánh đổi gì?", a: `<p>Nó cho nhiều worker lấy các lô tách rời từ bảng kiểu queue mà không chờ nhau: row bị transaction khác lock được bỏ qua thay vì chặn. Đây là nền của outbox poller và job queue trên DB. Bạn mất: góc nhìn nhất quán về bảng (worker có thể thấy tập con khác nhau nên thứ tự giữa các worker không chặt), và cần cột status cùng reaper cho worker crash, nên delivery là at-least-once và handler phải idempotent.</p>` },
        { q: "Optimistic hay pessimistic locking: chọn thế nào?", a: `<p>Pessimistic locking (FOR UPDATE) chặn writer cạnh tranh nên dễ dự đoán khi xung đột thường xuyên và transaction ngắn, nhưng nó giữ lock và có thể deadlock. Optimistic locking (cột version hoặc @Version) không giữ gì trong lúc user hay service làm việc và phát hiện xung đột lúc ghi, nên scale tốt khi xung đột hiếm và công việc giữa đọc và ghi dài, nhưng mỗi xung đột là công đổ đi cộng một lần retry. Tỉ lệ xung đột cao biến optimistic thành bão retry; giữ lock lâu biến pessimistic thành hàng đợi.</p>` },
        { q: "Giải thích write skew bằng ví dụ ngân hàng và cách ngăn.", a: `<p>Hai account của một khách phải giữ tổng số dư không âm. Hai transaction cùng đọc tổng (200) và mỗi bên rút 150 từ một account khác nhau. Chúng ghi row khác nhau nên không xung đột row lock, và dưới snapshot isolation cả hai commit: tổng là -100. Ngăn bằng Serializable (PostgreSQL abort một bên với 40001), bằng cách lock cả những row chỉ đọc (<code>SELECT ... FOR UPDATE</code> trên cả hai account), hoặc biến quy tắc thành thứ database ép được (một constraint hoặc một row tổng hợp mà cả hai transaction cùng update).</p>` },
        { q: "Service Spring bắt 40001 và retry đúng câu SQL bị lỗi. Vì sao sai?", a: `<p>Sau serialization failure, cả transaction bị abort và mọi lần đọc trước đó trong nó đều vô hiệu, vì các quyết định dựa trên một snapshot đã xung đột. Phản ứng đúng duy nhất là rollback và chạy lại toàn bộ transaction từ đầu, đọc lại input. Trong Spring nghĩa là retry nằm ngoài ranh giới method @Transactional, method an toàn khi chạy lại (không có side effect ngoài transaction trước khi commit), và số lần thử bị giới hạn kèm back-off ngẫu nhiên ngắn.</p>` }
      ],
      checklist: [
        "Chứng minh non-repeatable read ở READ COMMITTED và việc nó biến mất ở REPEATABLE READ với hai session thật",
        "Kể được năm anomaly và level nào của PostgreSQL ngăn từng cái (kể cả việc dirty read không bao giờ xảy ra)",
        "Tái hiện lost update và sửa bằng atomic UPDATE, FOR UPDATE, cột version và SERIALIZABLE có retry",
        "So sánh được bốn cách theo: chờ ở đâu, fail ở đâu, ứng dụng phải làm gì",
        "Tái hiện deadlock chắc chắn, soi nó trong pg_locks và sửa bằng thứ tự lock nhất quán",
        "Chạy hai worker với FOR UPDATE SKIP LOCKED và xác minh không job nào bị nhận hai lần",
        "Giải thích được write skew và vì sao chỉ Serializable (hoặc lock các row đã đọc) mới ngăn được"
      ]
    }
  }
}
