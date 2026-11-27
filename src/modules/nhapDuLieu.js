/**
 * Module Nhập danh sách nhân viên từ CSV (Hỗ trợ UTF-8 tiếng Việt)
 * - Tự động nhận diện dấu phân cách (dấu phẩy ',' hoặc chấm phẩy ';')
 * - Tự động khắc phục lỗi Excel đóng gói cả dòng trong cặp dấu ngoặc kép (Whole-row quoting)
 * - Tự động map cột thông minh theo tiêu đề (không phụ thuộc thứ tự cột tuyệt đối)
 * - Khớp Phòng ban và Chức vụ linh hoạt (Accent-insensitive, có dấu / không dấu / mã phòng ban)
 * - Chuẩn hóa thông minh định dạng ngày (YYYY-MM-DD, DD/MM/YYYY) và mức lương (18.000.000 / 18,000,000)
 * - Validate từng dòng, hiển thị chi tiết lỗi (cột, hàng, lý do)
 * - Chặn trùng lặp CCCD, SĐT, Email
 * - Đảm bảo tính toàn vẹn dữ liệu (Transaction)
 * - Tạo tệp CSV mẫu chuẩn từ danh mục thực tế trong database
 */

const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');
const { taoMaNhanVien, kiemTraTrungLap } = require('./nhanVien');

/**
 * Loại bỏ dấu tiếng Việt để so sánh chuỗi không dấu (Accent-insensitive)
 */
function loaiBoDauTiengViet(str) {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Tự động phát hiện dấu phân cách (',' hoặc ';')
 */
function detectDelimiter(firstLine) {
  if (!firstLine) return ',';
  let commaCount = 0;
  let semiCount = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const c = firstLine[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (c === ',') commaCount++;
      else if (c === ';') semiCount++;
    }
  }
  return semiCount > commaCount ? ';' : ',';
}

/**
 * Phân tích thô chuỗi CSV theo dấu phân cách chỉ định
 */
function parseRawCSV(content, delimiter = ',') {
  if (content.charCodeAt(0) === 0xFEFF) {
    content = content.slice(1);
  }

  const lines = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const nextChar = content[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++; // Bỏ qua dấu nháy kép escape
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r') {
        // Bỏ qua \r
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some(col => col.length > 0)) {
          lines.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some(col => col.length > 0)) {
      lines.push(currentRow);
    }
  }

  return lines;
}

/**
 * Phân tích chuỗi CSV hoàn chỉnh:
 * - Tự động nhận diện dấu phân cách
 * - Tự động unwrap các dòng bị Excel đóng gói toàn bộ trong dấu ngoặc kép
 */
function parseCSV(content) {
  if (!content) return [];
  if (content.charCodeAt(0) === 0xFEFF) {
    content = content.slice(1);
  }

  const firstLine = content.split(/\r?\n/).find(l => l.trim().length > 0) || '';
  const delimiter = detectDelimiter(firstLine);

  let rows = parseRawCSV(content, delimiter);

  // Re-parse header nếu bị Excel bọc ngoặc kép toàn bộ dòng
  if (rows.length > 0 && rows[0].length === 1 && (rows[0][0].includes(',') || rows[0][0].includes(';'))) {
    const subDelim = detectDelimiter(rows[0][0]);
    const sub = parseRawCSV(rows[0][0], subDelim);
    if (sub.length > 0 && sub[0].length > 1) {
      rows[0] = sub[0];
    }
  }

  // Re-parse các dòng dữ liệu nếu bị Excel bọc ngoặc kép toàn bộ dòng
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].length === 1 && (rows[i][0].includes(',') || rows[i][0].includes(';'))) {
      const subDelim = detectDelimiter(rows[i][0]);
      const sub = parseRawCSV(rows[i][0], subDelim);
      if (sub.length > 0 && sub[0].length > 1) {
        rows[i] = sub[0];
      }
    }
  }

  return rows;
}

/**
 * Tìm chỉ mục cột thông minh theo danh sách từ khóa tiêu đề (không phụ thuộc thứ tự cột)
 */
function findColIndex(headers, keywords, defaultIndex) {
  if (!Array.isArray(headers)) return defaultIndex;
  for (let i = 0; i < headers.length; i++) {
    const h = loaiBoDauTiengViet(headers[i]);
    for (const kw of keywords) {
      if (h.includes(kw)) {
        return i;
      }
    }
  }
  return defaultIndex;
}

