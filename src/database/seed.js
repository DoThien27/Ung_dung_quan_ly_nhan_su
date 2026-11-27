/**
 * seed_chuan_3nam.js
 *
 * SCRIPT KHỞI TẠO LẠI CƠ SỞ DỮ LIỆU CHUẨN DOANH NGHIỆP:
 * 1. 8 Phòng ban (KHÔNG có phòng giám đốc):
 *    - Phòng Nhân Sự       (PB001)
 *    - Phòng Kế Toán       (PB002)
 *    - Phòng Kỹ Thuật      (PB003)
 *    - Phòng Kinh Doanh    (PB004)
 *    - Phòng Marketing     (PB005)
 *    - Phòng Hành Chính    (PB006)
 *    - Phòng Vận Hành      (PB007)
 *    - Phòng Pháp Chế      (PB008)
 * 2. Mỗi phòng ban có đúng 1 Trưởng phòng.
 * 3. 1 Tài khoản Admin độc lập KHÔNG liên kết nhân viên nào (nhan_vien_id = NULL).
 * 4. ~56 nhân viên thực tế (mỗi phòng: 1 Trưởng phòng + 4-6 Nhân viên + 1 Thực tập).
 * 5. Dữ liệu chấm công & bảng lương 3 NĂM: 11/2023 → 10/2026 (36 tháng).
 * 6. Batch insert tốc độ cao.
 */

'use strict';
const mysql  = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs     = require('fs');
const path   = require('path');

const DB_CONFIG = {
  host:               'localhost',
  port:               3306,
  user:               'root',
  password:           '',
  database:           'quanlynhansu',
  multipleStatements: true,
  charset:            'utf8mb4',
};

// bcrypt hash của "123456"
const HASH_123456 = bcrypt.hashSync('123456', 10);

const pad2 = n => String(n).padStart(2, '0');
const pad3 = n => String(n).padStart(3, '0');
const pad4 = n => String(n).padStart(4, '0');

function fmtDate(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }
function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
function isSunday(y, m, d) { return new Date(y, m - 1, d).getDay() === 0; }

function tinhThueTNCN(taxable) {
  if (taxable <= 0)          return 0;
  if (taxable <= 5000000)    return Math.round(taxable * 0.05);
  if (taxable <= 10000000)   return Math.round(250000  + (taxable - 5000000)  * 0.10);
  if (taxable <= 18000000)   return Math.round(750000  + (taxable - 10000000) * 0.15);
  if (taxable <= 32000000)   return Math.round(1950000 + (taxable - 18000000) * 0.20);
  if (taxable <= 52000000)   return Math.round(4750000 + (taxable - 32000000) * 0.25);
  if (taxable <= 80000000)   return Math.round(9750000 + (taxable - 52000000) * 0.30);
  return Math.round(18150000 + (taxable - 80000000) * 0.35);
}

// ═══════════════════════════════════════════════════════════════
// 8 PHÒNG BAN (KHÔNG có phòng giám đốc)
// ═══════════════════════════════════════════════════════════════
const PHONG_BAN = [
  { ma: 'PB001', ten: 'Phòng Nhân Sự',     mo_ta: 'Quản lý nhân sự, tuyển dụng, đào tạo và phát triển nhân lực doanh nghiệp' },
  { ma: 'PB002', ten: 'Phòng Kế Toán',     mo_ta: 'Quản lý tài chính, hạch toán kế toán, báo cáo tài chính doanh nghiệp' },
  { ma: 'PB003', ten: 'Phòng Kỹ Thuật',    mo_ta: 'Nghiên cứu, phát triển phần mềm, quản trị hạ tầng CNTT' },
  { ma: 'PB004', ten: 'Phòng Kinh Doanh',  mo_ta: 'Kinh doanh, phát triển khách hàng, quản lý dự án thương mại' },
  { ma: 'PB005', ten: 'Phòng Marketing',   mo_ta: 'Truyền thông thương hiệu, tiếp thị số và quan hệ công chúng' },
  { ma: 'PB006', ten: 'Phòng Hành Chính',  mo_ta: 'Quản lý văn phòng, hành chính tổng hợp và hỗ trợ nội bộ' },
  { ma: 'PB007', ten: 'Phòng Vận Hành',    mo_ta: 'Quản lý vận hành hệ thống, giám sát quy trình và chất lượng dịch vụ' },
  { ma: 'PB008', ten: 'Phòng Pháp Chế',    mo_ta: 'Tư vấn pháp lý, soạn thảo hợp đồng và đảm bảo tuân thủ pháp luật' },
];

// Chức vụ
const CHUC_VU = [
  { ma: 'CV001', ten: 'Trưởng phòng', luong: 32000000, cap_bac: 'quanly',   mo_ta: 'Quản lý và điều hành cấp phòng ban' },
  { ma: 'CV002', ten: 'Nhân viên',    luong: 16000000, cap_bac: 'nhanvien', mo_ta: 'Nhân viên chuyên môn chính thức' },
  { ma: 'CV003', ten: 'Thực tập',     luong:  5000000, cap_bac: 'thucTap',  mo_ta: 'Nhân viên thực tập sinh tiềm năng' },
  { ma: 'CV004', ten: 'Giám đốc',     luong: 50000000, cap_bac: 'giamDoc',  mo_ta: 'Ban Giám Đốc điều hành cấp cao' },
];

// ═══════════════════════════════════════════════════════════════
// 57 NHÂN SỰ THỰC TẾ — 8 PHÒNG BAN + BAN GIÁM ĐỐC
// pbIdx: 0=NS,1=KT,2=KyThuat,3=KD,4=MKT,5=HC,6=VH,7=PC, null=Ban Giám Đốc
// cvIdx: 0=TP,1=NV,2=TT,3=GĐ
// ═══════════════════════════════════════════════════════════════
const NHAN_SU_DATA = [
  // ── PHÒNG NHÂN SỰ (PB001) — 7 người ──
  { ma:'NV001', ten:'Trần Thị Mai Phương',    gt:'Nữ',  ns:'1988-05-14', sdt:'0912001001', pbIdx:0, cvIdx:0, lcb:34000000, npt:1, vao:'2021-03-01', dc:'45 Trần Duy Hưng, Cầu Giấy, Hà Nội',          stk:'10100100101', nh:'Vietcombank',  lh:'Nguyễn Văn Minh (Chồng)',       cccd:'001088005141' },
  { ma:'NV002', ten:'Nguyễn Văn Tuấn',        gt:'Nam', ns:'1993-08-20', sdt:'0912001002', pbIdx:0, cvIdx:1, lcb:18000000, npt:0, vao:'2022-06-15', dc:'79 Cầu Giấy, Hà Nội',                          stk:'10100100102', nh:'Techcombank',  lh:'Nguyễn Văn An (Bố)',            cccd:'001093082001' },
  { ma:'NV003', ten:'Lê Thu Hương',           gt:'Nữ',  ns:'1995-11-12', sdt:'0912001003', pbIdx:0, cvIdx:1, lcb:17000000, npt:1, vao:'2022-09-10', dc:'120 Xuân Thủy, Cầu Giấy, Hà Nội',             stk:'10100100103', nh:'MB Bank',      lh:'Lê Khắc Bình (Bố)',             cccd:'001095111201' },
  { ma:'NV004', ten:'Phạm Minh Đức',          gt:'Nam', ns:'1996-03-25', sdt:'0912001004', pbIdx:0, cvIdx:1, lcb:16500000, npt:0, vao:'2023-01-10', dc:'Times City, Hai Bà Trưng, Hà Nội',             stk:'10100100104', nh:'VietinBank',   lh:'Phạm Hữu Nam (Bố)',             cccd:'001096032501' },
  { ma:'NV005', ten:'Hoàng Thùy Linh',        gt:'Nữ',  ns:'1997-09-08', sdt:'0912001005', pbIdx:0, cvIdx:1, lcb:16000000, npt:0, vao:'2023-05-15', dc:'21 Phố Huế, Hoàn Kiếm, Hà Nội',               stk:'10100100105', nh:'VPBank',       lh:'Hoàng Kim Tuyết (Mẹ)',          cccd:'001097090801' },
  { ma:'NV006', ten:'Vũ Thị Lan Anh',         gt:'Nữ',  ns:'1998-04-17', sdt:'0912001006', pbIdx:0, cvIdx:1, lcb:15500000, npt:0, vao:'2023-10-01', dc:'Chùa Bộc, Đống Đa, Hà Nội',                   stk:'10100100106', nh:'Techcombank',  lh:'Vũ Đình Long (Bố)',             cccd:'001098041701' },
  { ma:'NV007', ten:'Đặng Ngọc Ánh',          gt:'Nữ',  ns:'2001-04-18', sdt:'0912001007', pbIdx:0, cvIdx:2, lcb: 5500000, npt:0, vao:'2024-02-15', dc:'Nguyễn Chí Thanh, Đống Đa, Hà Nội',           stk:'10100100107', nh:'ACB',          lh:'Đặng Đình Dũng (Bố)',           cccd:'001101041801' },

  // ── PHÒNG KẾ TOÁN (PB002) — 7 người ──
  { ma:'NV008', ten:'Nguyễn Thị Bích Ngọc',  gt:'Nữ',  ns:'1987-10-05', sdt:'0912002001', pbIdx:1, cvIdx:0, lcb:36000000, npt:2, vao:'2021-01-10', dc:'KĐT Mỹ Đình 2, Nam Từ Liêm, Hà Nội',          stk:'10200200101', nh:'Vietcombank',  lh:'Trần Văn Hùng (Chồng)',         cccd:'001187100501' },
  { ma:'NV009', ten:'Bùi Tiến Dũng',         gt:'Nam', ns:'1992-06-18', sdt:'0912002002', pbIdx:1, cvIdx:1, lcb:19000000, npt:1, vao:'2022-07-01', dc:'Goldmark City, Phú Diễn, Hà Nội',               stk:'10200200102', nh:'BIDV',         lh:'Bùi Văn Thành (Bố)',            cccd:'001192061801' },
  { ma:'NV010', ten:'Đỗ Thị Thu Thảo',       gt:'Nữ',  ns:'1994-12-30', sdt:'0912002003', pbIdx:1, cvIdx:1, lcb:17500000, npt:0, vao:'2022-11-15', dc:'102 Trường Chinh, Đống Đa, Hà Nội',            stk:'10200200103', nh:'MB Bank',      lh:'Đỗ Quang Dũng (Bố)',            cccd:'001194123001' },
  { ma:'NV011', ten:'Vũ Quốc Anh',           gt:'Nam', ns:'1995-02-14', sdt:'0912002004', pbIdx:1, cvIdx:1, lcb:17000000, npt:0, vao:'2023-03-10', dc:'Lạc Long Quân, Tây Hồ, Hà Nội',                stk:'10200200104', nh:'Techcombank',  lh:'Vũ Thị Hòa (Mẹ)',              cccd:'001195021401' },
  { ma:'NV012', ten:'Trần Kim Ngân',          gt:'Nữ',  ns:'1998-07-22', sdt:'0912002005', pbIdx:1, cvIdx:1, lcb:16000000, npt:0, vao:'2023-08-01', dc:'Nguyễn Văn Cừ, Long Biên, Hà Nội',             stk:'10200200105', nh:'VietinBank',   lh:'Trần Minh Hải (Bố)',            cccd:'001198072201' },
  { ma:'NV013', ten:'Lý Thanh Tùng',         gt:'Nam', ns:'1999-01-05', sdt:'0912002006', pbIdx:1, cvIdx:1, lcb:15500000, npt:0, vao:'2024-01-15', dc:'Đội Cấn, Ba Đình, Hà Nội',                      stk:'10200200106', nh:'VPBank',       lh:'Lý Văn Hóa (Bố)',              cccd:'001199010501' },
  { ma:'NV014', ten:'Phan Minh Quân',         gt:'Nam', ns:'2002-11-08', sdt:'0912002007', pbIdx:1, cvIdx:2, lcb: 5500000, npt:0, vao:'2024-04-01', dc:'Gia Lâm, Hà Nội',                               stk:'10200200107', nh:'ACB',          lh:'Phan Văn Đức (Bố)',             cccd:'001202110801' },

  // ── PHÒNG KỸ THUẬT (PB003) — 8 người ──
  { ma:'NV015', ten:'Lê Khắc Quốc Bảo',      gt:'Nam', ns:'1986-09-17', sdt:'0912003001', pbIdx:2, cvIdx:0, lcb:38000000, npt:2, vao:'2021-02-01', dc:'Ecopark, Văn Giang, Hưng Yên',                  stk:'10300300101', nh:'Techcombank',  lh:'Nguyễn Bích Lan (Vợ)',          cccd:'001186091701' },
  { ma:'NV016', ten:'Trần Đức Nam',           gt:'Nam', ns:'1991-04-12', sdt:'0912003002', pbIdx:2, cvIdx:1, lcb:23000000, npt:1, vao:'2021-05-15', dc:'Hoàng Quốc Việt, Cầu Giấy, Hà Nội',            stk:'10300300102', nh:'Vietcombank',  lh:'Trần Đình Quang (Bố)',          cccd:'001191041201' },
  { ma:'NV017', ten:'Nguyễn Hữu Cường',       gt:'Nam', ns:'1993-01-25', sdt:'0912003003', pbIdx:2, cvIdx:1, lcb:21000000, npt:0, vao:'2021-09-20', dc:'Lê Văn Lương, Thanh Xuân, Hà Nội',             stk:'10300300103', nh:'MB Bank',      lh:'Nguyễn Thị Hoa (Mẹ)',          cccd:'001193012501' },
  { ma:'NV018', ten:'Phạm Thanh Tùng',        gt:'Nam', ns:'1994-07-09', sdt:'0912003004', pbIdx:2, cvIdx:1, lcb:20000000, npt:0, vao:'2022-03-01', dc:'Nguyễn Trãi, Thanh Xuân, Hà Nội',              stk:'10300300104', nh:'Techcombank',  lh:'Phạm Văn Tuấn (Bố)',            cccd:'001194070901' },
  { ma:'NV019', ten:'Vũ Đức Thắng',           gt:'Nam', ns:'1995-10-15', sdt:'0912003005', pbIdx:2, cvIdx:1, lcb:19500000, npt:0, vao:'2022-07-15', dc:'Đại Mỗ, Nam Từ Liêm, Hà Nội',                  stk:'10300300105', nh:'BIDV',         lh:'Vũ Quang Huy (Bố)',             cccd:'001195101501' },
  { ma:'NV020', ten:'Đỗ Minh Tuấn',           gt:'Nam', ns:'1997-03-28', sdt:'0912003006', pbIdx:2, cvIdx:1, lcb:18500000, npt:0, vao:'2023-01-10', dc:'Cổ Nhuế, Bắc Từ Liêm, Hà Nội',                stk:'10300300106', nh:'VPBank',       lh:'Đỗ Văn Thành (Bố)',             cccd:'001197032801' },
  { ma:'NV021', ten:'Mai Thị Thanh Thủy',     gt:'Nữ',  ns:'1998-06-14', sdt:'0912003007', pbIdx:2, cvIdx:1, lcb:17500000, npt:0, vao:'2023-06-01', dc:'Phạm Văn Đồng, Bắc Từ Liêm, Hà Nội',          stk:'10300300107', nh:'VietinBank',   lh:'Mai Xuân Vinh (Bố)',            cccd:'001198061401' },
  { ma:'NV022', ten:'Ngô Việt Hoàng',         gt:'Nam', ns:'2001-08-20', sdt:'0912003008', pbIdx:2, cvIdx:2, lcb: 6000000, npt:0, vao:'2024-02-01', dc:'Tây Mỗ, Nam Từ Liêm, Hà Nội',                  stk:'10300300108', nh:'Techcombank',  lh:'Ngô Văn Sơn (Bố)',              cccd:'001201082001' },

  // ── PHÒNG KINH DOANH (PB004) — 7 người ──
  { ma:'NV023', ten:'Phạm Hoàng Hải',         gt:'Nam', ns:'1989-11-23', sdt:'0912004001', pbIdx:3, cvIdx:0, lcb:35000000, npt:1, vao:'2021-04-01', dc:'KĐT Kinh Bắc, TP. Bắc Ninh',                   stk:'10400400101', nh:'Vietcombank',  lh:'Nguyễn Thu Thủy (Vợ)',          cccd:'001189112301' },
  { ma:'NV024', ten:'Nguyễn Thành Trung',     gt:'Nam', ns:'1992-05-19', sdt:'0912004002', pbIdx:3, cvIdx:1, lcb:19500000, npt:1, vao:'2021-08-15', dc:'Quế Võ, Bắc Ninh',                              stk:'10400400102', nh:'Techcombank',  lh:'Nguyễn Hữu An (Bố)',            cccd:'001192051901' },
  { ma:'NV025', ten:'Dương Thị Phương Thảo',  gt:'Nữ',  ns:'1995-08-04', sdt:'0912004003', pbIdx:3, cvIdx:1, lcb:18000000, npt:0, vao:'2022-02-20', dc:'Lạch Tray, Ngô Quyền, Hải Phòng',              stk:'10400400103', nh:'MB Bank',      lh:'Dương Văn Hải (Bố)',            cccd:'001195080401' },
  { ma:'NV026', ten:'Lê Văn Đạt',             gt:'Nam', ns:'1996-12-11', sdt:'0912004004', pbIdx:3, cvIdx:1, lcb:17000000, npt:0, vao:'2022-06-01', dc:'Lê Hồng Phong, Hải An, Hải Phòng',             stk:'10400400104', nh:'VietinBank',   lh:'Lê Khắc Toàn (Bố)',             cccd:'001196121101' },
  { ma:'NV027', ten:'Bùi Thị Thanh Tâm',      gt:'Nữ',  ns:'1998-02-17', sdt:'0912004005', pbIdx:3, cvIdx:1, lcb:16000000, npt:0, vao:'2023-01-15', dc:'234 Trần Phú, TP. Hải Dương',                  stk:'10400400105', nh:'ACB',          lh:'Bùi Văn Dũng (Bố)',             cccd:'001198021701' },
  { ma:'NV028', ten:'Trịnh Văn Hùng',         gt:'Nam', ns:'1999-07-30', sdt:'0912004006', pbIdx:3, cvIdx:1, lcb:15500000, npt:0, vao:'2023-07-10', dc:'Chí Linh, Hải Dương',                           stk:'10400400106', nh:'VPBank',       lh:'Trịnh Đức Lợi (Bố)',            cccd:'001199073001' },
  { ma:'NV029', ten:'Vũ Tiến Thành',          gt:'Nam', ns:'2002-05-24', sdt:'0912004007', pbIdx:3, cvIdx:2, lcb: 5000000, npt:0, vao:'2024-03-15', dc:'Hải Dương, Hải Phòng',                          stk:'10400400107', nh:'Techcombank',  lh:'Vũ Đức Nam (Bố)',               cccd:'001202052401' },

  // ── PHÒNG MARKETING (PB005) — 6 người ──
  { ma:'NV030', ten:'Vũ Hoài Linh',           gt:'Nữ',  ns:'1990-07-07', sdt:'0912005001', pbIdx:4, cvIdx:0, lcb:33000000, npt:1, vao:'2021-03-15', dc:'Liễu Giai, Ba Đình, Hà Nội',                   stk:'10500500101', nh:'Vietcombank',  lh:'Nguyễn Anh Tuấn (Chồng)',       cccd:'001190070701' },
  { ma:'NV031', ten:'Nguyễn Quang Huy',       gt:'Nam', ns:'1994-09-14', sdt:'0912005002', pbIdx:4, cvIdx:1, lcb:18500000, npt:0, vao:'2022-01-05', dc:'Hoàng Hoa Thám, Ba Đình, Hà Nội',              stk:'10500500102', nh:'MB Bank',      lh:'Nguyễn Văn Minh (Bố)',          cccd:'001194091401' },
  { ma:'NV032', ten:'Trần Thị Thu Trang',     gt:'Nữ',  ns:'1996-01-29', sdt:'0912005003', pbIdx:4, cvIdx:1, lcb:17500000, npt:0, vao:'2022-05-10', dc:'Thụy Khuê, Tây Hồ, Hà Nội',                   stk:'10500500103', nh:'Techcombank',  lh:'Trần Văn Cúc (Bố)',             cccd:'001196012901' },
  { ma:'NV033', ten:'Phạm Thùy Dương',        gt:'Nữ',  ns:'1997-06-18', sdt:'0912005004', pbIdx:4, cvIdx:1, lcb:16500000, npt:0, vao:'2023-02-01', dc:'Võng Thị, Tây Hồ, Hà Nội',                    stk:'10500500104', nh:'VietinBank',   lh:'Phạm Hữu Long (Bố)',            cccd:'001197061801' },
  { ma:'NV034', ten:'Đinh Mạnh Cường',        gt:'Nam', ns:'1999-03-22', sdt:'0912005005', pbIdx:4, cvIdx:1, lcb:15500000, npt:0, vao:'2023-09-01', dc:'Nhật Tân, Tây Hồ, Hà Nội',                     stk:'10500500105', nh:'BIDV',         lh:'Đinh Văn Thắng (Bố)',           cccd:'001199032201' },
  { ma:'NV035', ten:'Lê Minh Anh',            gt:'Nữ',  ns:'2001-10-30', sdt:'0912005006', pbIdx:4, cvIdx:2, lcb: 5000000, npt:0, vao:'2024-02-01', dc:'Nghi Tàm, Tây Hồ, Hà Nội',                    stk:'10500500106', nh:'Techcombank',  lh:'Lê Khắc Sơn (Bố)',              cccd:'001201103001' },

  // ── PHÒNG HÀNH CHÍNH (PB006) — 6 người ──
  { ma:'NV036', ten:'Ngô Thị Thanh Hà',       gt:'Nữ',  ns:'1985-04-20', sdt:'0912006001', pbIdx:5, cvIdx:0, lcb:32000000, npt:2, vao:'2021-01-05', dc:'Khương Trung, Thanh Xuân, Hà Nội',              stk:'10600600101', nh:'Vietcombank',  lh:'Phùng Trọng Nam (Chồng)',       cccd:'001185042001' },
  { ma:'NV037', ten:'Lê Văn Hải',             gt:'Nam', ns:'1991-12-10', sdt:'0912006002', pbIdx:5, cvIdx:1, lcb:16500000, npt:1, vao:'2022-03-01', dc:'Trung Hòa, Cầu Giấy, Hà Nội',                  stk:'10600600102', nh:'BIDV',         lh:'Lê Thị Mai (Mẹ)',               cccd:'001191121001' },
  { ma:'NV038', ten:'Trần Thị Hồng Nhung',    gt:'Nữ',  ns:'1994-05-25', sdt:'0912006003', pbIdx:5, cvIdx:1, lcb:15500000, npt:0, vao:'2022-08-15', dc:'Dịch Vọng, Cầu Giấy, Hà Nội',                 stk:'10600600103', nh:'MB Bank',      lh:'Trần Văn Long (Bố)',            cccd:'001194052501' },
  { ma:'NV039', ten:'Phạm Quốc Việt',         gt:'Nam', ns:'1996-08-11', sdt:'0912006004', pbIdx:5, cvIdx:1, lcb:14500000, npt:0, vao:'2023-04-10', dc:'Trần Quý Cáp, Đống Đa, Hà Nội',               stk:'10600600104', nh:'Techcombank',  lh:'Phạm Đình Vũ (Bố)',             cccd:'001196081101' },
  { ma:'NV040', ten:'Nguyễn Thị Xuân',        gt:'Nữ',  ns:'1999-02-28', sdt:'0912006005', pbIdx:5, cvIdx:1, lcb:14000000, npt:0, vao:'2023-10-15', dc:'Hào Nam, Đống Đa, Hà Nội',                     stk:'10600600105', nh:'VPBank',       lh:'Nguyễn Hồng Phúc (Bố)',         cccd:'001199022801' },
  { ma:'NV041', ten:'Đinh Thị Lan',           gt:'Nữ',  ns:'2002-07-15', sdt:'0912006006', pbIdx:5, cvIdx:2, lcb: 5000000, npt:0, vao:'2024-05-01', dc:'Khâm Thiên, Đống Đa, Hà Nội',                  stk:'10600600106', nh:'ACB',          lh:'Đinh Văn Quyết (Bố)',           cccd:'001202071501' },

  // ── PHÒNG VẬN HÀNH (PB007) — 7 người ──
  { ma:'NV042', ten:'Hoàng Minh Khôi',        gt:'Nam', ns:'1988-02-14', sdt:'0912007001', pbIdx:6, cvIdx:0, lcb:33000000, npt:1, vao:'2021-05-01', dc:'Khâm Thiên, Đống Đa, Hà Nội',                   stk:'10700700101', nh:'Vietcombank',  lh:'Phạm Thị Hải (Vợ)',             cccd:'001188021401' },
  { ma:'NV043', ten:'Nguyễn Trọng Tài',       gt:'Nam', ns:'1992-10-05', sdt:'0912007002', pbIdx:6, cvIdx:1, lcb:17500000, npt:0, vao:'2021-11-01', dc:'Giảng Võ, Ba Đình, Hà Nội',                     stk:'10700700102', nh:'Techcombank',  lh:'Nguyễn Hồng Hải (Bố)',          cccd:'001192100501' },
  { ma:'NV044', ten:'Đinh Văn Trường',        gt:'Nam', ns:'1994-03-18', sdt:'0912007003', pbIdx:6, cvIdx:1, lcb:16500000, npt:1, vao:'2022-04-15', dc:'Thành Công, Ba Đình, Hà Nội',                   stk:'10700700103', nh:'MB Bank',      lh:'Đinh Xuân Hòa (Bố)',            cccd:'001194031801' },
  { ma:'NV045', ten:'Lê Thị Mỹ Duyên',        gt:'Nữ',  ns:'1996-07-22', sdt:'0912007004', pbIdx:6, cvIdx:1, lcb:16000000, npt:0, vao:'2022-10-10', dc:'Ngọc Hà, Ba Đình, Hà Nội',                     stk:'10700700104', nh:'VietinBank',   lh:'Lê Văn Khoa (Bố)',              cccd:'001196072201' },
  { ma:'NV046', ten:'Phan Thanh Sơn',         gt:'Nam', ns:'1997-05-30', sdt:'0912007005', pbIdx:6, cvIdx:1, lcb:15500000, npt:0, vao:'2023-03-20', dc:'Phúc Xá, Ba Đình, Hà Nội',                      stk:'10700700105', nh:'BIDV',         lh:'Phan Văn Hà (Bố)',              cccd:'001197053001' },
  { ma:'NV047', ten:'Trương Thị Minh Châu',   gt:'Nữ',  ns:'1999-09-17', sdt:'0912007006', pbIdx:6, cvIdx:1, lcb:14500000, npt:0, vao:'2023-11-05', dc:'Bưởi, Tây Hồ, Hà Nội',                         stk:'10700700106', nh:'VPBank',       lh:'Trương Văn Phát (Bố)',          cccd:'001199091701' },
  { ma:'NV048', ten:'Cao Minh Nhật',          gt:'Nam', ns:'2002-01-09', sdt:'0912007007', pbIdx:6, cvIdx:2, lcb: 5500000, npt:0, vao:'2024-04-10', dc:'Xuân La, Tây Hồ, Hà Nội',                       stk:'10700700107', nh:'Techcombank',  lh:'Cao Văn Toàn (Bố)',             cccd:'001202010901' },

  // ── PHÒNG PHÁP CHẾ (PB008) — 6 người ──
  { ma:'NV049', ten:'Nguyễn Thị Lan Hương',   gt:'Nữ',  ns:'1986-06-25', sdt:'0912008001', pbIdx:7, cvIdx:0, lcb:35000000, npt:2, vao:'2021-06-01', dc:'Lý Thường Kiệt, Hoàn Kiếm, Hà Nội',            stk:'10800800101', nh:'Vietcombank',  lh:'Đỗ Quang Khải (Chồng)',         cccd:'001186062501' },
  { ma:'NV050', ten:'Vũ Trọng Nghĩa',         gt:'Nam', ns:'1991-09-11', sdt:'0912008002', pbIdx:7, cvIdx:1, lcb:19000000, npt:0, vao:'2022-01-20', dc:'Hai Bà Trưng, Hà Nội',                          stk:'10800800102', nh:'Techcombank',  lh:'Vũ Duy Toàn (Bố)',              cccd:'001191091101' },
  { ma:'NV051', ten:'Trần Thị Phương Linh',   gt:'Nữ',  ns:'1993-11-20', sdt:'0912008003', pbIdx:7, cvIdx:1, lcb:18000000, npt:0, vao:'2022-07-15', dc:'Bà Triệu, Hoàn Kiếm, Hà Nội',                  stk:'10800800103', nh:'MB Bank',      lh:'Trần Hồng Hà (Mẹ)',             cccd:'001193112001' },
  { ma:'NV052', ten:'Đinh Xuân Phúc',         gt:'Nam', ns:'1996-04-08', sdt:'0912008004', pbIdx:7, cvIdx:1, lcb:17000000, npt:0, vao:'2023-02-10', dc:'Tràng Tiền, Hoàn Kiếm, Hà Nội',                stk:'10800800104', nh:'VietinBank',   lh:'Đinh Văn Minh (Bố)',            cccd:'001196040801' },
  { ma:'NV053', ten:'Phùng Thị Bảo Châu',     gt:'Nữ',  ns:'1998-08-19', sdt:'0912008005', pbIdx:7, cvIdx:1, lcb:16000000, npt:0, vao:'2023-09-15', dc:'Hàng Bài, Hoàn Kiếm, Hà Nội',                  stk:'10800800105', nh:'ACB',          lh:'Phùng Thanh Hải (Bố)',          cccd:'001198081901' },
  { ma:'NV054', ten:'Ngô Thiên Kim',          gt:'Nữ',  ns:'2001-12-03', sdt:'0912008006', pbIdx:7, cvIdx:2, lcb: 5500000, npt:0, vao:'2024-05-15', dc:'Hàng Trống, Hoàn Kiếm, Hà Nội',                stk:'10800800106', nh:'Techcombank',  lh:'Ngô Văn Hải (Bố)',              cccd:'001201120301' },

  // ── BAN GIÁM ĐỐC (Không thuộc phòng ban) — 3 người ──
  { ma:'GD001', ten:'Nguyễn Thế Nam',         gt:'Nam', ns:'1978-03-12', sdt:'0912999001', pbIdx:null, cvIdx:3, lcb:55000000, npt:2, vao:'2021-01-01', dc:'Vinhomes Riverside, Long Biên, Hà Nội',       stk:'1000000001', nh:'Vietcombank',   lh:'Trần Thu Trang (Vợ)',           cccd:'001078003121', username:'giamdoc' },
  { ma:'GD002', ten:'Phạm Minh Tuấn',         gt:'Nam', ns:'1982-08-25', sdt:'0912999002', pbIdx:null, cvIdx:3, lcb:50000000, npt:1, vao:'2021-01-01', dc:'Ciputra, Tây Hồ, Hà Nội',                   stk:'1000000002', nh:'Techcombank',   lh:'Lê Hồng Nhung (Vợ)',            cccd:'001082008251', username:'giamdoc2' },
  { ma:'GD003', ten:'Lê Thị Hoàng Mai',       gt:'Nữ',  ns:'1984-11-18', sdt:'0912999003', pbIdx:null, cvIdx:3, lcb:48000000, npt:1, vao:'2021-06-01', dc:'Golden Westlake, Thụy Khuê, Tây Hồ, Hà Nội', stk:'1000000003', nh:'MB Bank',       lh:'Đỗ Quang Vinh (Chồng)',         cccd:'001184011181', username:'giamdoc3' },
];

