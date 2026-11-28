// Vietnamese overlay for PLAN.meta and quality_refs (see build.js PLAN_CONTEXT / QUALITY_REFS).
export default {
  meta: {
    title: "Lộ trình học Backend Engineer",
    subtitle: "Java / Spring Boot · Nền tảng ngân hàng",
    context: "Lộ trình học thực hành cho backend engineer làm việc với Java, Spring Boot và các nền tảng ngân hàng cloud-native. Bao gồm database internals, hiệu năng JVM, Spring internals, Kubernetes, networking, caching, Kafka, reliability và observability."
  },
  quality_refs: [
    { name: "roadmap.sh/backend", note: "Lộ trình phủ hơn 90% chủ đề cốt lõi của backend roadmap, theo đúng thứ tự ưu tiên" },
    { name: "DDIA by Kleppmann", note: "Database internals, replication, partitioning, transaction và distributed system, lồng vào các tuần" },
    { name: "High Performance Browser Networking", note: "Các chương TCP, TLS, HTTP khớp trực tiếp với Tuần 14–15" },
    { name: "Use the Index, Luke (Winand)", note: "Tuần 1–3 hiện thực giáo trình của cuốn này thành lab thực hành" },
    { name: "Java Performance (Scott Oaks)", note: "JVM/GC tuning ở Tuần 5–6 theo phương pháp của cuốn này" },
    { name: "ByteByteGo System Design", note: "Các chủ đề system design bám theo nền tảng của ByteByteGo" }
  ]
}
