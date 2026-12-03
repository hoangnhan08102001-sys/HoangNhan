# App QAQC & Tiến độ – Sun Blanca DV02.3 (SOL E&C)

Link app: https://sunblanca-rgdv023.vercel.app

App web (PWA) cài được lên iPhone, Android và máy tính. Dữ liệu đồng bộ giữa mọi máy qua máy chủ Vercel + Upstash Redis.

## Chức năng
| Mục | Nội dung |
|---|---|
| Tổng quan | Thống kê tình trạng hồ sơ, hồ sơ trễ hạn, đến hạn 7 ngày, hồ sơ bị trả về (C), tóm tắt tiến độ thi công |
| QAQC › Register trình duyệt | Danh sách hồ sơ SD, MAT, MOS, SUD, RFA, OTS, RFI và NCR; lọc nhiều tình trạng cùng lúc; tìm kiếm; sửa trực tiếp trên bảng; xuất Excel theo bộ lọc |
| QAQC › Kế hoạch nghiệm thu | Kế hoạch và kết quả nghiệm thu theo ngày |
| Tiến độ thi công | Tiến độ kết cấu, so sánh kế hoạch – thực tế, hạng mục chậm |
| Nhập / xuất Excel | Nhập file Register/NCR/Tiến độ; “Tải Register Excel” xuất toàn bộ theo mẫu gốc |
| QAQC › Bê tông, mặt bằng & hồ sơ (`be-tong.html`) | Theo dõi đợt đổ bê tông, báo cáo khối lượng & hao hụt, mặt bằng thi công (cột / vách / sàn, zone, sản lượng, nhật ký ảnh), kế hoạch thí nghiệm, danh mục hồ sơ chất lượng (IPC), hồ sơ vật liệu đầu vào |
| Đồng bộ sản lượng → Tiến độ | Khối lượng trên mặt bằng tự ghi vào cột KL TK / KL đã TC của tab Tiến độ thi công (gắn hạng mục Register trong “Khối lượng & kế hoạch”) |
| Cập nhật từ SharePoint | Tự tải file Excel từ link SharePoint loại “Anyone with the link” (tối đa 15 phút/lần khi mở app) |

## Cấu trúc thư mục (đúng như trên GitHub)
```
index.html            Trang chính (Tổng quan, Register, Tiến độ)
nghiem-thu.html       Kế hoạch nghiệm thu
sw.js                 Service worker (cài app, chạy offline)
manifest.webmanifest  Thông tin cài đặt app
icon-*.png, apple-touch-icon.png
vercel.json           Cấu hình Vercel
api/sync.js           Đồng bộ Register, NCR, Tiến độ, cài đặt
api/nghiem-thu-sync.js Đồng bộ Kế hoạch nghiệm thu
api/sp-fetch.js       Tải file Excel từ SharePoint
be-tong.html          Bê tông, mặt bằng thi công, kế hoạch thí nghiệm, hồ sơ CL & vật liệu
qc-runtime.js         Lớp kết nối máy chủ cho be-tong.html (PIN, đồng bộ, tệp)
api/qc-sync.js        Đồng bộ dữ liệu be-tong.html
api/qc-blob.js        Lưu ảnh / PDF mặt bằng, ảnh hiện trường (tối đa 4 MB mỗi tệp)
```
Không thêm package.json (Vercel sẽ báo lỗi “No Output Directory”).

## Cài đặt / chuyển sang tài khoản mới
1. GitHub: tạo repository, chọn **Add file › Upload files**, kéo toàn bộ nội dung đã giải nén (giữ nguyên thư mục `api`), bấm **Commit changes**.
2. Vercel: **Add New › Project**, chọn repo, Framework Preset **Other**, bấm **Deploy**.
3. Vercel › dự án › **Storage**: tạo **Upstash for Redis** và **Connect** vào dự án (tự thêm `KV_REST_API_URL`, `KV_REST_API_TOKEN`).
4. Vercel › **Settings › Environment Variables**: thêm `APP_PIN` = mã PIN của đội (chỉ chia sẻ trong nội bộ).
5. **Deployments › Redeploy** để nhận biến mới.

## Cập nhật phiên bản
Upload file mới đè lên file cùng tên trên GitHub (đúng tên, không có “(1)”), Vercel tự deploy trong ~1 phút. Người dùng bấm Ctrl+Shift+R trên máy tính; trên điện thoại đóng hẳn app rồi mở lại.

## Cài lên điện thoại
- iPhone: mở link bằng Safari › nút Chia sẻ › **Thêm vào MH chính**.
- Android: mở link bằng Chrome › ⋮ › **Cài đặt ứng dụng** / **Thêm vào màn hình chính**.
Lần đầu mở app nhập mã PIN của đội.

## Liên kết SharePoint
Kéo xuống cuối trang chính, mục SharePoint: dán link chia sẻ của file Register, NCR, Tiến độ › **Lưu link**. Link phải là loại **Anyone with the link**, không bật “Block download”. Nếu công ty tắt loại link này, dùng nút **Nhập file Excel**.

## Sự cố thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| Chip “Lưu trên máy này (không đồng bộ)” | Chưa nhập PIN hoặc thiếu biến Redis trên Vercel |
| Báo lỗi mã PIN / HTTP 401 | Nhập lại đúng mã PIN; kiểm tra `APP_PIN` trên Vercel |
| “Link yêu cầu đăng nhập…” | Tạo lại link SharePoint loại Anyone, dán lại, Lưu link |
| App không thấy bản mới | Ctrl+Shift+R; trên điện thoại đóng hẳn app rồi mở lại |

## Chuyển dữ liệu từ trang Claude “Theo dõi đổ bê tông” sang app (làm 1 lần)
1. Mở trang Claude “Theo dõi đổ bê tông”, bấm **Xuất sao lưu** (góc trên, cạnh trạng thái đồng bộ) → tải file `SAO LUU theo doi do be tong - <ngày>.json`.
2. Mở app › QAQC › **Bê tông, mặt bằng & hồ sơ**, nhập PIN, bấm **Nhập sao lưu** và chọn file trên. Chờ báo “Đã nhập … bản ghi và … tệp”.
3. Không đưa file sao lưu lên GitHub (chứa dữ liệu dự án).

Ghi chú: ảnh / PDF lưu trong Upstash Redis, mỗi tệp tối đa 4 MB (ảnh lớn tự nén). Tệp xem qua đường dẫn `/_blob/<mã>` (mã ngẫu nhiên 32 ký tự).
