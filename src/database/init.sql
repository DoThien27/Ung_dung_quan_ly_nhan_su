-- DROP DATABASE IF EXISTS `quanlynhansu`;
-- CREATE DATABASE IF NOT EXISTS `quanlynhansu` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE `quanlynhansu`;

-- Xóa bảng (CHỈ dùng khi cần RESET toàn bộ - bỏ comment dòng dưới)
-- SET FOREIGN_KEY_CHECKS = 0;
-- DROP TABLE IF EXISTS `lich_su_he_thong`;
-- DROP TABLE IF EXISTS `trang_thai_thang`;
-- DROP TABLE IF EXISTS `bang_luong`;
-- DROP TABLE IF EXISTS `cham_cong`;
-- DROP TABLE IF EXISTS `tai_khoan`;
-- DROP TABLE IF EXISTS `nhan_vien`;
-- DROP TABLE IF EXISTS `chuc_vu`;
-- DROP TABLE IF EXISTS `phong_ban`;
-- SET FOREIGN_KEY_CHECKS = 1;



-- 1. Bảng Phòng ban
CREATE TABLE IF NOT EXISTS `phong_ban` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ma_phong_ban` VARCHAR(20) UNIQUE NOT NULL,
  `ten_phong_ban` VARCHAR(100) NOT NULL,
  `mo_ta` TEXT,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng Chức vụ
CREATE TABLE IF NOT EXISTS `chuc_vu` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ma_chuc_vu` VARCHAR(20) UNIQUE NOT NULL,
  `ten_chuc_vu` VARCHAR(100) NOT NULL,
  `luong_co_ban` DECIMAL(15, 2) DEFAULT 0,
  `mo_ta` TEXT,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng Nhân viên