/**
 * Chuẩn hóa định dạng ngày từ CSV sang chuẩn MySQL YYYY-MM-DD
 * Hỗ trợ cả YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY
 */
function chuanHoaNgay(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const p = s.split('-');
    return `${p[0]}-${p[1].padStart(2, '0')}-${p[2].padStart(2, '0')}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const p = s.split('/');
    return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
  }
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(s)) {
    const p = s.split('-');
    return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
  }
  return s;
}

/**
 * Chuẩn hóa số tiền lương từ CSV (hỗ trợ dấu chấm, phẩy phân cách hàng nghìn, ký hiệu tiền tệ)
 */
function parseLuong(val) {
  if (!val && val !== 0) return 0;
  if (typeof val === 'number') return val;
  const isNegative = String(val).includes('-');
  const cleaned = String(val).replace(/[^0-9]/g, '');
  const num = parseFloat(cleaned);
  if (isNaN(num)) return 0;
  return isNegative ? -num : num;
}

/**
 * Kiểm tra và chuẩn bị dữ liệu nhập (Preview & Validate)
 */
async function kiemTraDuLieuCSV(csvText) {
  const db = layDB();
  const rows = parseCSV(csvText);

  if (rows.length < 2) {
    return { ok: false, loi: 'Tệp CSV không chứa dữ liệu hoặc thiếu dòng tiêu đề.' };
  }

  const rawHeader = rows[0];

  // Định vị chỉ mục các cột thông minh qua từ khóa tiêu đề
  const idxHoTen = findColIndex(rawHeader, ['ho ten', 'ho va ten', 'ten'], 0);
  const idxGioiTinh = findColIndex(rawHeader, ['gioi tinh', 'phai'], 1);
  const idxNgaySinh = findColIndex(rawHeader, ['ngay sinh', 'sinh'], 2);
  const idxCccd = findColIndex(rawHeader, ['cccd', 'cmnd', 'can cuoc'], 3);
  const idxSdt = findColIndex(rawHeader, ['dien thoai', 'sdt', 'phone', 'di dong'], 4);
  const idxEmail = findColIndex(rawHeader, ['email', 'mail', 'hop thu'], 5);
  const idxPb = findColIndex(rawHeader, ['phong ban', 'bo phan', 'phong'], 6);
  const idxCv = findColIndex(rawHeader, ['chuc vu', 'chuc danh', 'vi tri'], 7);
  const idxNgayVao = findColIndex(rawHeader, ['vao lam', 'ngay vao', 'bat dau lam'], 8);
  const idxLuong = findColIndex(rawHeader, ['luong', 'muc luong', 'luong co ban'], 9);
  const idxDiaChi = findColIndex(rawHeader, ['dia chi', 'noi o', 'thuong tru'], 10);
  const idxStk = findColIndex(rawHeader, ['so tai khoan', 'stk', 'tai khoan', 'stk ngan hang'], -1);
  const idxNganHang = findColIndex(rawHeader, ['ngan hang', 'bank', 'ten ngan hang', 'ngan hang thu huong'], -1);
  const idxKhanCap = findColIndex(rawHeader, ['nguoi than', 'khan cap', 'lien he khan cap', 'sdt nguoi than', 'nguoi lien he'], -1);

  // Lấy danh mục phòng ban và chức vụ hiện có để map linh hoạt (cả có dấu, không dấu và mã)
  const [phongBans] = await db.execute('SELECT id, ten_phong_ban, ma_phong_ban FROM phong_ban');
  const [chucVus] = await db.execute('SELECT id, ten_chuc_vu, ma_chuc_vu FROM chuc_vu');

  const pbMap = new Map();
  phongBans.forEach(pb => {
    pbMap.set(pb.ten_phong_ban.toLowerCase().trim(), pb.id);
    pbMap.set(pb.ma_phong_ban.toLowerCase().trim(), pb.id);
    pbMap.set(loaiBoDauTiengViet(pb.ten_phong_ban), pb.id);
    pbMap.set(loaiBoDauTiengViet(pb.ma_phong_ban), pb.id);
  });

  const cvMap = new Map();
  chucVus.forEach(cv => {
    cvMap.set(cv.ten_chuc_vu.toLowerCase().trim(), cv.id);
    cvMap.set(cv.ma_chuc_vu.toLowerCase().trim(), cv.id);
    cvMap.set(loaiBoDauTiengViet(cv.ten_chuc_vu), cv.id);
    cvMap.set(loaiBoDauTiengViet(cv.ma_chuc_vu), cv.id);
  });

  const duLieuHopLe = [];
  const danhSachLoi = [];
  const previewRows = [];

  // Mảng theo dõi trùng lặp nội bộ trong file CSV
  const seenCCCD = new Set();
  const seenPhone = new Set();
  const seenEmail = new Set();
  const seenSTK = new Set();
  const seenNguoiThan = new Set();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const dongSo = i + 1; // 1-indexed (hàng trong Excel/CSV)

    const hoTen = (r[idxHoTen] || '').trim();
    const gioiTinh = (r[idxGioiTinh] || 'Nam').trim();
    const ngaySinh = chuanHoaNgay(r[idxNgaySinh]);
    const soCccd = (r[idxCccd] || '').replace(/[\s-]/g, '').trim();

    let soDienThoai = (r[idxSdt] || '').replace(/[\s\.-]/g, '').trim();
    // Khắc phục trường hợp Excel tự ý xóa số 0 ở đầu số điện thoại
    if (soDienThoai.length === 9 && /^[35789]/.test(soDienThoai)) {
      soDienThoai = '0' + soDienThoai;
    }

    const email = (r[idxEmail] || '').trim().toLowerCase();
    const tenPB = (r[idxPb] || '').trim();
    const tenCV = (r[idxCv] || '').trim();
    const ngayVaoLam = chuanHoaNgay(r[idxNgayVao]) || new Date().toISOString().split('T')[0];
    const luongCoBan = parseLuong(r[idxLuong]);
    const diaChi = (r[idxDiaChi] || '').trim();
    const soTaiKhoan = idxStk >= 0 ? (r[idxStk] || '').replace(/[\s-]/g, '').trim() : null;
    const nganHang = idxNganHang >= 0 ? (r[idxNganHang] || '').trim() : null;
    const nguoiLienHe = idxKhanCap >= 0 ? (r[idxKhanCap] || '').trim() : null;

    const isNu = ['nữ', 'nu', 'female', 'f'].includes(loaiBoDauTiengViet(gioiTinh));

    const dongObj = {
      dongSo,
      ho_ten: hoTen,
      gioi_tinh: isNu ? 'Nữ' : 'Nam',
      ngay_sinh: ngaySinh || null,
      so_cccd: soCccd || null,
      so_dien_thoai: soDienThoai || null,
      email: email || null,
      ten_phong_ban: tenPB,
      ten_chuc_vu: tenCV,
      ngay_vao_lam: ngayVaoLam,
      luong_co_ban: luongCoBan,
      dia_chi: diaChi || null,
      so_tai_khoan: soTaiKhoan || null,
      ngan_hang: nganHang || null,
      nguoi_lien_he_khan_cap: nguoiLienHe || null,
      loi: []
    };

    // Kiểm tra bắt buộc: Họ tên
    if (!dongObj.ho_ten) {
      dongObj.loi.push('Họ tên không được để trống');
    }

    // Kiểm tra Phòng ban (khớp mềm cả có dấu, không dấu và mã phòng ban)
    const pbId = pbMap.get(dongObj.ten_phong_ban.toLowerCase()) || pbMap.get(loaiBoDauTiengViet(dongObj.ten_phong_ban));
    if (!pbId) {
      dongObj.loi.push(`Phòng ban "${dongObj.ten_phong_ban}" không tồn tại trong hệ thống`);
    } else {
      dongObj.phong_ban_id = pbId;
    }

    // Kiểm tra Chức vụ (khớp mềm cả có dấu, không dấu và mã chức vụ)
    const cvId = cvMap.get(dongObj.ten_chuc_vu.toLowerCase()) || cvMap.get(loaiBoDauTiengViet(dongObj.ten_chuc_vu));
    if (!cvId) {
      dongObj.loi.push(`Chức vụ "${dongObj.ten_chuc_vu}" không tồn tại trong hệ thống`);
    } else {
      dongObj.chuc_vu_id = cvId;
    }

    // Kiểm tra lương cơ bản không được âm
    if (dongObj.luong_co_ban < 0) {
      dongObj.loi.push('Lương cơ bản không được để giá trị âm');
    }

    // Kiểm tra định dạng SĐT
    if (dongObj.so_dien_thoai && !/^\d{10}$/.test(dongObj.so_dien_thoai)) {
      dongObj.loi.push('Số điện thoại phải đúng 10 chữ số');
    }

    // Kiểm tra định dạng Email
    if (dongObj.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dongObj.email)) {
      dongObj.loi.push('Email không đúng định dạng');
    }

    // Kiểm tra định dạng SĐT người thân nếu chỉ nhập số
    if (dongObj.nguoi_lien_he_khan_cap) {
      const rawThan = dongObj.nguoi_lien_he_khan_cap.trim();
      if (/^\d+$/.test(rawThan) && !/^\d{10}$/.test(rawThan)) {
        dongObj.loi.push('Số điện thoại người thân phải đúng 10 chữ số');
      }
    }

    // Ràng buộc: SĐT người thân không được trùng với SĐT của chính nhân viên
    if (dongObj.so_dien_thoai && dongObj.nguoi_lien_he_khan_cap) {
      const sdt = dongObj.so_dien_thoai.replace(/\D/g, '');
      const matchThan = dongObj.nguoi_lien_he_khan_cap.match(/\d{9,11}/);
      const sdtThan = matchThan ? matchThan[0].replace(/\D/g, '') : dongObj.nguoi_lien_he_khan_cap.replace(/\D/g, '');
      if (sdt && sdtThan && sdt === sdtThan) {
        dongObj.loi.push('Số điện thoại người thân không được trùng với số điện thoại của nhân viên');
      }
    }

    // Kiểm tra trùng lặp trong chính file CSV
    if (dongObj.so_cccd) {
      if (seenCCCD.has(dongObj.so_cccd)) {
        dongObj.loi.push(`CCCD "${dongObj.so_cccd}" bị lặp lại trong chính file tải lên`);
      } else {
        seenCCCD.add(dongObj.so_cccd);
      }
    }

    if (dongObj.so_dien_thoai) {
      if (seenPhone.has(dongObj.so_dien_thoai)) {
        dongObj.loi.push(`SĐT "${dongObj.so_dien_thoai}" bị lặp lại trong chính file tải lên`);
      } else {
        seenPhone.add(dongObj.so_dien_thoai);
      }
    }

    if (dongObj.email) {
      if (seenEmail.has(dongObj.email)) {
        dongObj.loi.push(`Email "${dongObj.email}" bị lặp lại trong chính file tải lên`);
      } else {
        seenEmail.add(dongObj.email);
      }
    }

    if (dongObj.so_tai_khoan) {
      if (seenSTK.has(dongObj.so_tai_khoan)) {
        dongObj.loi.push(`Số tài khoản "${dongObj.so_tai_khoan}" bị lặp lại trong chính file tải lên`);
      } else {
        seenSTK.add(dongObj.so_tai_khoan);
      }
    }

    if (dongObj.nguoi_lien_he_khan_cap) {
      const matchThan = dongObj.nguoi_lien_he_khan_cap.match(/\d{9,11}/);
      const keyThan = matchThan ? matchThan[0] : dongObj.nguoi_lien_he_khan_cap;
      if (seenNguoiThan.has(keyThan)) {
        dongObj.loi.push(`Số điện thoại người thân "${dongObj.nguoi_lien_he_khan_cap}" bị lặp lại trong chính file tải lên`);
      } else {
        seenNguoiThan.add(keyThan);
      }
    }

    // Kiểm tra trùng lặp với Database hiện tại nếu các trường cơ bản hợp lệ
    if (dongObj.loi.length === 0) {
      const loiDB = await kiemTraTrungLap(db, dongObj, null);
      if (loiDB) {
        dongObj.loi.push(loiDB);
      }
    }

    if (dongObj.loi.length > 0) {
      danhSachLoi.push({
        dongSo,
        hoTen: dongObj.ho_ten || `Hàng ${dongSo}`,
        lyDo: dongObj.loi.join('; ')
      });
    } else {
      duLieuHopLe.push(dongObj);
    }

    if (i <= 10) {
      previewRows.push(dongObj);
    }
  }

  return {
    ok: true,
    tongSoDong: rows.length - 1,
    soDongHopLe: duLieuHopLe.length,
    soDongLoi: danhSachLoi.length,
    duLieuHopLe,
    danhSachLoi,
    previewRows
  };
}

/**
 * Thực hiện lưu các dòng hợp lệ vào database (Dùng Transaction)
 */
async function thucHienNhapNhanVien(danhSachHopLe, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';

  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chức năng nhập nhân sự hàng loạt từ CSV chỉ dành cho Quản trị viên (Admin).' };
  }

  if (!Array.isArray(danhSachHopLe) || danhSachHopLe.length === 0) {
    return { ok: false, loi: 'Không có bản ghi hợp lệ nào để nhập.' };
  }

  const conn = await db.getConnection();
  let soLuongNhap = 0;

  try {
    await conn.beginTransaction();

    // Lấy số thứ tự mã nhân sự lớn nhất hiện tại từ database trên chính connection này
    const [existingRows] = await conn.execute(`SELECT ma_nhan_vien FROM nhan_vien FOR UPDATE`);
    let maxSo = 0;
    existingRows.forEach(row => {
      const matched = row.ma_nhan_vien ? row.ma_nhan_vien.match(/\d+/) : null;
      if (matched) {
        const so = parseInt(matched[0], 10);
        if (so > maxSo) maxSo = so;
      }
    });

    for (const nv of danhSachHopLe) {
      let maNV = nv.ma_nhan_vien;
      if (!maNV) {
        maxSo++;
        maNV = 'NV' + String(maxSo).padStart(3, '0');
      }

      await conn.execute(`
        INSERT INTO nhan_vien (
          ma_nhan_vien, ho_ten, gioi_tinh, ngay_sinh, so_cccd, so_dien_thoai,
          email, phong_ban_id, chuc_vu_id, ngay_vao_lam, luong_co_ban, dia_chi,
          so_tai_khoan, ngan_hang, nguoi_lien_he_khan_cap, trang_thai
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dangLam')
      `, [
        maNV, nv.ho_ten, nv.gioi_tinh || 'Nam', nv.ngay_sinh || null,
        nv.so_cccd || null, nv.so_dien_thoai || null, nv.email || null,
        nv.phong_ban_id, nv.chuc_vu_id, nv.ngay_vao_lam || null,
        Math.max(0, parseFloat(nv.luong_co_ban) || 0), nv.dia_chi || null,
        nv.so_tai_khoan || null, nv.ngan_hang || null, nv.nguoi_lien_he_khan_cap || null
      ]);

      soLuongNhap++;
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    return { ok: false, loi: 'Lỗi trong quá trình nhập dữ liệu: ' + err.message };
  } finally {
    conn.release();
  }

  await ghiLog(contextUser, 'NHẬP DỮ LIỆU NHÂN VIÊN', 'Nhân viên', `Nhập thành công ${soLuongNhap} nhân viên từ tệp CSV`, null);

  return { ok: true, soLuongNhap };
}

/**
 * Tạo nội dung tệp CSV mẫu chuẩn có UTF-8 BOM, sử dụng phòng ban và chức vụ thực tế từ DB
 */
async function layTepCSVMau() {
  const db = layDB();
  const [pbs] = await db.execute('SELECT ten_phong_ban FROM phong_ban ORDER BY id LIMIT 3');
  const [cvs] = await db.execute('SELECT ten_chuc_vu FROM chuc_vu ORDER BY id LIMIT 3');

  const pb1 = pbs[0]?.ten_phong_ban || 'Phong Nhan Su';
  const pb2 = pbs[1]?.ten_phong_ban || pbs[0]?.ten_phong_ban || 'Phong Ky Thuat';
  const cv1 = cvs[2]?.ten_chuc_vu || cvs[0]?.ten_chuc_vu || 'Nhan vien';
  const cv2 = cvs[1]?.ten_chuc_vu || 'Truong phong';

  const header = 'Họ tên,Giới tính,Ngày sinh (YYYY-MM-DD),Số CCCD,Số điện thoại,Email,Phòng ban,Chức vụ,Ngày vào làm (YYYY-MM-DD),Lương cơ bản,Địa chỉ,Số tài khoản,Ngân hàng,SĐT người thân';
  const row1 = `Nguyễn Văn Minh,Nam,1995-04-12,079095001122,0912345678,minh.nguyen@congty.com,${pb2},${cv1},2024-01-15,18000000,"123 Nguyễn Huệ, Q.1, TP.HCM",19034567891234,Techcombank,0912345679`;
  const row2 = `Trần Thị Thu,Nữ,1998-08-20,079098003344,0987654321,thu.tran@congty.com,${pb1},${cv2},2024-02-01,14000000,"456 Lê Lợi, Q.1, TP.HCM",0071001234567,Vietcombank,0987654322`;

  // UTF-8 BOM: \uFEFF
  return '\uFEFF' + [header, row1, row2].join('\r\n');
}

module.exports = {
  parseCSV,
  kiemTraDuLieuCSV,
  thucHienNhapNhanVien,
  layTepCSVMau,
  loaiBoDauTiengViet
};
