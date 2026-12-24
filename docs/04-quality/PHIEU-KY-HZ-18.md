# Phiếu ký HZ-18 — Quy tắc đối chiếu mã hồ sơ trên phiếu xét nghiệm

**Trạng thái: đề xuất, chờ khoa.** Phiên bản 1.0 · 2026-12-24 · Mục AF-02, hazard HZ-18 (`HAZARD-LOG.md`).
Người ký: Trưởng khoa Gan mật tụy & Ghép gan hoặc người được ủy quyền (OQ-003). Cần ký trước UAT M7.

**Mối nguy:** kết quả xét nghiệm của trẻ này vào nhầm hồ sơ của trẻ khác.
**Vì sao đổi:** trước đây hệ thống chỉ nhận ra mã `GN-`/`GH-`. Mã do hệ thống tự cấp (`HS-` + số) bị coi là "mã nơi
khác", nên phiếu in mã `HS-` của trẻ khác không bị chặn vì lệch mã.

## Quy tắc đề xuất

So mã in trên phiếu với mã của hồ sơ, không phân biệt chữ hoa/thường, bỏ khoảng trắng ở đầu và cuối:

1. **Khớp:** hai mã giống hệt nhau, dù mã theo dạng nào.
2. **Lệch, chặn duyệt:** mã trên phiếu có dạng mã của hệ thống (`GN-`/`GH-` + 4 số, hoặc `HS-` + từ 6 số) nhưng khác mã
   hồ sơ. Không ai duyệt được giá trị của phiếu vào hồ sơ này; chỉ hủy được.
3. **Mã nơi khác:** mọi mã còn lại. Không chặn và không tính là khớp; họ tên và ngày sinh quyết định.

Không đổi: lệch họ tên hoặc ngày sinh vẫn chặn, kể cả khi mã khớp. Khi họ tên đã khớp (kể cả phiếu chỉ ghi "CON BÀ …"),
mã khớp thì người duyệt không phải đánh dấu "Tôi đã đối chiếu"; nay điều này áp dụng cho mọi dạng mã, không chỉ `GN-`/`GH-`.
Tiền tố `HS-` là cấu hình tạm (OQ-022).

## Ví dụ (mã giả; họ tên trên phiếu khớp, phiếu không in ngày sinh)

| Mã trên phiếu | Mã hồ sơ | Kết quả |
|---|---|---|
| `HS-000001` | `HS-000001` | Khớp, duyệt được |
| `hs-000001` | `HS-000001` | Khớp, duyệt được |
| `HS-000002` | `HS-000001` | Lệch, **chặn** |
| `GN-0002` | `HS-000001` | Lệch, **chặn** |
| `GN-0002` | `GN-0001` | Lệch, **chặn** (như cũ) |
| `PID 00000` | `HS-000001` | Mã nơi khác, phải đánh dấu đã đối chiếu |
| `HS-00002` (thiếu một số) | `HS-000001` | Mã nơi khác, phải đánh dấu đã đối chiếu |
| Không in mã | `HS-000001` | Phải đánh dấu đã đối chiếu |

## Phần khoa điền

Thang điểm S, L và ma trận: `HAZARD-LOG.md` mục 3 (cũng đang chờ khoa chốt).

| Mức độ nghiêm trọng S (1–5) | Khả năng xảy ra L (1–5) | Mức rủi ro theo ma trận |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Đồng ý với quy tắc trên  ☐ Không đồng ý

Ý kiến: ......................................................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |
