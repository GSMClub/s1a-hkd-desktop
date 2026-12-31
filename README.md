# Sổ Doanh Thu S1a-HKD (Thông tư 152/2025/TT-BTC)

Ứng dụng ghi chép **Sổ chi tiết doanh thu bán hàng hóa, dịch vụ (Mẫu S1a-HKD)** dành cho Hộ kinh doanh / Cá nhân kinh doanh tại Việt Nam — **miễn phí hoàn toàn, không quảng cáo, 100% offline** trên thiết bị.

Phát triển bởi **Á Châu Mobile** (Phường Sơn Tây, Hà Nội).

---

## Tải về & Sử dụng (v2.0.0)

| Nền tảng | Cách cài đặt / Tải về | Ghi chú |
| :--- | :--- | :--- |
| **Windows PC** | [Tải bộ cài `.exe` tại Releases](https://github.com/GSMClub/s1a-hkd-desktop/releases/latest) | Tự lưu `SO_S1A_Backup.json` cạnh file `.exe` |
| **macOS (M1–M4 & Intel)** | [Tải bộ cài `.dmg` Universal tại Releases](https://github.com/GSMClub/s1a-hkd-desktop/releases/latest) | Tự lưu tại `Documents/S1a-HKD/SO_S1A_Backup.json` |
| **Android & HarmonyOS NEXT** | [Tải file `.apk` tại Releases](https://github.com/GSMClub/s1a-hkd-desktop/releases/latest) | Không cần quyền Internet; HarmonyOS cài qua EasyAbroad/DroiTong |
| **iOS (iPhone / iPad)** | Mở **[gsmclub.github.io/s1a-hkd](https://gsmclub.github.io/s1a-hkd/)** bằng **Safari** | Chọn *Chia sẻ → Thêm vào Màn hình chính* (chạy offline vĩnh viễn) |

> Xem hướng dẫn cài đặt & đồng bộ dữ liệu chi tiết: **[huong-dan.html](https://gsmclub.github.io/s1a-hkd/huong-dan.html)**

---

## Tính năng chính

- **100% Offline & Riêng tư:** Không cần tài khoản, không gửi dữ liệu lên máy chủ. Toàn bộ sổ sách nằm trực tiếp trên máy của bạn.
- **Tách 2 cột Tiền mặt / Chuyển khoản:** Nhập song song 2 ô, tự động tổng hợp và tương thích ngược với dữ liệu cũ.
- **Tìm kiếm toàn cục (`Ctrl + K` / `Cmd + K`):** Tìm xuyên suốt tất cả các tháng, năm (hỗ trợ tiếng Việt không dấu, tìm theo số tiền, ngày tháng) và tự động cộng tổng kết quả.
- **Xuất Excel (`.xlsx`) & Xem/In A4 chuẩn mẫu S1a-HKD:** Đầy đủ thông tin hộ kinh doanh, kỳ kê khai, gộp cột chuẩn mẫu biểu.
- **Lịch thuế & Nhắc lịch (`.ics`):** Theo dõi hạn kê khai và xuất lịch nhắc sang điện thoại/máy tính.
- **Đồng bộ đa thiết bị qua `SO_S1A_Backup.json`:** Xuất/nhập file sao lưu JSON qua lại mượt mà giữa PC, Mac, Android và iPhone.

---

## Lưu ý lần đầu mở app

- **macOS:** Do ứng dụng cộng đồng chưa ký Apple Developer, lần đầu mở nếu máy cảnh báo chặn, vào *Cài đặt hệ thống → Quyền riêng tư & Bảo mật → Vẫn mở (Open Anyway)* (hoặc chạy `xattr -cr "/Applications/So Doanh Thu S1a-HKD.app"` trong Terminal).
- **Android:** Cho phép cài từ nguồn ngoài; nếu Play Protect hiện cảnh báo, chọn *Xem thêm chi tiết → Vẫn cài đặt*.

---

## Miễn trừ trách nhiệm & Giấy phép mã nguồn mở

- Đây là ứng dụng cộng đồng miễn phí hỗ trợ ghi chép theo biểu mẫu ban hành kèm Thông tư 152/2025/TT-BTC, **không phải** phần mềm chính thức của Cơ quan Thuế. Hộ kinh doanh tự kiểm tra tính chính xác của số liệu và lưu trữ tài liệu tối thiểu 5 năm theo quy định.
- Sử dụng các thư viện mã nguồn mở: [Tauri v2](https://v2.tauri.app/) (MIT/Apache-2.0), [Lucide Icons](https://lucide.dev/) (ISC), [SheetJS Community Edition](https://sheetjs.com/) (Apache-2.0).
<img width="859" height="1028" alt="PC3-1" src="https://github.com/user-attachments/assets/aaaa28e1-4c24-4547-bb60-0ccffa7438f5" />
<img width="859" height="1030" alt="PC3" src="https://github.com/user-attachments/assets/95626247-172b-4a52-a207-11f2195eb6ab" />
<img width="860" height="1033" alt="PC2" src="https://github.com/user-attachments/assets/ef1cb2cb-a992-4518-b759-79ab46238ade" />
<img width="860" height="1031" alt="PC1" src="https://github.com/user-attachments/assets/36826398-db0e-4ed4-a06f-1a4728cd99ad" />
<img width="858" height="1032" alt="PC5-1" src="https://github.com/user-attachments/assets/eda3e24b-2fcc-44d2-9551-79f28a60a0d1" />
<img width="860" height="1031" alt="PC5" src="https://github.com/user-attachments/assets/9a0fa501-b367-4e26-b539-3623c0bb6acf" />
<img width="857" height="1029" alt="PC4-3" src="https://github.com/user-attachments/assets/5f03c74b-8290-4ccb-92ea-31f3e964854c" />
<img width="857" height="1027" alt="PC4-2" src="https://github.com/user-attachments/assets/add32900-da92-47f3-9c6c-bca6ec4bf7cf" />
<img width="860" height="1027" alt="PC4-1" src="https://github.com/user-attachments/assets/518f81f7-cc4c-44aa-ac3a-7c5968d2f7ce" />
<img width="859" height="1031" alt="PC4" src="https://github.com/user-attachments/assets/14021206-a2c7-415d-a892-aee368c17e48" />

