window.VocabIsland = window.VocabIsland || {};

(function initVocabDataset() {
  const parts = window.VocabIsland.PARTS || {};
  const chapters = [
    ...(parts.part1 || []),
    ...(parts.part2 || []),
    ...(parts.part3 || []),
    ...(parts.part4 || []),
    ...(parts.part5 || [])
  ];

  window.VocabIsland.BUILT_IN_CHAPTERS = chapters;
  window.VocabIsland.SECTIONS = [
    { id: "all", label: "Tất cả (15 chương)", short: "Tất cả" },
    { id: "1. Announcement / Notice – Thông báo", label: "1. Thông báo", short: "1. Thông báo" },
    { id: "2. Advertisement – Quảng cáo", label: "2. Quảng cáo", short: "2. Quảng cáo" },
    { id: "3. Article / Review – Bài báo / Bài đánh giá", label: "3. Bài báo / Đánh giá", short: "3. Bài báo" },
    { id: "4. Email / Letter – Thư điện tử / Thư tay", label: "4. Email / Thư", short: "4. Email / Thư" },
    { id: "5. Form – Đơn từ, biểu mẫu", label: "5. Đơn từ, biểu mẫu", short: "5. Biểu mẫu" }
  ];
})();