// ═══════════════════════════════════════════════════════════════
// NGÀY LỄ 2023 – 2026 (chuẩn theo Bộ luật Lao động VN 2019)
// ═══════════════════════════════════════════════════════════════
const NGAY_LE_LIST = [
  // 2023
  ['2023-01-01', 'Tết Dương Lịch 2023'],
  ['2023-01-20', 'Tết Nguyên Đán 29 Tết (2023)'],
  ['2023-01-21', 'Tết Nguyên Đán 30 Tết (2023)'],
  ['2023-01-22', 'Tết Nguyên Đán Mùng 1 (2023)'],
  ['2023-01-23', 'Tết Nguyên Đán Mùng 2 (2023)'],
  ['2023-01-24', 'Tết Nguyên Đán Mùng 3 (2023)'],
  ['2023-04-29', 'Giỗ Tổ Hùng Vương 2023'],
  ['2023-04-30', 'Ngày Giải phóng miền Nam 30/4 (2023)'],
  ['2023-05-01', 'Ngày Quốc tế Lao động 1/5 (2023)'],
  ['2023-09-02', 'Quốc khánh 2/9 (2023)'],
  ['2023-09-04', 'Nghỉ liền kề Quốc khánh 2023'],
  // 2024
  ['2024-01-01', 'Tết Dương Lịch 2024'],
  ['2024-02-08', 'Tết Nguyên Đán 29 Tết (2024)'],
  ['2024-02-09', 'Tết Nguyên Đán 30 Tết (2024)'],
  ['2024-02-10', 'Tết Nguyên Đán Mùng 1 (2024)'],
  ['2024-02-11', 'Tết Nguyên Đán Mùng 2 (2024)'],
  ['2024-02-12', 'Tết Nguyên Đán Mùng 3 (2024)'],
  ['2024-04-18', 'Giỗ Tổ Hùng Vương 2024'],
  ['2024-04-30', 'Ngày Giải phóng miền Nam 30/4 (2024)'],
  ['2024-05-01', 'Ngày Quốc tế Lao động 1/5 (2024)'],
  ['2024-09-02', 'Quốc khánh 2/9 (2024)'],
  ['2024-09-03', 'Nghỉ liền kề Quốc khánh 2024'],
  // 2025
  ['2025-01-01', 'Tết Dương Lịch 2025'],
  ['2025-01-28', 'Tết Nguyên Đán 29 Tết (2025)'],
  ['2025-01-29', 'Tết Nguyên Đán 30 Tết (2025)'],
  ['2025-01-30', 'Tết Nguyên Đán Mùng 1 (2025)'],
  ['2025-01-31', 'Tết Nguyên Đán Mùng 2 (2025)'],
  ['2025-02-01', 'Tết Nguyên Đán Mùng 3 (2025)'],
  ['2025-04-07', 'Giỗ Tổ Hùng Vương 2025'],
  ['2025-04-30', 'Ngày Giải phóng miền Nam 30/4 (2025)'],
  ['2025-05-01', 'Ngày Quốc tế Lao động 1/5 (2025)'],
  ['2025-09-02', 'Quốc khánh 2/9 (2025)'],
  ['2025-09-03', 'Nghỉ liền kề Quốc khánh 2025'],
  // 2026
  ['2026-01-01', 'Tết Dương Lịch 2026'],
  ['2026-02-16', 'Tết Nguyên Đán 29 Tết (2026)'],
  ['2026-02-17', 'Tết Nguyên Đán 30 Tết (2026)'],
  ['2026-02-18', 'Tết Nguyên Đán Mùng 1 (2026)'],
  ['2026-02-19', 'Tết Nguyên Đán Mùng 2 (2026)'],
  ['2026-02-20', 'Tết Nguyên Đán Mùng 3 (2026)'],
  ['2026-04-26', 'Giỗ Tổ Hùng Vương 2026'],
  ['2026-04-30', 'Ngày Giải phóng miền Nam 30/4 (2026)'],
  ['2026-05-01', 'Ngày Quốc tế Lao động 1/5 (2026)'],
  ['2026-09-02', 'Quốc khánh 2/9 (2026)'],
  ['2026-09-03', 'Nghỉ liền kề Quốc khánh 2026'],
];

