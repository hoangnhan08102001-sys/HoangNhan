# Register hồ sơ DV02.3 – Vercel app

App tĩnh (HTML + PWA), không cần build. Cài được trên iPhone và Android sau khi deploy.

## Cách 1 – Không cần cài gì (GitHub + Vercel, làm trên trình duyệt)
1. Vào https://github.com/new, tạo repository tên `register-dv023` (Private cũng được).
2. Trong repo vừa tạo, bấm **uploading an existing file**, kéo TẤT CẢ file trong thư mục này vào, bấm **Commit changes**.
3. Vào https://vercel.com/new, đăng nhập bằng GitHub, chọn repo `register-dv023` > **Import**.
4. Framework Preset: **Other**. Không đổi gì khác. Bấm **Deploy**.
5. Vercel cấp link dạng `https://register-dv023.vercel.app` – đó là link app.

Cập nhật sau này: upload file `index.html` mới vào repo GitHub, Vercel tự deploy lại.

## Cách 2 – Dùng Vercel CLI (cần Node.js)
```
cd register-dv023
npx vercel --prod
```

## Cài lên điện thoại
- iPhone: mở link bằng Safari > Chia sẻ > Thêm vào MH chính.
- Android: mở link bằng Chrome > ⋮ > Cài đặt ứng dụng.

## Lưu ý
Dữ liệu sửa trong app lưu trên từng máy. Đồng bộ bằng "Nhập file Excel" (Register/NCR mới nhất)
hoặc "Xuất/Nhập bản sao lưu".
