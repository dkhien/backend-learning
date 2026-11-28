// Vietnamese overlay for data/interview.js — same shape; arrays align by index.
export default {
  framework: {
    title: "Khung trả lời",
    intro: "Mỗi câu tối đa 2 phút, theo đúng thứ tự này. Nói thành tiếng — đọc thầm sẽ che mất lỗ hổng.",
    steps: [
      { label: "1. Định nghĩa", text: "Một câu: nó là gì, bằng lời đơn giản." },
      { label: "2. Khi nào", text: "Vấn đề nó giải quyết, và khi nào bạn không dùng." },
      { label: "3. Đánh đổi", text: "Bạn trả gì: độ phức tạp, latency, consistency, chi phí. Đừng nói \"X tốt hơn\"." },
      { label: "4. Ví dụ", text: "Một case thật: vấn đề, lựa chọn, kết quả." }
    ],
    example: "Hỏi: Vì sao unique constraint? Định nghĩa: DB từ chối key trùng. Khi nào: retry đồng thời. Đánh đổi: lưu key, dọn dẹp. Ví dụ: hai payment, một INSERT thắng."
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
    { title: "Client retry một payment và nó bị xử lý hai lần", prompt: "Tìm nguyên nhân và đảm bảo nó không lặp lại.",
      hints: ["Retry là bình thường: timeout, giao nhận at-least-once.", "Idempotency key cộng unique constraint; cùng key khác payload là lỗi.", "Nếu crash sau side effect, trước khi lưu thì sao?", "Đối soát phần không thể atomic, như lời gọi ra ngoài."] },
    { title: "Error rate của một service đột nhiên tăng vọt", prompt: "Đi từ alert đến root cause.",
      hints: ["Alert theo triệu chứng (error rate, latency SLO), không theo nguyên nhân.", "Dashboard RED, rồi endpoint, rồi trace, rồi span chậm nhất.", "Dùng trace_id để đọc log của request đó.", "Xem deploy gần đây và saturation: pool, GC, thread."] },
    { title: "Consumer lag cứ tăng mãi", prompt: "Bạn kiểm tra gì và có thể đổi gì?",
      hints: ["Chậm, kẹt, hay rebalance liên tục?", "Thời gian xử lý so với max.poll.interval.ms; poison message chặn partition.", "Consumer không vượt số partition; key lệch gây hot partition.", "Sửa dependency chậm trước khi thêm consumer."] },
    { title: "Event của một account đến sai thứ tự", prompt: "Vì sao, và đảm bảo thứ tự thế nào?",
      hints: ["Thứ tự chỉ đúng trong một partition.", "Key theo id entity; key null làm event bị rải.", "Thêm partition đổi hash(key) % N và phá thứ tự.", "Retry topic cũng phá thứ tự."] },
    { title: "Database báo đã commit, nhưng event không bao giờ tới Kafka", prompt: "Cái gì sai, và cách sửa là gì?",
      hints: ["Dual write: hai hệ thống, không có transaction chung.", "Outbox: ghi event trong cùng transaction; relay hoặc CDC publish.", "Consumer phải idempotent: giao nhận là at-least-once."] },
    { title: "Một đối tác downstream chậm và kéo sập cả service", prompt: "Bạn khoanh vùng thế nào?",
      hints: ["Timeout ở mọi nơi; thiếu timeout là root cause.", "Circuit breaker và bulkhead cho từng dependency; retry với backoff và jitter.", "Fallback hoặc fail fast; bảo vệ thread và connection pool."] },
    { title: "Hai người dùng cập nhật cùng một số dư cùng lúc", prompt: "Bạn ngăn lost update thế nào?",
      hints: ["UPDATE atomic có điều kiện, SELECT ... FOR UPDATE, cột version, hoặc serializable + retry.", "Biết đánh đổi của từng cách: blocking, retry, contention."] }
  ],
  designChecklist: [
    { label: "Làm rõ trước", items: ["Người dùng là ai, luồng cốt lõi là gì?", "Tỉ lệ đọc/ghi, mục tiêu latency và availability.", "Cái gì tuyệt đối không được sai?"] },
    { label: "Ước lượng", items: ["QPS trung bình và đỉnh, kích thước payload.", "Dung lượng lưu theo ngày và năm, retention.", "Giả định băng thông và cache hit rate."] },
    { label: "Thiết kế", items: ["API và data model trước, rồi component.", "State ở đâu? Nó scale thế nào?", "Sync hay async; retry thì chuyện gì xảy ra?"] },
    { label: "Đánh đổi & sự cố", items: ["Nêu hai phương án khác và vì sao loại.", "Failure mode: dependency, node, partition.", "Quan sát và rollout an toàn thế nào?"] }
  ],
  redFlags: [
    "Gọi một công nghệ là \"tốt hơn\" mà không nêu đánh đổi.",
    "Retry mà không có idempotency.",
    "Coi exactly-once là phép màu, không phải at-least-once cộng idempotency.",
    "Dual write vào DB và broker mà không có Outbox.",
    "Báo latency trung bình thay vì percentile.",
    "Thêm index mà không nhắc chi phí ghi.",
    "Scale bằng nhiều consumer hơn số partition.",
    "Gọi remote mà không có timeout."
  ]
}
