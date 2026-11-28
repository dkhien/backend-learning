// Vietnamese overlay for data/interview.js — same shape; arrays align by index.
export default {
  framework: {
    title: "Khung trả lời",
    intro: "Mỗi câu tối đa 2 phút, theo đúng thứ tự này. Nói thành tiếng — đọc thầm sẽ che mất lỗ hổng.",
    steps: [
      { label: "1. Định nghĩa", text: "Một câu: nó là gì, bằng lời đơn giản." },
      { label: "2. Khi nào", text: "Vấn đề nó giải quyết và khi nào bạn dùng đến (và khi nào không)." },
      { label: "3. Đánh đổi", text: "Bạn phải trả gì: độ phức tạp, latency, consistency, chi phí. Đừng bao giờ nói \"X tốt hơn Y\"." },
      { label: "4. Ví dụ", text: "Một case thật: vấn đề → lựa chọn → kết quả." }
    ],
    example: "Hỏi: Vì sao dùng unique constraint cho idempotency? → Định nghĩa: một quy tắc do DB ép buộc rằng hai dòng không thể trùng key. Khi nào: các request trùng đến đồng thời không được cùng thành công. Đánh đổi: cần lưu key + job dọn dẹp, và DB trở thành trọng tài. Ví dụ: hai lần retry của cùng một payment đến cùng lúc; chỉ một INSERT thắng."
  },
  story: {
    title: "Câu chuyện của bạn",
    intro: "Chuẩn bị 4–5 câu chuyện thật có thể trả lời nhiều câu hỏi. Tự điền các mục này cho mình.",
    fields: [
      { label: "Vấn đề", hint: "Cái gì hỏng hoặc rủi ro? Có số liệu thì nêu." },
      { label: "Phương án", hint: "Bạn đã cân nhắc gì và vì sao không chọn các phương án kia?" },
      { label: "Lựa chọn", hint: "Bạn đã làm gì, và đánh đổi nào bạn chấp nhận." },
      { label: "Kết quả", hint: "Kết quả đo được, và bây giờ bạn sẽ đổi điều gì." }
    ]
  },
  scenarios: [
    { title: "Client retry một payment và nó bị xử lý hai lần", prompt: "Bạn tìm nguyên nhân thế nào và đảm bảo nó không thể lặp lại ra sao?",
      hints: ["Retry là hành vi bình thường: timeout, giao nhận at-least-once.", "Idempotency key + claim atomic (unique constraint); cùng key mà payload khác là lỗi.", "Nếu process crash sau side effect nhưng trước khi lưu kết quả thì sao?", "Đối soát (reconcile) những gì không thể làm atomic (lời gọi ra ngoài)."] },
    { title: "Error rate của một service đột nhiên tăng vọt", prompt: "Trình bày quá trình điều tra từ alert đến root cause.",
      hints: ["Alert theo triệu chứng (error rate / latency SLO), không theo nguyên nhân.", "Dashboard RED → endpoint nào → exemplar/trace → span chậm nhất hoặc bị lỗi.", "Dùng trace_id để đọc log của đúng request đó.", "Kiểm tra các lần deploy gần đây và saturation (pool, GC, thread)."] },
    { title: "Consumer lag cứ tăng mãi", prompt: "Bạn kiểm tra gì và có thể thay đổi gì?",
      hints: ["Consumer chậm, bị kẹt, hay rebalance liên tục?", "Thời gian xử lý so với max.poll.interval.ms; poison message chặn một partition.", "Số consumer không thể vượt số partition; hot partition do key bị lệch.", "Chỉ scale consumer tới số partition; sửa dependency chậm trước."] },
    { title: "Event của một account đến sai thứ tự", prompt: "Vì sao, và bạn đảm bảo thứ tự thế nào?",
      hints: ["Thứ tự chỉ được đảm bảo trong một partition.", "Đặt key theo id của entity; key null làm event bị rải ra.", "Tăng số partition làm đổi hash(key) % N và phá thứ tự của các key đang có.", "Retry topic cũng phá thứ tự."] },
    { title: "Database báo đã commit, nhưng event không bao giờ tới Kafka", prompt: "Cái gì đã sai và cách sửa là gì?",
      hints: ["Dual write: hai hệ thống, không có transaction chung.", "Outbox: ghi event trong cùng local transaction, relay/CDC publish nó.", "Consumer phải idempotent vì giao nhận là at-least-once."] },
    { title: "Một đối tác downstream chậm và kéo sập cả service", prompt: "Bạn khoanh vùng thế nào?",
      hints: ["Timeout ở mọi nơi; thiếu timeout là root cause.", "Circuit breaker + bulkhead cho từng dependency, retry với backoff và jitter.", "Fallback hoặc fail fast; bảo vệ thread pool/connection pool."] },
    { title: "Hai người dùng cập nhật cùng một số dư cùng lúc", prompt: "Bạn ngăn lost update thế nào?",
      hints: ["UPDATE atomic có điều kiện; SELECT ... FOR UPDATE; cột version; serializable kèm retry.", "Biết đánh đổi của từng cách: blocking, retry hay contention."] }
  ],
  designChecklist: [
    { label: "Làm rõ trước", items: ["Người dùng là ai và luồng cốt lõi là gì?", "Tỉ lệ đọc/ghi, mục tiêu latency, mục tiêu availability.", "Nhu cầu consistency: cái gì tuyệt đối không được sai?"] },
    { label: "Ước lượng", items: ["QPS (trung bình và đỉnh), kích thước payload.", "Dung lượng lưu theo ngày/năm và retention.", "Giả định về băng thông và cache hit rate."] },
    { label: "Thiết kế", items: ["API và data model trước, rồi mới đến các component.", "State nằm ở đâu? Nó scale thế nào (shard key, replica)?", "Ranh giới sync/async; chuyện gì xảy ra khi retry hoặc trùng lặp?"] },
    { label: "Đánh đổi & sự cố", items: ["Nêu ít nhất hai phương án khác và vì sao bạn không chọn.", "Các failure mode: dependency chết, node chết, network partition.", "Bạn quan sát nó (SLI/SLO, trace) và rollout an toàn thế nào?"] }
  ],
  redFlags: [
    "Nói một công nghệ đơn giản là \"tốt hơn\" mà không nêu đánh đổi.",
    "Retry mà không có idempotency.",
    "Coi exactly-once là phép màu thay vì at-least-once + xử lý idempotent.",
    "Dual write vào DB và broker mà không có Outbox.",
    "Dùng số trung bình thay vì percentile cho latency.",
    "Thêm index mà không nhắc đến chi phí ghi.",
    "Lấy việc thêm consumer nhiều hơn số partition làm kế hoạch scale.",
    "Gọi remote mà không có timeout."
  ]
}