CREATE TABLE IF NOT EXISTS `nhan_vien` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ma_nhan_vien` VARCHAR(20) UNIQUE NOT NULL,
  `ho_ten` VARCHAR(100) NOT NULL,
  `ngay_sinh` DATE,
  `so_cccd` VARCHAR(20),
  `gioi_tinh` ENUM('Nam', 'Nữ', 'Khác') DEFAULT 'Nam',
  `so_dien_thoai` VARCHAR(15),
  `email` VARCHAR(100),
  `dia_chi` TEXT,
  `phong_ban_id` INT,
  `chuc_vu_id` INT,
  `ngay_vao_lam` DATE,
  `ngay_nghi_viec` DATE,
  `trang_thai` VARCHAR(20) DEFAULT 'dangLam', -- dangLam, nghiViec, tamNghi
  `loai_hop_dong` VARCHAR(50),
  `so_tai_khoan` VARCHAR(30),
  `ngan_hang` VARCHAR(100),
  `nguoi_lien_he_khan_cap` VARCHAR(100),
  `luong_co_ban` DECIMAL(15, 2) DEFAULT 0,
  `anh_dai_dien` VARCHAR(255),
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`phong_ban_id`) REFERENCES `phong_ban`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`chuc_vu_id`) REFERENCES `chuc_vu`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bảng Tài khoản
CREATE TABLE IF NOT EXISTS `tai_khoan` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `nhan_vien_id` INT UNIQUE,
  `ten_dang_nhap` VARCHAR(50) UNIQUE NOT NULL,
  `mat_khau` VARCHAR(255) NOT NULL,
  `quyen` VARCHAR(20) DEFAULT 'nhanvien', -- admin, truongphong, nhanvien
  `trang_thai` TINYINT(1) DEFAULT 1, -- 1: active, 0: locked
  `lan_dang_nhap_cuoi` TIMESTAMP NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`nhan_vien_id`) REFERENCES `nhan_vien`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bảng Chấm công
CREATE TABLE IF NOT EXISTS `cham_cong` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `nhan_vien_id` INT NOT NULL,
  `ngay` DATE NOT NULL,
  `trang_thai` VARCHAR(20) DEFAULT 'diLam', -- diLam, nghi, diMuon, nghiPhep, congTac, veSom, tangCa, thieuCheckIn, thieuCheckOut
  `gio_vao` TIME,
  `gio_ra` TIME,
  `so_gio_lam` DECIMAL(5, 2) DEFAULT 0,
  `so_phut_muon` INT DEFAULT 0,
  `so_phut_ve_som` INT DEFAULT 0,
  `gio_tang_ca` DECIMAL(5, 2) DEFAULT 0,
  `ghi_chu` TEXT,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `unique_nv_ngay` (`nhan_vien_id`, `ngay`),
  FOREIGN KEY (`nhan_vien_id`) REFERENCES `nhan_vien`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bảng Lương
CREATE TABLE IF NOT EXISTS `bang_luong` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `nhan_vien_id` INT NOT NULL,
  `thang` INT NOT NULL,
  `nam` INT NOT NULL,
  `luong_co_ban` DECIMAL(15, 2) DEFAULT 0,
  `phu_cap` DECIMAL(15, 2) DEFAULT 0,
  `thuong` DECIMAL(15, 2) DEFAULT 0,
  `khau_tru` DECIMAL(15, 2) DEFAULT 0,
  `so_ngay_lam` INT DEFAULT 0,
  `so_ngay_nghi` INT DEFAULT 0,
  `tong_luong` DECIMAL(15, 2) DEFAULT 0,
  `trang_thai` VARCHAR(20) DEFAULT 'choThanhToan', -- choThanhToan (Chờ thanh toán), daThanhToan (Đã thanh toán)
  `ghi_chu` TEXT,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `unique_nv_thang_nam` (`nhan_vien_id`, `thang`, `nam`),
  FOREIGN KEY (`nhan_vien_id`) REFERENCES `nhan_vien`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Bảng Trạng thái tháng (Chốt công/lương)
CREATE TABLE IF NOT EXISTS `trang_thai_thang` (
  `thang` INT NOT NULL,
  `nam` INT NOT NULL,
  `chot_cong` TINYINT(1) DEFAULT 0,
  `chot_luong` TINYINT(1) DEFAULT 0,
  PRIMARY KEY (`thang`, `nam`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bảng Lịch sử hệ thống
CREATE TABLE IF NOT EXISTS `lich_su_he_thong` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `tai_khoan_id` INT,
  `ten_dang_nhap` VARCHAR(50),
  `hanh_dong` VARCHAR(100),
  `doi_tuong` VARCHAR(50),
  `doi_tuong_id` INT,
  `noi_dung` TEXT,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tài khoản Admin mặc định (Mật khẩu: 123456 - Đã hash bằng bcrypt salt 10 rounds)
-- Ghi chú: Dành cho Quản trị viên khởi tạo và cấu hình hệ thống thực tế
INSERT IGNORE INTO `tai_khoan` (ten_dang_nhap, mat_khau, quyen, trang_thai) VALUES
('admin', '$2a$10$xRZgJRs.xWNRYBEI.foOt.KXyc1jZteZ1obWRPbVjeAwzM4JNXy8W', 'admin', 1);

-- ====================================================================
-- SCRIPT NÂNG CẤP DATABASE CHO CÁC PHÂN HỆ MỚI
-- Không xóa hay làm ảnh hưởng bảng hiện có
-- ====================================================================

-- 1. Bảng Đơn Nghỉ Phép (nghi_phep)
CREATE TABLE IF NOT EXISTS `nghi_phep` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ma_don` VARCHAR(30) UNIQUE NOT NULL,
  `nhan_vien_id` INT NOT NULL,
  `loai_nghi` VARCHAR(50) NOT NULL, -- phepNam, nghiOm, viecRieng, khac
  `ngay_bat_dau` DATE NOT NULL,
  `ngay_ket_thuc` DATE NOT NULL,
  `so_ngay_nghi` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
  `ly_do` TEXT NOT NULL,
  `trang_thai` VARCHAR(20) NOT NULL DEFAULT 'choDuyet', -- choDuyet, daDuyet, tuChoi, daHuy
  `nguoi_duyet_id` INT NULL, -- nhan_vien_id hoặc tai_khoan_id của người duyệt
  `ten_nguoi_duyet` VARCHAR(100) NULL,
  `ngay_duyet` DATETIME NULL,
  `ly_do_tu_choi` TEXT NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_np_nv` (`nhan_vien_id`),
  INDEX `idx_np_trang_thai` (`trang_thai`),
  INDEX `idx_np_ngay` (`ngay_bat_dau`, `ngay_ket_thuc`),
  FOREIGN KEY (`nhan_vien_id`) REFERENCES `nhan_vien`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng Hợp Đồng Lao Động (hop_dong)
CREATE TABLE IF NOT EXISTS `hop_dong` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ma_hop_dong` VARCHAR(50) UNIQUE NOT NULL,
  `so_hop_dong` VARCHAR(50) UNIQUE NOT NULL,
  `nhan_vien_id` INT NOT NULL,
  `loai_hop_dong` VARCHAR(100) NOT NULL, -- thuViec, xacDinhThoiHan, khongXacDinhThoiHan, thucTap
  `ngay_ky` DATE NULL,
  `ngay_hieu_luc` DATE NOT NULL,
  `ngay_het_han` DATE NULL, -- NULL đối với hợp đồng không xác định thời hạn
  `chuc_vu_id` INT NULL,
  `chuc_danh` VARCHAR(100) NULL,
  `luong_thoa_thuan` DECIMAL(15, 2) DEFAULT 0,
  `tep_dinh_kem` VARCHAR(255) NULL, -- Tên file hoặc đường dẫn tương đối trong thư mục uploads/contracts/
  `trang_thai` VARCHAR(30) DEFAULT 'dangHieuLuc', -- chuaHieuLuc, dangHieuLuc, sapHetHan, hetHan, daChamDut
  `ly_do_cham_dut` TEXT NULL,
  `ngay_cham_dut` DATE NULL,
  `ghi_chu` TEXT NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_hd_nv` (`nhan_vien_id`),
  INDEX `idx_hd_trang_thai` (`trang_thai`),
  INDEX `idx_hd_het_han` (`ngay_het_han`),
  FOREIGN KEY (`nhan_vien_id`) REFERENCES `nhan_vien`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`chuc_vu_id`) REFERENCES `chuc_vu`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng Lịch sử Hợp Đồng (Gia hạn / Chấm dứt)
CREATE TABLE IF NOT EXISTS `lich_su_hop_dong` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `hop_dong_id` INT NOT NULL,
  `loai_thao_tac` VARCHAR(50) NOT NULL, -- GIA_HAN, CHAM_DUT, TAO_MOI, CAP_NHAT
  `ngay_hieu_luc_moi` DATE NULL,
  `ngay_het_han_moi` DATE NULL,
  `luong_moi` DECIMAL(15, 2) NULL,
  `noi_dung` TEXT NULL,
  `nguoi_thuc_hien` VARCHAR(100) NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`hop_dong_id`) REFERENCES `hop_dong`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bảng Lịch sử Sao lưu & Khôi phục Database
CREATE TABLE IF NOT EXISTS `lich_su_sao_luu` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ten_tep` VARCHAR(255) NOT NULL,
  `duong_dan` TEXT NOT NULL,
  `dung_luong_bytes` BIGINT DEFAULT 0,
  `loai_thao_tac` VARCHAR(30) NOT NULL, -- SAO_LUU, KHOI_PHUC
  `trang_thai` VARCHAR(30) NOT NULL, -- THANH_CONG, THAT_BAI
  `nguoi_thuc_hien` VARCHAR(100) NULL,
  `ghi_chu` TEXT NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bảng Chính sách Lịch làm việc & Tiền lương
