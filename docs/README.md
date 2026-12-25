# Tài liệu dự án — Nền tảng theo dõi ngoại trú Ghép Gan

Thư mục này chứa toàn bộ tài liệu đặc tả, kiến trúc và chất lượng của sản phẩm đích V1 (Khoa Gan mật tụy & Ghép gan). Mã nguồn trong repo là **prototype**; tài liệu ở đây là **chuẩn** cho bản đích V1.

## Mục đích

- Một nơi duy nhất để tìm tài liệu đem ký duyệt (BRD, SRS, ARCHITECTURE, DEPLOYMENT) và tài liệu hỗ trợ (TECH-STACK, kiểm thử, an toàn lâm sàng). Việc theo sprint (backlog M1) nằm ở `tasks/plan.md`, không ở `docs/`.
- Chỉ rõ tài liệu nào là nguồn chuẩn cho giá trị nào, để mọi thay đổi được sửa đúng chỗ một lần.
- Giữ một sổ câu hỏi mở và một sổ sai lệch prototype ↔ đặc tả dùng chung cho mọi tài liệu.

## Cấu trúc thư mục

```
docs/
├── README.md                  ← tài liệu này (mục lục)
├── 01-requirements/           BRD, SRS
│   └── milestones/            BRD theo milestone (M1-BRD, M2-BRD, M3-BRD, M4-BRD, M5-BRD)
├── 02-architecture/           ARCHITECTURE, DEPLOYMENT, TECH-STACK
│   └── diagrams/              4 sơ đồ Archify (HTML + PNG) + diagrams-summary.md
├── 04-quality/                TEST-STRATEGY, HAZARD-LOG, PROTOTYPE-GAPS
└── decisions/                 OPEN-QUESTIONS (sổ câu hỏi mở)
```

## Danh mục tài liệu

| Tài liệu | Nội dung | Phiên bản | Trạng thái |
|---|---|---|---|
| [BRD](./01-requirements/BRD.md) | Yêu cầu nghiệp vụ (BABOK v3): mục tiêu, phạm vi, BR, MoSCoW, milestone M1…M9 (mục 13.2), vết truy BR → FR (mục 11) | 2.13 | Chờ phê duyệt |
| [SRS](./01-requirements/SRS.md) | Đặc tả yêu cầu phần mềm (IEEE 830): FR/NFR, mô hình dữ liệu, máy trạng thái, quyền (Phụ lục 6.7), vết truy FR → BR (mục 5.1) | 2.18 | Chờ phê duyệt |
| [M1-BRD](./01-requirements/milestones/M1-BRD.md) | BRD milestone M1 (phần còn lại): tiêu chí thoát (trích BRD 13.2), phạm vi MoSCoW, GAP/OQ/HZ liên quan, lát tính năng L1a…L17 cho workflow brd-to-pr, thứ tự và song song | 1.1 | Chờ phê duyệt |
| [M2-BRD](./01-requirements/milestones/M2-BRD.md) | BRD milestone M2 — Xác thực & phân quyền (FR-1001…FR-1009): tiêu chí thoát, phạm vi, GAP/OQ/HZ liên quan (HZ-55, HZ-57…HZ-60), lát tính năng cho workflow brd-to-pr | 1.4 | Chờ phê duyệt |
| [ARCHITECTURE](./02-architecture/ARCHITECTURE.md) | Kiến trúc phần mềm mức cao (HLD): C4 L1/L2, luồng dữ liệu, ADR, rủi ro | 1.46 | Chờ phê duyệt |
| [DEPLOYMENT](./02-architecture/DEPLOYMENT.md) | Kiến trúc triển khai: phương án A/B/C, sizing, TCO, bàn giao vận hành, bảo mật hạ tầng | 1.27 | Chờ phê duyệt |
| [TECH-STACK](./02-architecture/TECH-STACK.md) | Stack kỹ thuật đã chốt (tóm tắt từ nghiên cứu) | 1.28 | Khuyến nghị đã chốt kỹ thuật, chờ hội đồng xác nhận (OQ-007) |
| [M3-BRD](./01-requirements/milestones/M3-BRD.md) | BRD milestone M3 — Upload + AI chuỗi cổng + nhập tay (FR-401…FR-409, FR-1101…FR-1105, FR-1604): tiêu chí thoát, phạm vi, GAP/OQ/HZ liên quan (HZ-61, HZ-62), 23 task cho workflow brd-to-pr, 11 wave | 1.2 | Chờ phê duyệt |
| [M4-BRD](./01-requirements/milestones/M4-BRD.md) | BRD milestone M4 — Video LiveKit P1 self-host trong nước (FR-1301…FR-1304) và lịch hẹn (FR-601, FR-602): tiêu chí thoát, phạm vi, GAP-34…GAP-36, OQ-090…OQ-093, HZ-63…HZ-66, sổ mâu thuẫn C-01…C-20, task L1…L15 cho workflow brd-to-pr | 1.3 | Chờ phê duyệt |
| [M5-BRD](./01-requirements/milestones/M5-BRD.md) | BRD milestone M5 — cảnh báo Nguy hiểm, ack/leo thang, thông báo (FR-1201…FR-1208, FR-1702) và lát cắt triage server (FR-201…FR-206, FR-209 một phần): tiêu chí thoát, gate G1…G11, OQ-098…OQ-106, HZ-67…HZ-75, 27 task (L1…L20) và nhóm giảm rủi ro R0…R7 | 1.8 | Chủ dự án duyệt 2026-12-24 |
| [Sơ đồ kiến trúc](./02-architecture/diagrams/diagrams-summary.md) | 4 sơ đồ (ngữ cảnh, container, triển khai cloud, on-prem) + bảng đối chiếu | — | Đã finalize 2026-12-22 |
| [TEST-STRATEGY](./04-quality/TEST-STRATEGY.md) | Chiến lược kiểm thử: cấp kiểm thử, cổng CI, dữ liệu tổng hợp, UAT + ký duyệt lâm sàng | 1.7 | Bản nháp |
| [HAZARD-LOG](./04-quality/HAZARD-LOG.md) | Nhật ký mối nguy an toàn lâm sàng (ISO 14971 / DCB0129) | 1.69 | Khung ban đầu, chờ khoa |
| [PHIEU-KY-HZ-18](./04-quality/PHIEU-KY-HZ-18.md) | Phiếu ký một trang: quy tắc đối chiếu mã hồ sơ (AF-02) | 1.0 | Đề xuất, chờ khoa ký |
| [PHIEU-DANH-GIA-M5](./04-quality/PHIEU-DANH-GIA-M5.md) | Sáu phiếu để khoa đánh giá HZ-48…HZ-53 (cổng G1 của M5), kèm câu hỏi và câu chữ cần duyệt | 1.0 | Chờ khoa đánh giá |
| [PROTOTYPE-GAPS](./04-quality/PROTOTYPE-GAPS.md) | Sai lệch prototype ↔ đặc tả V1 (`GAP-xx`) | 1.39 | Đang cập nhật |
| [OPEN-QUESTIONS](./decisions/OPEN-QUESTIONS.md) | Sổ câu hỏi mở duy nhất (`OQ-xxx`) | 1.37 | Đang cập nhật |