const LE_MAP = new Map(NGAY_LE_LIST.map(([d, t]) => [d, t]));

// ═══════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════
async function main() {
  console.log('═══════════════════════════════════════════════════════════════════════');
  console.log(' KHỞI TẠO CSDL CHUẨN: 8 PHÒNG BAN, 54 NHÂN VIÊN, 3 NĂM DỮ LIỆU ');
  console.log('═══════════════════════════════════════════════════════════════════════\n');

  let conn;
  try {
    conn = await mysql.createConnection(DB_CONFIG);
    console.log('[1/9] Kết nối MySQL XAMPP thành công.');

    // ── Làm sạch CSDL ──
    console.log('[2/9] Làm sạch toàn bộ dữ liệu cũ...');
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    const tablesToClean = [
      'lich_su_tinh_luong', 'bang_luong', 'cham_cong', 'trang_thai_thang',
      'lich_su_hop_dong', 'hop_dong', 'nghi_phep', 'lich_su_he_thong',
      'tai_khoan', 'nhan_vien', 'chuc_vu', 'phong_ban',
      'ngay_le', 'chinh_sach_cong_ty', 'cai_dat_sao_luu', 'lich_su_sao_luu',
    ];
    for (const tbl of tablesToClean) {
      try { await conn.query(`TRUNCATE TABLE \`${tbl}\``); } catch (_) { /* bảng chưa có */ }
    }
    const initSql = fs.readFileSync(path.join(__dirname, 'init.sql'), 'utf8');
    await conn.query(initSql);
    // Đảm bảo các cột mở rộng tồn tại
    const alterStmts = [
      `ALTER TABLE nhan_vien ADD COLUMN IF NOT EXISTS so_nguoi_phu_thuoc INT DEFAULT 0`,
      `ALTER TABLE nhan_vien ADD COLUMN IF NOT EXISTS ngan_hang VARCHAR(100) NULL`,
      `ALTER TABLE chuc_vu   ADD COLUMN IF NOT EXISTS cap_bac VARCHAR(20) NULL`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS ngay_cong_chuan INT DEFAULT 26`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS so_ngay_nghi_huong_luong DECIMAL(4,1) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS so_ngay_nghi_khong_luong DECIMAL(4,1) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS cong_tinh_luong DECIMAL(5,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS luong_theo_cong DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS thuong_chuyen_can DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS luong_ot DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS so_gio_ot DECIMAL(6,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS tong_thu_nhap DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS bhxh_nv DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS bhyt_nv DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS bhtn_nv DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS thue_tncn DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS tong_khau_tru DECIMAL(15,2) DEFAULT 0`,
      `ALTER TABLE bang_luong ADD COLUMN IF NOT EXISTS lan_tinh INT DEFAULT 1`,
      `ALTER TABLE cham_cong  ADD COLUMN IF NOT EXISTS can_xac_minh TINYINT(1) DEFAULT 0`,
      `ALTER TABLE cham_cong  ADD COLUMN IF NOT EXISTS nguoi_dieu_chinh VARCHAR(100) NULL`,
      `ALTER TABLE cham_cong  ADD COLUMN IF NOT EXISTS ly_do_dieu_chinh TEXT NULL`,
    ];
    for (const stmt of alterStmts) {
      try { await conn.query(stmt); } catch (_) {}
    }
    // Gỡ UNIQUE uq_hop_dong_nhan_vien nếu còn tồn tại
    try {
      const [idxHD] = await conn.query(`SHOW INDEX FROM hop_dong WHERE Key_name = 'uq_hop_dong_nhan_vien'`);
      if (idxHD.length > 0) await conn.query(`ALTER TABLE hop_dong DROP INDEX uq_hop_dong_nhan_vien`);
    } catch (_) {}
    console.log('      Schema sẵn sàng.');

    // ── 1. Phòng ban ──
    console.log('[3/9] Nạp 8 Phòng Ban...');
    const pbIdMap = [];
    for (const pb of PHONG_BAN) {
      const [res] = await conn.execute(
        `INSERT INTO phong_ban (ma_phong_ban, ten_phong_ban, mo_ta) VALUES (?, ?, ?)`,
        [pb.ma, pb.ten, pb.mo_ta]
      );
      pbIdMap.push(res.insertId);
    }
    console.log(`      Đã nạp: ${PHONG_BAN.map(p => p.ten).join(', ')}`);

    // ── 2. Chức vụ ──
    console.log('[4/9] Nạp Chức vụ...');
    const cvIdMap = [];
    for (const cv of CHUC_VU) {
      const [res] = await conn.execute(
        `INSERT INTO chuc_vu (ma_chuc_vu, ten_chuc_vu, luong_co_ban, cap_bac, mo_ta) VALUES (?, ?, ?, ?, ?)`,
        [cv.ma, cv.ten, cv.luong, cv.cap_bac, cv.mo_ta]
      );
      cvIdMap.push(res.insertId);
    }

    // ── 3. Nhân sự & Hợp đồng ──
    console.log('[5/9] Nạp 57 Nhân sự & Hợp đồng (8 Trưởng phòng, 38 NV, 8 TT, 3 Giám Đốc)...');
    const employees = [];
    for (let i = 0; i < NHAN_SU_DATA.length; i++) {
      const d    = NHAN_SU_DATA[i];
      const pbId = (d.pbIdx !== null && d.pbIdx !== undefined) ? pbIdMap[d.pbIdx] : null;
      const cvId = cvIdMap[d.cvIdx];

      const [res] = await conn.execute(`
        INSERT INTO nhan_vien (
          ma_nhan_vien, ho_ten, ngay_sinh, so_cccd, gioi_tinh, so_dien_thoai,
          email, dia_chi, phong_ban_id, chuc_vu_id, ngay_vao_lam, trang_thai,
          so_tai_khoan, ngan_hang, nguoi_lien_he_khan_cap, so_nguoi_phu_thuoc, luong_co_ban
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dangLam', ?, ?, ?, ?, ?)
      `, [
        d.ma, d.ten, d.ns, d.cccd, d.gt, d.sdt,
        `${d.ma.toLowerCase()}@techcorp.vn`, d.dc, pbId, cvId, d.vao,
        d.stk, d.nh, d.lh, d.npt, d.lcb
      ]);
      const empId = res.insertId;
      employees.push({ ...d, id: empId, pbId, cvId });

      // Hợp đồng lao động
      const loaiHD    = d.cvIdx === 2 ? 'thucTap' : ((d.cvIdx === 0 || d.cvIdx === 3) ? 'khongXacDinhThoiHan' : 'xacDinhThoiHan');
      const ngayHetHan = loaiHD === 'khongXacDinhThoiHan' ? null : '2028-12-31';
      const maHD      = `HD${pad4(i + 1)}`;
      await conn.execute(`
        INSERT INTO hop_dong (
          ma_hop_dong, so_hop_dong, nhan_vien_id, loai_hop_dong, ngay_ky,
          ngay_hieu_luc, ngay_het_han, chuc_vu_id, chuc_danh, luong_thoa_thuan, trang_thai
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dangHieuLuc')
      `, [
        maHD, maHD, empId, loaiHD, d.vao,
        d.vao, ngayHetHan, cvId, CHUC_VU[d.cvIdx].ten, d.lcb
      ]);
    }
    console.log(`      Đã nạp ${employees.length} nhân sự + ${employees.length} hợp đồng.`);

    // ── 4. Tài khoản ──
    console.log(`[6/9] Nạp Tài khoản (1 Admin + ${employees.length} nhân sự)...`);
    // Admin độc lập
    await conn.execute(`
      INSERT INTO tai_khoan (ten_dang_nhap, mat_khau, quyen, nhan_vien_id, trang_thai)
      VALUES ('admin', ?, 'admin', NULL, 1)
      ON DUPLICATE KEY UPDATE mat_khau=VALUES(mat_khau), quyen='admin', nhan_vien_id=NULL, trang_thai=1
    `, [HASH_123456]);

    for (const emp of employees) {
      let quyen = 'nhanvien';
      let username = emp.ma.toLowerCase();
      if (emp.cvIdx === 0) quyen = 'truongphong';
      else if (emp.cvIdx === 2) quyen = 'thucTap';
      else if (emp.cvIdx === 3) {
        quyen = 'giamdoc';
        username = emp.username || emp.ma.toLowerCase();
      }
      await conn.execute(`
        INSERT INTO tai_khoan (ten_dang_nhap, mat_khau, quyen, nhan_vien_id, trang_thai)
        VALUES (?, ?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE mat_khau=VALUES(mat_khau), quyen=VALUES(quyen), nhan_vien_id=VALUES(nhan_vien_id), trang_thai=1
      `, [username, HASH_123456, quyen, emp.id]);
    }
    console.log('      Admin (admin/123456) + 3 Giám Đốc (giamdoc, giamdoc2, giamdoc3) + 8 Trưởng phòng + 38 NV + 8 TT.');

    // ── 5. Ngày lễ ──
    console.log('[7/9] Nạp Danh mục Ngày Lễ 2023-2026...');
    for (const [ngay, ten] of NGAY_LE_LIST) {
      await conn.execute(
        `INSERT INTO ngay_le (ngay, ten_ngay_le, he_so_luong) VALUES (?, ?, 1.00)
         ON DUPLICATE KEY UPDATE ten_ngay_le=VALUES(ten_ngay_le)`,
        [ngay, ten]
      );
    }

    // ── 6. Chính sách công ty mặc định ──
    try {
      await conn.execute(`
        INSERT INTO chinh_sach_cong_ty (
          ten_chinh_sach, phien_ban, gio_bat_dau, gio_ket_thuc,
          gio_nghi_trua_bd, gio_nghi_trua_kt, so_gio_chuan_ngay,
          he_so_ot_ngay_thuong, he_so_ot_nghi_tuan, he_so_ot_ngay_le,
          ty_le_bhxh, ty_le_bhyt, ty_le_bhtn,
          giam_tru_ban_than, giam_tru_phu_thuoc,
          muc_phat_nghi_khong_phep, hieu_luc_tu
        ) VALUES (
          'Chính sách tiêu chuẩn 2024', '1.0', '08:00', '17:00',
          '12:00', '13:00', 8.0,
          1.5, 2.0, 3.0,
          8.0, 1.5, 1.0,
          11000000, 4400000,
          300000, '2021-01-01'
        )
      `);
    } catch (_) { /* bảng chưa có hoặc đã có */ }

    // ── 6. Cài đặt sao lưu tự động ──
    try {
      await conn.execute(`
        INSERT INTO cai_dat_sao_luu (id, tu_dong_sao_luu, gio_sao_luu)
        VALUES (1, 1, '23:55')
        ON DUPLICATE KEY UPDATE id=id
      `);
    } catch (_) {}

    // ═══════════════════════════════════════════════════════════
    // 7. SINH DỮ LIỆU CHẤM CÔNG & BẢNG LƯƠNG 3 NĂM
    //    11/2023 → 11/2026 (ĐẾN HẾT NGÀY HÔM NAY)
    // ═══════════════════════════════════════════════════════════
    console.log('[8/9] Sinh CHẤM CÔNG & BẢNG LƯƠNG 3 NĂM (11/2023 → 11/2026 đến hết ngày hôm nay)...');

    // Ngày hiện tại thực tế trên hệ thống (Hôm nay: 14/11/2026)
    const now = new Date();
    const NOW_Y = now.getFullYear();
    const NOW_M = now.getMonth() + 1;
    const NOW_D = now.getDate();

    const MONTHS = [];
    // Năm 2023: T11, T12
    MONTHS.push({ y: 2023, m: 11 });
    MONTHS.push({ y: 2023, m: 12 });
    // Năm 2024: T1 → T12
    for (let m = 1; m <= 12; m++) MONTHS.push({ y: 2024, m });
    // Năm 2025: T1 → T12
    for (let m = 1; m <= 12; m++) MONTHS.push({ y: 2025, m });
    // Năm 2026: T1 → NOW_M (T11/2026 - tháng hiện tại đến hôm nay)
    for (let m = 1; m <= NOW_M; m++) MONTHS.push({ y: 2026, m });

    let tongCC   = 0;
    let tongBL   = 0;

    // ── Nhân viên nào được tham gia tháng nào (theo ngày vào làm) ──
    function empActiveInMonth(emp, y, m) {
      const [vy, vm] = emp.vao.split('-').map(Number);
      return (y > vy) || (y === vy && m >= vm);
    }

    for (const { y, m } of MONTHS) {
      const dmax = daysInMonth(y, m);
      const isThangHienTai  = (y === NOW_Y && m === NOW_M);
      const thangDaQua      = (y < NOW_Y || (y === NOW_Y && m < NOW_M));
      // Nếu là tháng hiện tại: chỉ sinh đến ngày hôm nay (NOW_D)
      const ngayGioiHan     = isThangHienTai ? NOW_D : dmax;
      const ngayKetThuc     = isThangHienTai ? NOW_D : dmax;

      // Ngày công chuẩn tháng (Thứ 2 → Thứ 7, trừ CN)
      let ngayCongChuan = 0;
      for (let d = 1; d <= dmax; d++) {
        if (!isSunday(y, m, d)) ngayCongChuan++;
      }

      // Nhân viên có mặt tháng này
      const activeEmps = employees.filter(e => empActiveInMonth(e, y, m));
      if (activeEmps.length === 0) continue;

      const ccRows = []; // batch insert

      for (let d = 1; d <= ngayKetThuc; d++) {
        const dStr   = fmtDate(y, m, d);
        const laCN   = isSunday(y, m, d);
        const laLe   = LE_MAP.has(dStr);
        const tenLe  = LE_MAP.get(dStr);

        for (const emp of activeEmps) {
          // Ngày trước khi nhân viên vào làm
          const [vy, vm2, vd] = emp.vao.split('-').map(Number);
          if (y === vy && m === vm2 && d < vd) {
            ccRows.push([emp.id, dStr, 'chuaChamCong', null, null, 0, 0, 0, 0, 0, 'Trước ngày vào làm']);
            continue;
          }

          if (d > ngayGioiHan) {
            // Ngày tiếp theo (ngày mai): nếu là Chủ Nhật thì nghỉ tuần, nếu ngày thường thì kế hoạch ca chuẩn
            if (laCN) {
              ccRows.push([emp.id, dStr, 'nghiTuan', null, null, 0, 0, 0, 0, 0, 'Nghỉ hàng tuần (Chủ Nhật)']);
            } else {
              ccRows.push([emp.id, dStr, 'chuaChamCong', null, null, 0, 0, 0, 0, 0, 'Kế hoạch ca chuẩn: Đang chờ nhân viên Check-in vào ca']);
            }
            continue;
          }

          if (laLe) {
            ccRows.push([emp.id, dStr, 'ngayLe', null, null, 8.0, 0, 0, 0, 0, `Nghỉ lễ hưởng 100% lương: ${tenLe}`]);
          } else if (laCN) {
            const sv = (emp.id * 101 + d * 13 + m * 7 + y) % 100;
            if (sv < 3) {
              const otH = sv < 2 ? 8.0 : 4.0;
              const gioRa = otH === 8.0 ? '17:00:00' : '12:00:00';
              ccRows.push([emp.id, dStr, 'tangCa', '08:00:00', gioRa, 8.0, 0, 0, otH, 0, `Làm thêm ngày Chủ Nhật (OT 2.0x)`]);
            } else {
              ccRows.push([emp.id, dStr, 'nghiTuan', null, null, 0, 0, 0, 0, 0, 'Nghỉ hàng tuần (Chủ Nhật)']);
            }
          } else {
            const sv = (emp.id * 89 + d * 17 + m * 31 + y) % 100;

            if (sv < 73) {
              // Đi làm đúng giờ
              ccRows.push([emp.id, dStr, 'diLam', '08:00:00', '17:00:00', 8.0, 0, 0, 0, 0, 'Đúng giờ']);
            } else if (sv < 82) {
              // Tăng ca
              const otH   = (sv % 3 === 0) ? 1.5 : (sv % 3 === 1) ? 2.0 : 2.5;
              const gioRa = otH === 1.5 ? '18:30:00' : otH === 2.0 ? '19:00:00' : '19:30:00';
              ccRows.push([emp.id, dStr, 'tangCa', '08:00:00', gioRa, 8.0, 0, 0, otH, 0, `Làm thêm giờ (${otH}h OT ngày thường 1.5x)`]);
            } else if (sv < 89) {
              // Đi muộn
              const phut = 15;
              const hh   = `08:${pad2(phut)}:00`;
              ccRows.push([emp.id, dStr, 'diMuon', hh, '17:00:00', 8.0, phut, 0, 0, 0, `Đi muộn ${phut} phút (giao thông)`]);
            } else if (sv < 94) {
              // Nghỉ phép
              ccRows.push([emp.id, dStr, 'nghiPhep', null, null, 8.0, 0, 0, 0, 0, 'Nghỉ phép hưởng lương (Đã phê duyệt)']);
            } else if (sv < 97) {
              // Về sớm
              ccRows.push([emp.id, dStr, 'veSom', '08:00:00', '16:30:00', 7.5, 0, 30, 0, 0, 'Về sớm 30 phút (có phép)']);
            } else if (sv < 99) {
              // Nghỉ nửa ngày
              ccRows.push([emp.id, dStr, 'nghiPhep', null, null, 8.0, 0, 0, 0, 0, 'Nghỉ nửa ngày phép (Đã phê duyệt)']);
            } else {
              // Vắng mặt (tháng hiện tại cho đi làm đầy đủ)
              if (isThangHienTai) {
                ccRows.push([emp.id, dStr, 'diLam', '08:00:00', '17:00:00', 8.0, 0, 0, 0, 0, 'Đúng giờ']);
              } else {
                ccRows.push([emp.id, dStr, 'nghi', null, null, 0, 0, 0, 0, 0, 'Vắng mặt không phép']);
              }
            }
          }
        }
      }

      // Batch insert chấm công (chunks 300)
      const CHUNK = 300;
      for (let i = 0; i < ccRows.length; i += CHUNK) {
        const chunk = ccRows.slice(i, i + CHUNK);
        const ph    = chunk.map(() => '(?,?,?,?,?,?,?,?,?,?,?)').join(',');
        await conn.execute(`
          INSERT INTO cham_cong
            (nhan_vien_id,ngay,trang_thai,gio_vao,gio_ra,
             so_gio_lam,so_phut_muon,so_phut_ve_som,gio_tang_ca,can_xac_minh,ghi_chu)
          VALUES ${ph}
        `, chunk.flat());
      }
      tongCC += ccRows.length;

      // ── Tính bảng lương tháng ──
      for (const emp of activeEmps) {
        const myCC = ccRows.filter(r => r[0] === emp.id && r[1] <= fmtDate(y, m, ngayGioiHan));

        let soNgayLam           = 0;
        let soNgayNghiHuong     = 0;
        let soNgayNghiKhongPhep = 0;
        let gioOTThuong         = 0;
        let gioOTNghi           = 0;
        let gioOTLe             = 0;

        for (const row of myCC) {
          const tt     = row[2];
          const ot     = parseFloat(row[8]) || 0;
          const ngayS  = row[1];
          const isLe   = LE_MAP.has(ngayS);
          const [yy, mm2, dd] = ngayS.split('-').map(Number);
          const isCN   = isSunday(yy, mm2, dd);

          if (['diLam','diMuon','veSom','tangCa'].includes(tt)) {
            soNgayLam += (tt === 'veSom' ? 1.0 : 1.0);
          } else if (['nghiPhep','ngayLe'].includes(tt)) {
            soNgayNghiHuong += 1.0;
          } else if (tt === 'nghi') {
            soNgayNghiKhongPhep += 1.0;
          }
          if (ot > 0) {
            if (isLe) gioOTLe += ot;
            else if (isCN) gioOTNghi += ot;
            else gioOTThuong += ot;
          }
        }

        const congTinhLuong = soNgayLam + soNgayNghiHuong;
        const luongNgay     = emp.lcb / ngayCongChuan;
        const luongGio      = luongNgay / 8.0;
        const luongTheoCong = Math.round(luongNgay * congTinhLuong);
        const tongGioOT     = gioOTThuong + gioOTNghi + gioOTLe;
        const luongOT       = Math.round(
          gioOTThuong * luongGio * 1.5 +
          gioOTNghi   * luongGio * 2.0 +
          gioOTLe     * luongGio * 3.0
        );

        // Phụ cấp cứng theo cấp bậc
        const phuCap = emp.cvIdx === 3 ? 5000000 : (emp.cvIdx === 0 ? 2000000 : (emp.cvIdx === 2 ? 500000 : 1000000));
        // Thưởng chuyên cần
        const thuongChuyenCan = (congTinhLuong >= (isThangHienTai ? Math.min(ngayCongChuan, Math.max(1, Math.round(congTinhLuong))) : (ngayCongChuan - 2)) && soNgayNghiKhongPhep === 0)
          ? (emp.cvIdx === 3 ? 5000000 : (emp.cvIdx === 0 ? 3000000 : 2000000))
          : 500000;
        const thuongKhac = 500000;

        const tongThuNhap = luongTheoCong + phuCap + thuongChuyenCan + thuongKhac + luongOT;

        const bhxhNV = Math.round(emp.lcb * 0.08);
        const bhytNV = Math.round(emp.lcb * 0.015);
        const bhtnNV = Math.round(emp.lcb * 0.01);
        const tongBH = bhxhNV + bhytNV + bhtnNV;

        // OT miễn thuế
        const otGocGia    = tongGioOT * luongGio;
        const otMienThue  = Math.max(0, luongOT - otGocGia);
        const tnChiuThue  = Math.max(0, tongThuNhap - otMienThue);
        const giamTru     = 11000000 + (emp.npt * 4400000);
        const tnTinhThue  = Math.max(0, tnChiuThue - tongBH - giamTru);
        const thueTNCN    = tinhThueTNCN(tnTinhThue);

        const phat          = Math.round(soNgayNghiKhongPhep * 300000);
        const tongKhauTru   = tongBH + thueTNCN + phat;
        const thucLinh      = Math.max(0, Math.round(tongThuNhap - tongKhauTru));
        const trangThaiLuong = thangDaQua ? 'daThanhToan' : 'choThanhToan';

        const [blRes] = await conn.execute(`
          INSERT INTO bang_luong (
            nhan_vien_id, thang, nam, luong_co_ban, phu_cap, thuong, khau_tru,
            so_ngay_lam, so_ngay_nghi, tong_luong,
            ngay_cong_chuan, so_ngay_nghi_huong_luong, so_ngay_nghi_khong_luong,
            cong_tinh_luong, luong_theo_cong, thuong_chuyen_can, luong_ot, so_gio_ot,
            tong_thu_nhap, bhxh_nv, bhyt_nv, bhtn_nv, thue_tncn, tong_khau_tru, lan_tinh, trang_thai
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)
        `, [
          emp.id, m, y, emp.lcb, phuCap, thuongKhac, tongKhauTru,
          soNgayLam, soNgayNghiKhongPhep, thucLinh,
          ngayCongChuan, soNgayNghiHuong, 0,
          congTinhLuong, luongTheoCong, thuongChuyenCan, luongOT, tongGioOT,
          tongThuNhap, bhxhNV, bhytNV, bhtnNV, thueTNCN, tongKhauTru, trangThaiLuong
        ]);
        const blId = blRes.insertId;

        // Lịch sử tính lương
        await conn.execute(`
          INSERT INTO lich_su_tinh_luong (
            bang_luong_id, nhan_vien_id, thang, nam, lan_tinh,
            cong_chuan, cong_thuc_te, cong_huong_luong, cong_tinh_luong,
            luong_co_ban, luong_theo_cong, phu_cap, thuong_chuyen_can, thuong_khac,
            luong_ot, so_gio_ot, tong_thu_nhap, bhxh_nv, bhyt_nv, bhtn_nv, thue_tncn,
            khau_tru_khac, tong_khau_tru, thuc_linh,
            nguoi_tinh, ly_do_tinh_lai
          ) VALUES (?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,
            'Admin Hệ Thống','Khởi tạo dữ liệu ban đầu')
        `, [
          blId, emp.id, m, y,
          ngayCongChuan, soNgayLam, soNgayNghiHuong, congTinhLuong,
          emp.lcb, luongTheoCong, phuCap, thuongChuyenCan, thuongKhac,
          luongOT, tongGioOT, tongThuNhap, bhxhNV, bhytNV, bhtnNV, thueTNCN,
          phat, tongKhauTru, thucLinh
        ]);
        tongBL++;
      }

      // Trạng thái tháng
      const chot = thangDaQua ? 1 : 0;
      await conn.execute(`
        INSERT INTO trang_thai_thang (thang, nam, chot_cong, chot_luong)
        VALUES (?,?,?,?)
        ON DUPLICATE KEY UPDATE chot_cong=VALUES(chot_cong), chot_luong=VALUES(chot_luong)
      `, [m, y, chot, chot]);

      process.stdout.write(
        `\r      [${pad2(m)}/${y}] ${tongBL.toLocaleString()} bản ghi lương | ${tongCC.toLocaleString()} chấm công`
      );
    }

    // ── 8. Đơn nghỉ phép mẫu (phân bổ cho 8 phòng ban) ──
    console.log('\n[9/9] Tạo đơn nghỉ phép mẫu...');
    const sampleLeaves = [
      { empIdx: 0,  loai:'phepNam',   bd:'2025-04-15', kt:'2025-04-16', sn:2, ld:'Đi du lịch cùng gia đình' },
      { empIdx: 1,  loai:'viecRieng', bd:'2025-06-10', kt:'2025-06-10', sn:1, ld:'Giải quyết công việc gia đình' },
      { empIdx: 7,  loai:'phepNam',   bd:'2025-07-20', kt:'2025-07-22', sn:3, ld:'Về quê thăm người thân' },
      { empIdx: 8,  loai:'nghiOm',    bd:'2025-08-05', kt:'2025-08-06', sn:2, ld:'Nghỉ ốm theo chỉ định bác sĩ' },
      { empIdx: 14, loai:'phepNam',   bd:'2025-04-10', kt:'2025-04-12', sn:3, ld:'Nghỉ phép thường niên' },
      { empIdx: 15, loai:'viecRieng', bd:'2025-09-18', kt:'2025-09-18', sn:1, ld:'Tham dự đám cưới bạn thân' },
      { empIdx: 22, loai:'phepNam',   bd:'2025-03-20', kt:'2025-03-21', sn:2, ld:'Nghỉ phép cá nhân' },
      { empIdx: 23, loai:'nghiOm',    bd:'2025-07-15', kt:'2025-07-15', sn:1, ld:'Sốt xuất huyết nhẹ' },
      { empIdx: 29, loai:'phepNam',   bd:'2025-08-25', kt:'2025-08-26', sn:2, ld:'Nghỉ phép đi nghỉ mát' },
      { empIdx: 35, loai:'viecRieng', bd:'2026-04-05', kt:'2026-04-05', sn:1, ld:'Làm thủ tục giấy tờ hành chính' },
      { empIdx: 41, loai:'phepNam',   bd:'2026-05-20', kt:'2026-05-22', sn:3, ld:'Du lịch Đà Nẵng' },
      { empIdx: 48, loai:'nghiOm',    bd:'2026-07-01', kt:'2026-07-02', sn:2, ld:'Nghỉ ốm điều trị' },
      { empIdx: 2,  loai:'phepNam',   bd:'2026-08-15', kt:'2026-08-16', sn:2, ld:'Thăm gia đình ở quê' },
      { empIdx: 9,  loai:'viecRieng', bd:'2026-09-10', kt:'2026-09-10', sn:1, ld:'Làm thủ tục ngân hàng' },
      { empIdx: 16, loai:'phepNam',   bd:'2026-10-01', kt:'2026-10-02', sn:2, ld:'Nghỉ phép kỳ Quốc khánh' },
      { empIdx: 3,  loai:'phepNam',   bd:'2026-11-20', kt:'2026-11-21', sn:2, ld:'Nghỉ phép việc riêng cá nhân' },
      { empIdx: 1,  loai:'phepNam',   bd:'2026-12-25', kt:'2026-12-26', sn:2, ld:'Đi du lịch nghỉ dưỡng Giáng sinh' },
    ];
    for (let i = 0; i < sampleLeaves.length; i++) {
      const sl  = sampleLeaves[i];
      const emp = employees[sl.empIdx] || employees[0];
      await conn.execute(`
        INSERT INTO nghi_phep (
          ma_don, nhan_vien_id, loai_nghi, ngay_bat_dau, ngay_ket_thuc,
          so_ngay_nghi, ly_do, trang_thai, nguoi_duyet_id, ten_nguoi_duyet, ngay_duyet
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'daDuyet', 1, 'Admin Quản Trị', NOW())
      `, [`NP${pad3(i + 1)}`, emp.id, sl.loai, sl.bd, sl.kt, sl.sn, sl.ld]);
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    // ═══════════════════════════════════════════════════════════
    console.log('\n═══════════════════════════════════════════════════════════════════════');
    console.log(' KHỞI TẠO CSDL THÀNH CÔNG! TỔNG KẾT:');
    console.log('═══════════════════════════════════════════════════════════════════════');
    console.log('1. PHÒNG BAN (8 phòng, không có phòng Giám đốc):');
    PHONG_BAN.forEach((p, i) => {
      const tp = employees.find(e => e.pbIdx === i && e.cvIdx === 0);
      console.log(`   [${p.ma}] ${p.ten} — Trưởng phòng: ${tp ? tp.ten + ' (' + tp.ma + ')' : '—'}`);
    });
    console.log('\n2. TÀI KHOẢN ADMIN ĐỘC LẬP:');
    console.log('   • ten_dang_nhap = admin | mat_khau = 123456 | nhan_vien_id = NULL');
    console.log('\n3. BAN GIÁM ĐỐC (Không thuộc phòng ban):');
    employees.filter(e => e.cvIdx === 3).forEach(gd => {
      console.log(`   [${gd.ma}] ${gd.ten} — Username: ${gd.username} | Quyền: giamdoc | LCB: ${gd.lcb.toLocaleString('vi-VN')} đ`);
    });
    console.log('\n4. NHÂN SỰ TOÀN CÔNG TY:');
    console.log(`   • Tổng: ${employees.length} người (3 Giám Đốc, 8 Trưởng phòng, ${employees.filter(e=>e.cvIdx===1).length} Nhân viên, ${employees.filter(e=>e.cvIdx===2).length} Thực tập)`);
    console.log('\n5. DỮ LIỆU LỊCH SỬ:');
    console.log(`   • 37 tháng (11/2023 → 11/2026 đến hết ngày hôm nay ${pad2(NOW_D)}/${pad2(NOW_M)}/${NOW_Y})`);
    console.log(`   • Tổng chấm công  : ${tongCC.toLocaleString()} bản ghi`);
    console.log(`   • Tổng bảng lương : ${tongBL.toLocaleString()} bản ghi`);
    console.log(`   • Tất cả tháng cũ chốt công/lương; Tháng 11/2026 đang mở (chưa chốt)`);
    console.log('═══════════════════════════════════════════════════════════════════════\n');

  } catch (err) {
    console.error('\n[LỖI KHỞI TẠO]', err);
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
}

async function daCoData(db) {
  if (!db) return false;
  try {
    const [rows] = await db.execute('SELECT COUNT(*) as cnt FROM tai_khoan');
    return rows[0].cnt >= 50;
  } catch (e) {
    return false;
  }
}

async function taoDataMau(db) {
  // Che do ung dung thuc te: KHONG tu dong tao du lieu mau ngam khi khoi dong ung dung
  console.log('[Seed] Che do tao du lieu mau tu dong da duoc tat (Production Mode). Co so du lieu duoc bao toan.');
  console.log('[Seed] De tao du lieu mau thu nghiem (Development/Demo), vui long thuc hien thu cong bang lenh: "npm run seed"');
}

if (require.main === module) { main(); }
module.exports = { main, taoDataMau };