CREATE TABLE IF NOT EXISTS `chinh_sach_cong_ty` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ma_chinh_sach` VARCHAR(50) UNIQUE NOT NULL,
  `ten_chinh_sach` VARCHAR(150) NOT NULL,
  `che_do_lam_viec` VARCHAR(20) DEFAULT '6_NGAY', -- '6_NGAY': T2-T7 nghỉ CN, '5_NGAY': T2-T6 nghỉ T7,CN
  `gio_vao_chuan` TIME DEFAULT '08:00:00',
  `gio_ra_chuan` TIME DEFAULT '17:00:00',
  `nghi_trua_bat_dau` TIME DEFAULT '12:00:00',
  `nghi_trua_ket_thuc` TIME DEFAULT '13:00:00',
  `so_gio_chuan_ngay` DECIMAL(4, 2) DEFAULT 8.00,
  `he_so_ot_ngay_thuong` DECIMAL(4, 2) DEFAULT 1.50,
  `he_so_ot_ngay_nghi` DECIMAL(4, 2) DEFAULT 2.00,
  `he_so_ot_ngay_le` DECIMAL(4, 2) DEFAULT 3.00,
  `phu_cap_mac_dinh` DECIMAL(15, 2) DEFAULT 1000000.00,
  `thuong_chuyen_can` DECIMAL(15, 2) DEFAULT 2000000.00,
  `thuong_co_ban` DECIMAL(15, 2) DEFAULT 500000.00,
  `so_cong_chuyen_can` INT DEFAULT 22,
  `phat_nghi_khong_phep` DECIMAL(15, 2) DEFAULT 300000.00,
  `ty_le_bhxh_nv` DECIMAL(5, 2) DEFAULT 8.00,
  `ty_le_bhyt_nv` DECIMAL(5, 2) DEFAULT 1.50,
  `ty_le_bhtn_nv` DECIMAL(5, 2) DEFAULT 1.00,
  `giam_tru_ban_than` DECIMAL(15, 2) DEFAULT 11000000.00,
  `giam_tru_phu_thuoc` DECIMAL(15, 2) DEFAULT 4400000.00,
  `ngay_hieu_luc` DATE NOT NULL,
  `ngay_het_han` DATE NULL,
  `trang_thai` TINYINT(1) DEFAULT 1,
  `nguoi_cap_nhat` VARCHAR(100) NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bảng Ngày lễ trong năm (Được nghỉ hưởng lương)
CREATE TABLE IF NOT EXISTS `ngay_le` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `ngay` DATE NOT NULL UNIQUE,
  `ten_ngay_le` VARCHAR(150) NOT NULL,
  `he_so_luong` DECIMAL(4, 2) DEFAULT 1.00,
  `ghi_chu` TEXT NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Bảng Lịch sử Tính toán Bảng lương (Lưu vết từng phiên bản tính)
CREATE TABLE IF NOT EXISTS `lich_su_tinh_luong` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `bang_luong_id` INT NOT NULL,
  `nhan_vien_id` INT NOT NULL,
  `thang` INT NOT NULL,
  `nam` INT NOT NULL,
  `lan_tinh` INT DEFAULT 1,
  `cong_chuan` INT DEFAULT 26,
  `cong_thuc_te` DECIMAL(5, 2) DEFAULT 0,
  `cong_huong_luong` DECIMAL(5, 2) DEFAULT 0,
  `cong_tinh_luong` DECIMAL(5, 2) DEFAULT 0,
  `luong_co_ban` DECIMAL(15, 2) DEFAULT 0,
  `luong_theo_cong` DECIMAL(15, 2) DEFAULT 0,
  `phu_cap` DECIMAL(15, 2) DEFAULT 0,
  `thuong_chuyen_can` DECIMAL(15, 2) DEFAULT 0,
  `thuong_khac` DECIMAL(15, 2) DEFAULT 0,
  `luong_ot` DECIMAL(15, 2) DEFAULT 0,
  `tong_thu_nhap` DECIMAL(15, 2) DEFAULT 0,
  `bhxh_nv` DECIMAL(15, 2) DEFAULT 0,
  `bhyt_nv` DECIMAL(15, 2) DEFAULT 0,
  `bhtn_nv` DECIMAL(15, 2) DEFAULT 0,
  `thue_tncn` DECIMAL(15, 2) DEFAULT 0,
  `khau_tru_khac` DECIMAL(15, 2) DEFAULT 0,
  `tong_khau_tru` DECIMAL(15, 2) DEFAULT 0,
  `thuc_linh` DECIMAL(15, 2) DEFAULT 0,
  `nguoi_tinh` VARCHAR(100) NULL,
  `ly_do_tinh_lai` TEXT NULL,
  `ngay_tao` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ls_bl` (`bang_luong_id`),
  INDEX `idx_ls_nv_thang` (`nhan_vien_id`, `thang`, `nam`),
  FOREIGN KEY (`bang_luong_id`) REFERENCES `bang_luong`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Nạp chính sách mặc định nếu chưa có