## Thứ tự đọc theo vai trò

| Vai trò | Đọc theo thứ tự |
|---|---|
| Ban giám đốc / khoa | BRD (mục 1–6, 13) → OPEN-QUESTIONS (lọc theo chủ sở hữu "Khoa", "BGĐ") → DEPLOYMENT (mục 1, 7 so sánh phương án, 8 TCO) → HAZARD-LOG |
| PO / BA | BRD → SRS → OPEN-QUESTIONS → PROTOTYPE-GAPS → HAZARD-LOG |
| Developer | SRS (FR/NFR, mục 4 mô hình dữ liệu, Phụ lục 6.7 quyền) → ARCHITECTURE → TECH-STACK → PROTOTYPE-GAPS → backlog M1 (`tasks/plan.md`) |
| QA | SRS (tiêu chí chấp nhận, mục 5) → TEST-STRATEGY → HAZARD-LOG → PROTOTYPE-GAPS |
| Vận hành (CNTT BV) | DEPLOYMENT → ARCHITECTURE (mục triển khai, rủi ro) → sơ đồ D3/D4 → OPEN-QUESTIONS (chủ sở hữu "CNTT BV") |
| Pháp chế | BRD (BR pháp lý, BR-45) → SRS (NFR-070…NFR-076) → OPEN-QUESTIONS (chủ sở hữu "Pháp chế") → HAZARD-LOG (SaMD) |

## Cách cập nhật tài liệu

1. **Đặc tả là nguồn chuẩn.** SRS là chuẩn cho mọi giá trị (ngưỡng, thời hạn, quyền); BRD là chuẩn cho BR và milestone. Mã nguồn là prototype — khi khác đặc tả, prototype sai. Vết truy BRD mục 11 sinh lại từ SRS 5.1, không sửa tay.
2. **Câu hỏi mở** chỉ ghi ở [OPEN-QUESTIONS](./decisions/OPEN-QUESTIONS.md): thêm câu mới vào cuối dải ID (`OQ-xxx` không đánh lại số), xếp theo "cần trước milestone". Tài liệu khác chỉ trỏ tới mã OQ, không giữ danh sách riêng. Khi chốt: cập nhật giá trị vào tài liệu nguồn trước, rồi mới đổi trạng thái OQ.
3. **Sai lệch prototype ↔ đặc tả** chỉ ghi ở [PROTOTYPE-GAPS](./04-quality/PROTOTYPE-GAPS.md) (`GAP-xx`, kèm `file:line` và milestone xử lý). FEATURES.md, DESIGN.md, HAZARD-LOG trỏ tới mã GAP.
4. **Lịch sử phiên bản:** mỗi thay đổi nội dung tăng phiên bản và thêm một dòng vào bảng lịch sử đầu tài liệu (phiên bản, ngày, người/nhóm, nội dung). Khi tài liệu tham chiếu phiên bản của tài liệu khác, cập nhật số phiên bản tham chiếu.
5. **Đường dẫn:** dùng liên kết tương đối giữa các tài liệu; khi di chuyển tệp, sửa mọi liên kết và đường dẫn trong repo.

## Xuất Word

Tài liệu nguồn là Markdown. Xuất `.docx` khi cần bàn giao (hình nhúng được đọc tương đối theo thư mục của tệp Markdown):

```bash
.venv/bin/python scripts/md2docx.py docs/01-requirements/BRD.md docs/01-requirements/BRD.docx
.venv/bin/python scripts/md2docx.py docs/01-requirements/SRS.md docs/01-requirements/SRS.docx
```

`scripts/md2docx.py` hỗ trợ tiêu đề, đoạn văn, danh sách, bảng, blockquote, hình nhúng và định dạng inline cơ bản.
