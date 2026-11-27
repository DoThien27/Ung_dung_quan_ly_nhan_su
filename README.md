<div align="center">
  <img src="assets/icon.png" alt="HRM System Logo" width="84" />
  <h1>HRM System Pro — Ứng Dụng Quản Lý Nhân Sự Desktop</h1>
  <p>Giải pháp quản trị nhân sự toàn diện xây dựng trên nền tảng <strong>Electron + Node.js + MySQL (XAMPP)</strong></p>

  ![Electron](https://img.shields.io/badge/Electron-29.4.6-47848F?logo=electron&logoColor=white)
  ![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
  ![MySQL](https://img.shields.io/badge/MySQL-XAMPP%203306-4479A1?logo=mysql&logoColor=white)
  ![License](https://img.shields.io/badge/License-MIT-blue)
</div>

---

## 🖼️ Giao Diện Thực Tế Hệ Thống

### 1. Bàn làm việc (Dashboard Tổng quan)
![Bàn làm việc - Dashboard](assets/screenshots/dashboard.jpg)

### 2. Quản lý Chấm công & Thời gian làm việc
![Quản lý Chấm công](assets/screenshots/cham-cong.jpg)

### 3. Trung tâm Báo cáo & Phân tích (Nhân sự • Tiền lương • Chấm công • Xuất CSV)
| Báo cáo Nhân sự | Báo cáo Tiền lương | Báo cáo Chấm công |
| :---: | :---: | :---: |
| ![Báo cáo Nhân sự](assets/screenshots/bao-cao-nhan-su.jpg) | ![Báo cáo Tiền lương](assets/screenshots/bao-cao-luong.jpg) | ![Báo cáo Chấm công](assets/screenshots/bao-cao-cham-cong.jpg) |

---

## 🏗️ Kiến Trúc & Cơ Sở Dữ Liệu

### Sơ đồ Triển khai (Deployment Diagram)
![Sơ đồ triển khai](assets/screenshots/so-do-trienkhai.png)

### Sơ đồ Cơ sở dữ liệu (15 bảng chuẩn hóa)
![Sơ đồ cơ sở dữ liệu](assets/screenshots/so-do-csdl.png)

- **Kiến trúc Desktop 2 tiến trình:** Renderer Process (HTML5/CSS3/Vanilla JS) giao tiếp an toàn với Main Process (Node.js) thông qua `src/preload.js` (`contextIsolation: true`, `nodeIntegration: false`).
- **Bảo mật Phân quyền 2 tầng (Two-Tier RBAC):** Kiểm soát truy cập ở cả giao diện và tầng Backend cho 5 vai trò: `admin`, `giamdoc`, `truongphong`, `nhanvien`, `thucTap` (hỗ trợ làm mờ CCCD với Giám đốc, khóa phạm vi phòng ban với Trưởng phòng).

---

## ✨ Các Chức Năng Chính

- **Bàn làm việc (Dashboard):** Thống kê KPI theo thời gian thực, biểu đồ chấm công hôm nay, cơ cấu phòng ban, xu hướng 7 ngày, biến động nhân sự 6 tháng, danh sách công việc cần xử lý (duyệt nhanh đơn nghỉ phép).
- **Hồ sơ Nhân sự & Nhập CSV:** Quản lý lý lịch nhân viên, phòng ban, chức danh, trạng thái làm việc (`dangLam`, `tamNghi`, `nghiViec`); hỗ trợ nhập hàng loạt từ file CSV có kiểm tra hợp lệ từng dòng.
- **Hợp đồng Lao động:** Tạo mới, gia hạn, chấm dứt hợp đồng (ràng buộc 1 nhân viên / 1 hợp đồng hiệu lực), lưu vết lịch sử biến động và đính kèm/mở tệp hợp đồng scan.
- **Chấm công & Chính sách ca làm:** Check-in / Check-out cá nhân theo thời gian thực, thống kê đi muộn/về sớm/tăng ca (OT), khóa biểu công tháng (quy tắc ngày 1–3 hàng tháng), cấu hình ca làm và danh mục ngày lễ.
- **Nghỉ phép:** Đăng ký đơn nghỉ phép (kiểm tra hạn mức, chặn ngày quá khứ/hôm nay và chống trùng lịch), phê duyệt độc lập và tự động đồng bộ sang bảng chấm công.
- **Bảng lương & Thuế TNCN:** Tính lương tự động hàng loạt theo công thực tế, phụ cấp, thưởng chuyên cần, tăng ca OT, khấu trừ bảo hiểm (BHXH, BHYT, BHTN) và thuế TNCN lũy tiến 7 bậc; in phiếu lương (Payslip).
- **Báo cáo & Xuất dữ liệu:** Thống kê chuyên sâu theo 4 tab (*Nhân sự*, *Tiền lương*, *Chấm công*, *Xuất báo cáo CSV UTF-8*).
- **Hệ thống & Quản trị:** Quản lý phòng ban, chức danh, tài khoản người dùng (BCrypt), nhật ký kiểm toán hoạt động (`lich_su_he_thong`), sao lưu & khôi phục dữ liệu MySQL (`mysqldump`).

---

## ⚙️ Yêu Cầu Hệ Thống

- **Node.js** v18 trở lên & **npm** v8 trở lên
- **Hệ điều hành:** Windows 10/11 (64-bit)
- **XAMPP** (hoặc MySQL Server) chạy dịch vụ MySQL tại cổng `3306`

---

## 🚀 Cài Đặt & Chạy Ứng Dụng

### Bước 1: Cài đặt thư viện phụ thuộc
```bash
npm install
```

### Bước 2: Khởi tạo Cơ sở dữ liệu MySQL
1. Mở **XAMPP Control Panel** và bấm **Start** dịch vụ **MySQL** (cổng `3306`).
2. Tạo database tên `quanlynhansu` (charset `utf8mb4_unicode_ci`) trong phpMyAdmin hoặc MySQL CLI, sau đó import file [`src/database/init.sql`](src/database/init.sql).
3. *(Tùy chọn)* Nạp dữ liệu mẫu 57 nhân sự và dữ liệu lịch sử:
   ```bash
   npm run seed
   ```
   *(Cấu hình kết nối MySQL có thể chỉnh sửa trong [`src/database/db.js`](src/database/db.js)).*

### Bước 3: Chạy ứng dụng & Kiểm thử
```bash
# Khởi chạy ứng dụng Desktop
npm start

# Chạy bộ kiểm thử tích hợp tự động (26 ca test)
npm test

# Đóng gói file thực thi Windows (.exe)
npm run build
```

---

## 🔑 Tài Khoản Mặc Định

| Tên đăng nhập | Mật khẩu | Vai trò |
| :--- | :--- | :--- |
| `admin` | `123456` | Quản trị viên (Toàn quyền hệ thống) |
| `giamdoc` | `123456` | Ban Giám đốc |
| `nv001` / `nv002`... | `123456` | Trưởng phòng / Nhân viên (sau khi chạy `npm run seed`) |

---

## 📁 Cấu Trúc Thư Mục Dự Án

```text
Do_An_CNPM/
├── main.js                      # Electron Main Process & Auto-Backup Scheduler
├── package.json                 # Khai báo thư viện & scripts (start, build, seed, test)
├── README.md                    # Tài liệu hướng dẫn dự án
├── assets/                      # Icon ứng dụng & ảnh minh họa README
├── backups/                     # Thư mục lưu tệp sao lưu database (.sql)
├── uploads/contracts/           # Thư mục lưu tệp hợp đồng lao động đính kèm
├── renderer/                    # Tiến trình giao diện (Frontend)
│   ├── index.html               # Màn hình đăng nhập
│   ├── app.html                 # Giao diện làm việc chính
│   ├── css/                     # login.css, app.css
│   └── js/                      # 14 module điều khiển giao diện
└── src/                         # Tiến trình chính (Backend)
    ├── preload.js               # Cầu nối bảo mật IPC (window.api)
    ├── ipc/handlers.js          # Đăng ký IPC handlers & middleware RBAC
    ├── database/
    │   ├── db.js                # Kết nối MySQL Connection Pool
    │   ├── init.sql             # Kịch bản DDL đầy đủ 15 bảng của hệ thống
    │   ├── seed.js              # Kịch bản nạp dữ liệu mẫu
    │   └── khaoSatTest.js       # Bộ kiểm thử tự động 26 ca test
    └── modules/                 # 14 module xử lý nghiệp vụ Backend
```