INSERT IGNORE INTO `chinh_sach_cong_ty` 
(ma_chinh_sach, ten_chinh_sach, che_do_lam_viec, gio_vao_chuan, gio_ra_chuan, nghi_trua_bat_dau, nghi_trua_ket_thuc, so_gio_chuan_ngay, he_so_ot_ngay_thuong, he_so_ot_ngay_nghi, he_so_ot_ngay_le, phu_cap_mac_dinh, thuong_chuyen_can, thuong_co_ban, so_cong_chuyen_can, phat_nghi_khong_phep, ty_le_bhxh_nv, ty_le_bhyt_nv, ty_le_bhtn_nv, giam_tru_ban_than, giam_tru_phu_thuoc, ngay_hieu_luc, trang_thai)
VALUES
('CHINH_SACH_CHUAN', 'Chính sách làm việc 6 ngày/tuần & Tiền lương tiêu chuẩn', '6_NGAY', '08:00:00', '17:00:00', '12:00:00', '13:00:00', 8.00, 1.50, 2.00, 3.00, 1000000.00, 2000000.00, 500000.00, 22, 300000.00, 8.00, 1.50, 1.00, 11000000.00, 4400000.00, '2024-01-01', 1);

-- Nạp danh mục ngày lễ tiêu biểu trong năm 2026 (Theo luật Lao động Việt Nam)
INSERT IGNORE INTO `ngay_le` (ngay, ten_ngay_le, he_so_luong, ghi_chu) VALUES
('2026-01-01', 'Tết Dương Lịch 2026', 1.00, 'Nghỉ 1 ngày hưởng nguyên lương'),
('2026-02-16', 'Tết Nguyên Đán (29 Tết)', 1.00, 'Nghỉ Tết Âm lịch'),
('2026-02-17', 'Tết Nguyên Đán (30 Tết)', 1.00, 'Nghỉ Tết Âm lịch'),
('2026-02-18', 'Tết Nguyên Đán (Mùng 1 Tết)', 1.00, 'Nghỉ Tết Âm lịch'),
('2026-02-19', 'Tết Nguyên Đán (Mùng 2 Tết)', 1.00, 'Nghỉ Tết Âm lịch'),
('2026-02-20', 'Tết Nguyên Đán (Mùng 3 Tết)', 1.00, 'Nghỉ Tết Âm lịch'),
('2026-04-26', 'Giỗ Tổ Hùng Vương (10/3 ÂL)', 1.00, 'Nghỉ lễ Giỗ Tổ'),
('2026-04-30', 'Ngày Giải phóng miền Nam 30/4', 1.00, 'Nghỉ lễ 30/4'),
('2026-05-01', 'Ngày Quốc tế Lao động 1/5', 1.00, 'Nghỉ lễ 1/5'),
('2026-09-02', 'Quốc khánh 2/9', 1.00, 'Nghỉ lễ Quốc khánh'),
('2026-09-03', 'Nghỉ liền kề Quốc khánh', 1.00, 'Nghỉ theo quy định Chính phủ');
