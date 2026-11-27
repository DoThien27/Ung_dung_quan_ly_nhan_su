/**
 * Module quản lý Đơn nghỉ phép (nghi_phep)
 * - Nhân viên tạo đơn, xem đơn bản thân, hủy đơn khi còn chờ duyệt
 * - Trưởng phòng duyệt/từ chối đơn nhân viên trong phòng ban
 * - Admin duyệt/từ chối đơn toàn công ty
 * - Khi đơn được duyệt: Tự động đồng bộ sang bảng cham_cong (trạng thái: nghiPhep)
 */

const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');

/**
 * Sinh mã đơn nghỉ phép tự động NP001, NP002,...
 */
async function taoMaDonNghi() {
  const db = layDB();
  const [rows] = await db.execute(`SELECT ma_don FROM nghi_phep`);
  if (rows.length === 0) return 'NP001';

  let maxSo = 0;
  rows.forEach(r => {
    const m = r.ma_don ? r.ma_don.match(/\d+/) : null;
    if (m) {
      const s = parseInt(m[0], 10);
      if (s > maxSo) maxSo = s;
    }
  });
  return 'NP' + String(maxSo + 1).padStart(3, '0');
}

/**
 * Tính số ngày nghỉ giữa 2 ngày (bỏ qua Chủ Nhật)
 */
function tinhSoNgayNghiDuKien(ngayBatDauStr, ngayKetThucStr) {
  const start = new Date(ngayBatDauStr);
  const end = new Date(ngayKetThucStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return 0;

  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    // 0: Chu nhat -> bo qua
    if (cur.getDay() !== 0) {
      count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count > 0 ? count : 1;
}

/**
 * Lấy danh sách ngày giữa 2 mốc (bỏ Chủ Nhật)
 */
function layDanhSachNgayNghi(ngayBatDauStr, ngayKetThucStr) {
  let sStr = ngayBatDauStr instanceof Date 
    ? `${ngayBatDauStr.getFullYear()}-${String(ngayBatDauStr.getMonth() + 1).padStart(2, '0')}-${String(ngayBatDauStr.getDate()).padStart(2, '0')}`
    : String(ngayBatDauStr).split('T')[0];
  let eStr = ngayKetThucStr instanceof Date 
    ? `${ngayKetThucStr.getFullYear()}-${String(ngayKetThucStr.getMonth() + 1).padStart(2, '0')}-${String(ngayKetThucStr.getDate()).padStart(2, '0')}`
    : String(ngayKetThucStr).split('T')[0];

  const [y1, m1, d1] = sStr.split('-').map(Number);
  const [y2, m2, d2] = eStr.split('-').map(Number);
  const start = new Date(y1, m1 - 1, d1);
  const end = new Date(y2, m2 - 1, d2);
  const list = [];
  const cur = new Date(start);
  while (cur <= end) {
    if (cur.getDay() !== 0) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      list.push(`${y}-${m}-${d}`);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return list;
}

/**
 * Kiểm tra xem một đối tượng đơn hoặc nhân viên có phải là Trưởng phòng hay không
 */
function kiemTraLaTruongPhong(obj) {
  if (!obj) return false;
  const tenCV = String(obj.ten_chuc_vu || '').toLowerCase();
  const maCV = String(obj.ma_chuc_vu || '').toUpperCase();
  const capBac = String(obj.cap_bac || '').toLowerCase();
  const quyenTK = String(obj.tai_khoan_quyen || obj.quyen || '').toLowerCase();

  return (
    tenCV.includes('trưởng phòng') ||
    tenCV.includes('truong phong') ||
    maCV === 'CV001' ||
    capBac === 'quanly' ||
    quyenTK === 'truongphong'
  );
}

/**
 * Lấy danh sách đơn nghỉ phép có phân quyền và bộ lọc
 */
async function layDanhSachDon(filter = {}, contextUser = null) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  const page = parseInt(filter.page, 10) || 1;
  const pageSize = parseInt(filter.pageSize, 10) || 15;
  const offset = (page - 1) * pageSize;

  let sqlFrom = `
    FROM nghi_phep np
    JOIN nhan_vien nv ON np.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE 1=1
  `;
  const params = [];

  // Lọc theo nhân viên cụ thể
  if (filter.nhanVienId) {
    sqlFrom += ` AND np.nhan_vien_id = ?`;
    params.push(filter.nhanVienId);
  }

  // Lọc theo phòng ban
  if (filter.phongBanId) {
    sqlFrom += ` AND nv.phong_ban_id = ?`;
    params.push(filter.phongBanId);
  }

  // Lọc theo trạng thái
  if (filter.trangThai) {
    sqlFrom += ` AND np.trang_thai = ?`;
    params.push(filter.trangThai);
  }

  // Lọc theo loại nghỉ
  if (filter.loaiNghi) {
    sqlFrom += ` AND np.loai_nghi = ?`;
    params.push(filter.loaiNghi);
  }

  // Lọc theo khoảng thời gian
  if (filter.tuNgay) {
    sqlFrom += ` AND np.ngay_ket_thuc >= ?`;
    params.push(filter.tuNgay);
  }
  if (filter.denNgay) {
    sqlFrom += ` AND np.ngay_bat_dau <= ?`;
    params.push(filter.denNgay);
  }

  // Từ khóa tìm kiếm
  if (filter.tuKhoa) {
    sqlFrom += ` AND (np.ma_don LIKE ? OR nv.ho_ten LIKE ? OR nv.ma_nhan_vien LIKE ? OR np.ly_do LIKE ?)`;
    const kw = `%${filter.tuKhoa}%`;
    params.push(kw, kw, kw, kw);
  }

  // PHÂN QUYỀN TRUY CẬP BACKEND:
  if (quyen === 'nhanvien') {
    // Chỉ xem đơn của chính mình
    if (!myNvId) return { rows: [], total: 0, page, pageSize, totalPages: 0, stats: { choDuyet: 0, daDuyet: 0, tuChoi: 0, daHuy: 0 } };
    sqlFrom += ` AND np.nhan_vien_id = ?`;
    params.push(myNvId);
  } else if (quyen === 'truongphong' && myNvId) {
    // Chỉ xem đơn của phòng ban mình phụ trách
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sqlFrom += ` AND nv.phong_ban_id = ?`;
      params.push(me[0].phong_ban_id);
    }
  }

  // Tính tổng số bản ghi
  const [countRows] = await db.execute(`SELECT COUNT(*) as total ${sqlFrom}`, params);
  const total = countRows[0].total;

  // Thống kê nhanh theo trạng thái
  const [statsRows] = await db.execute(`SELECT np.trang_thai, COUNT(*) as sl ${sqlFrom} GROUP BY np.trang_thai`, params);
  const stats = { choDuyet: 0, daDuyet: 0, tuChoi: 0, daHuy: 0 };
  statsRows.forEach(r => {
    if (stats[r.trang_thai] !== undefined) stats[r.trang_thai] = r.sl;
  });

  // Lấy dữ liệu phân trang
  const sqlData = `
    SELECT np.*, nv.ho_ten, nv.ma_nhan_vien, nv.anh_dai_dien, pb.ten_phong_ban,
           cv.ten_chuc_vu, cv.ma_chuc_vu, cv.cap_bac,
           (SELECT tk.quyen FROM tai_khoan tk WHERE tk.nhan_vien_id = nv.id LIMIT 1) AS tai_khoan_quyen
    ${sqlFrom}
    ORDER BY np.ngay_tao DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await db.execute(sqlData, [...params, pageSize, offset]);

  return {
    rows,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
    stats
  };
}

/**
 * Lấy thống kê phép năm của nhân viên (Số ngày cấp, đã dùng, còn lại)
 */
async function layHanMucNghiPhep(nhanVienId, nam = new Date().getFullYear()) {
  const db = layDB();
  const tongPhepNamDuocCap = 12; // Định mức tiêu chuẩn 12 ngày/năm

  const [rows] = await db.execute(`
    SELECT COALESCE(SUM(so_ngay_nghi), 0) as da_dung
    FROM nghi_phep
    WHERE nhan_vien_id = ?
      AND loai_nghi = 'phepNam'
      AND trang_thai = 'daDuyet'
      AND YEAR(ngay_bat_dau) = ?
  `, [nhanVienId, nam]);

  const daDung = parseFloat(rows[0]?.da_dung || 0);
  const conLai = Math.max(0, tongPhepNamDuocCap - daDung);

  return {
    tongCap: tongPhepNamDuocCap,
    daDung,
    conLai,
    nam
  };
}

/**
 * Nhân viên tạo đơn nghỉ phép mới
 */
async function taoDonNghiPhep(data, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  let nvId = data.nhan_vien_id;

  // Nếu là nhân viên thường, bắt buộc lấy từ contextUser để chống giả mạo
  if (quyen === 'nhanvien') {
    nvId = contextUser?.nhan_vien_id;
  }
  if (!nvId) return { ok: false, loi: 'Không tìm thấy thông tin hồ sơ nhân viên để gửi đơn.' };

  const ngayBD = data.ngay_bat_dau;
  const ngayKT = data.ngay_ket_thuc;
  const loaiNghi = data.loai_nghi || 'phepNam';
  const lyDo = (data.ly_do || '').trim();

  if (!ngayBD || !ngayKT) return { ok: false, loi: 'Vui lòng chọn ngày bắt đầu và ngày kết thúc.' };
  if (ngayBD > ngayKT) return { ok: false, loi: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.' };
  if (!lyDo) return { ok: false, loi: 'Vui lòng nhập lý do xin nghỉ phép.' };

  // Ràng buộc nghiệp vụ: Không cho phép tạo đơn nghỉ phép cho ngày hôm nay hoặc các ngày trong quá khứ
  const now = new Date();
  const homNayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (ngayBD <= homNayStr) {
    const pad2 = n => String(n).padStart(2, '0');
    const homNayFormat = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
    return {
      ok: false,
      loi: `Quy định: Không được phép tạo đơn xin nghỉ phép cho ngày hôm nay (${homNayFormat}) hoặc các ngày trong quá khứ. Đơn nghỉ phép phải được tạo trước ít nhất 1 ngày (bắt đầu từ ngày mai trở đi).`
    };
  }

  const soNgay = tinhSoNgayNghiDuKien(ngayBD, ngayKT);
  if (soNgay <= 0) return { ok: false, loi: 'Khoảng thời gian nghỉ không hợp lệ hoặc rơi vào ngày nghỉ.' };

  // Kiểm tra đơn trùng lặp hoặc chồng lấn thời gian
  const [trungLap] = await db.execute(`
    SELECT id, ma_don, ngay_bat_dau, ngay_ket_thuc, trang_thai
    FROM nghi_phep
    WHERE nhan_vien_id = ?
      AND trang_thai IN ('choDuyet', 'daDuyet')
      AND NOT (ngay_ket_thuc < ? OR ngay_bat_dau > ?)
  `, [nvId, ngayBD, ngayKT]);

  if (trungLap.length > 0) {
    return {
      ok: false,
      loi: `Khoảng thời gian này bị trùng lặp với đơn ${trungLap[0].ma_don} (${trungLap[0].trang_thai === 'daDuyet' ? 'Đã duyệt' : 'Đang chờ duyệt'}).`
    };
  }

  // Kiểm tra hạn mức nếu là nghỉ phép năm
  if (loaiNghi === 'phepNam') {
    const hanMuc = await layHanMucNghiPhep(nvId, new Date(ngayBD).getFullYear());
    if (hanMuc.conLai < soNgay) {
      return {
        ok: false,
        loi: `Số ngày phép năm còn lại (${hanMuc.conLai} ngày) không đủ cho đơn nghỉ này (${soNgay} ngày).`
      };
    }
  }

  const maDon = await taoMaDonNghi();

  const [res] = await db.execute(`
    INSERT INTO nghi_phep (ma_don, nhan_vien_id, loai_nghi, ngay_bat_dau, ngay_ket_thuc, so_ngay_nghi, ly_do, trang_thai)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'choDuyet')
  `, [maDon, nvId, loaiNghi, ngayBD, ngayKT, soNgay, lyDo]);

  await ghiLog(contextUser, 'TẠO ĐƠN NGHỈ PHÉP', 'Nghỉ phép', `Tạo đơn nghỉ ${maDon} từ ${ngayBD} đến ${ngayKT} (${soNgay} ngày)`, res.insertId);

  return { ok: true, id: res.insertId, maDon, soNgay };
}

/**
 * Hủy đơn xin nghỉ phép (chỉ khi đơn còn ở trạng thái choDuyet)
 */
async function huyDonNghiPhep(donId, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  const [rows] = await db.execute(`SELECT * FROM nghi_phep WHERE id = ?`, [donId]);
  const don = rows[0];
  if (!don) return { ok: false, loi: 'Đơn nghỉ phép không tồn tại.' };

  // Nhân viên chỉ được hủy đơn của mình
  if (quyen === 'nhanvien' && don.nhan_vien_id !== myNvId) {
    return { ok: false, loi: 'Bạn không có quyền hủy đơn của nhân viên khác.' };
  }

  if (don.trang_thai !== 'choDuyet') {
    return { ok: false, loi: 'Chỉ có thể hủy đơn khi đang ở trạng thái Chờ duyệt.' };
  }

  await db.execute(`UPDATE nghi_phep SET trang_thai = 'daHuy' WHERE id = ?`, [donId]);
  await ghiLog(contextUser, 'HỦY ĐƠN NGHỈ PHÉP', 'Nghỉ phép', `Hủy đơn xin nghỉ phép ${don.ma_don}`, donId);

  return { ok: true };
}

/**
 * Duyệt đơn nghỉ phép:
 * - Trưởng phòng: duyệt đơn nhân viên trong phòng ban mình (không duyệt đơn Trưởng phòng)
 * - Giám đốc: duyệt đơn xin nghỉ phép của các Trưởng phòng
 * - Admin: duyệt toàn bộ đơn nghỉ phép toàn công ty
 * Tích hợp tự động đồng bộ sang cham_cong
 */
async function duyetDonNghiPhep(donId, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  if (!['admin', 'truongphong', 'giamdoc'].includes(quyen)) {
    return { ok: false, loi: 'Bạn không có quyền duyệt đơn nghỉ phép.' };
  }

  const [rows] = await db.execute(`
    SELECT np.*, nv.phong_ban_id, nv.ho_ten, nv.ma_nhan_vien,
           cv.ten_chuc_vu, cv.ma_chuc_vu, cv.cap_bac,
           (SELECT tk.quyen FROM tai_khoan tk WHERE tk.nhan_vien_id = nv.id LIMIT 1) AS tai_khoan_quyen
    FROM nghi_phep np
    JOIN nhan_vien nv ON np.nhan_vien_id = nv.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE np.id = ?
  `, [donId]);
  const don = rows[0];
  if (!don) return { ok: false, loi: 'Đơn nghỉ phép không tồn tại.' };

  if (don.trang_thai !== 'choDuyet') {
    return { ok: false, loi: `Đơn này đã được xử lý trước đó (${don.trang_thai}).` };
  }

  // NGĂN CHẶN TỰ PHÊ DUYỆT: Người gửi đơn không được tự duyệt đơn của chính mình
  if (contextUser?.nhan_vien_id && don.nhan_vien_id === contextUser.nhan_vien_id) {
    return { ok: false, loi: 'Bạn không thể tự phê duyệt đơn nghỉ phép của chính mình! Đơn này cần được người quản lý cấp trên phê duyệt độc lập.' };
  }

  const laDonTruongPhong = kiemTraLaTruongPhong(don);

  // Phân quyền theo vai trò người duyệt:
  if (quyen === 'truongphong') {
    const myPbId = contextUser?.phong_ban_id || (myNvId ? (await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]))[0]?.[0]?.phong_ban_id : null);
    if (!myPbId || Number(myPbId) !== Number(don.phong_ban_id)) {
      return { ok: false, loi: 'Trưởng phòng chỉ được duyệt đơn của nhân viên thuộc phòng ban mình quản lý.' };
    }
    // 2. Trưởng phòng không được duyệt đơn của Trưởng phòng khác
    if (laDonTruongPhong) {
      return { ok: false, loi: 'Trưởng phòng không thể phê duyệt đơn của Trưởng phòng khác. Thẩm quyền này thuộc về Ban Giám đốc.' };
    }
  } else if (quyen === 'giamdoc') {
    // Giám đốc có thẩm quyền phê duyệt đơn của các Trưởng phòng
    if (!laDonTruongPhong) {
      return { ok: false, loi: 'Giám đốc chỉ có thẩm quyền phê duyệt đơn nghỉ phép của các Trưởng phòng. Đơn của nhân viên trực thuộc do Trưởng phòng phụ trách phê duyệt.' };
    }
  }

  // Kiểm tra tháng của các ngày nghỉ đã bị chốt công chưa
  const dsNgay = layDanhSachNgayNghi(don.ngay_bat_dau, don.ngay_ket_thuc);
  for (const ngayStr of dsNgay) {
    const [y, m] = ngayStr.split('-').map(Number);
    const [sttRows] = await db.execute('SELECT chot_cong FROM trang_thai_thang WHERE thang = ? AND nam = ?', [m, y]);
    if (sttRows[0]?.chot_cong) {
      return { ok: false, loi: `Không thể duyệt đơn: Tháng ${m}/${y} đã được chốt bảng công.` };
    }
  }

  let chucDanhNguoiDuyet = '';
  if (quyen === 'giamdoc') chucDanhNguoiDuyet = '[Giám đốc] ';
  else if (quyen === 'truongphong') chucDanhNguoiDuyet = '[Trưởng phòng] ';
  else if (quyen === 'admin') chucDanhNguoiDuyet = '[Admin] ';

  const tenNguoiDuyet = contextUser?.ho_ten 
    ? `${chucDanhNguoiDuyet}${contextUser.ho_ten}` 
    : (contextUser?.ten_dang_nhap || 'Ban Quản trị');
  const nguoiDuyetId = contextUser?.id || null;

  // Sử dụng Transaction để đảm bảo tính toàn vẹn giữa nghi_phep và cham_cong
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Cập nhật trạng thái đơn
    await conn.execute(`
      UPDATE nghi_phep
      SET trang_thai = 'daDuyet',
          nguoi_duyet_id = ?,
          ten_nguoi_duyet = ?,
          ngay_duyet = NOW(),
          ly_do_tu_choi = NULL
      WHERE id = ?
    `, [nguoiDuyetId, tenNguoiDuyet, donId]);

    // 2. Ghi nhận chấm công cho từng ngày nghỉ
    const trangThaiDongBo = (don.loai_nghi === 'khongLuong') ? 'khongLuong' : 'nghiPhep';
    for (const ngayStr of dsNgay) {
      const ghiChuNghi = (don.loai_nghi === 'khongLuong')
        ? `Nghỉ không lương theo đơn ${don.ma_don}: ${don.ly_do}`
        : `Nghỉ phép theo đơn ${don.ma_don}: ${don.ly_do}`;

      await conn.execute(`
        INSERT INTO cham_cong (nhan_vien_id, ngay, trang_thai, gio_vao, gio_ra, so_gio_lam, ghi_chu)
        VALUES (?, ?, ?, NULL, NULL, 0, ?)
        ON DUPLICATE KEY UPDATE
          trang_thai = VALUES(trang_thai),
          gio_vao = NULL,
          gio_ra = NULL,
          so_gio_lam = 0,
          ghi_chu = VALUES(ghi_chu)
      `, [don.nhan_vien_id, ngayStr, trangThaiDongBo, ghiChuNghi]);
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  await ghiLog(contextUser, 'DUYỆT ĐƠN NGHỈ PHÉP', 'Nghỉ phép', `Duyệt đơn ${don.ma_don} cho ${laDonTruongPhong ? 'Trưởng phòng ' : ''}${don.ho_ten} (${don.so_ngay_nghi} ngày)`, donId);

  return { ok: true, soNgayDongBo: dsNgay.length };
}

/**
 * Từ chối đơn nghỉ phép (Bắt buộc có lý do từ chối):
 * - Trưởng phòng: từ chối đơn nhân viên trong phòng ban mình
 * - Giám đốc: từ chối đơn xin nghỉ phép của các Trưởng phòng
 * - Admin: từ chối toàn bộ đơn nghỉ phép toàn công ty
 */
async function tuChoiDonNghiPhep(donId, lyDoTuChoi, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  if (!['admin', 'truongphong', 'giamdoc'].includes(quyen)) {
    return { ok: false, loi: 'Bạn không có quyền từ chối đơn nghỉ phép.' };
  }

  if (!lyDoTuChoi || !lyDoTuChoi.trim()) {
    return { ok: false, loi: 'Vui lòng nhập lý do từ chối đơn nghỉ phép.' };
  }

  const [rows] = await db.execute(`
    SELECT np.*, nv.phong_ban_id, nv.ho_ten, nv.ma_nhan_vien,
           cv.ten_chuc_vu, cv.ma_chuc_vu, cv.cap_bac,
           (SELECT tk.quyen FROM tai_khoan tk WHERE tk.nhan_vien_id = nv.id LIMIT 1) AS tai_khoan_quyen
    FROM nghi_phep np
    JOIN nhan_vien nv ON np.nhan_vien_id = nv.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE np.id = ?
  `, [donId]);
  const don = rows[0];
  if (!don) return { ok: false, loi: 'Đơn nghỉ phép không tồn tại.' };

  if (don.trang_thai !== 'choDuyet') {
    return { ok: false, loi: `Đơn này đã được xử lý trước đó (${don.trang_thai}).` };
  }

  // NGĂN CHẶN TỰ TỪ CHỐI: Không tự xử lý đơn của chính mình
  if (contextUser?.nhan_vien_id && don.nhan_vien_id === contextUser.nhan_vien_id) {
    return { ok: false, loi: 'Bạn không thể tự xử lý đơn nghỉ phép của chính mình. Vui lòng dùng chức năng Hủy đơn nếu muốn rút lại yêu cầu.' };
  }

  const laDonTruongPhong = kiemTraLaTruongPhong(don);

  if (quyen === 'truongphong') {
    const myPbId = contextUser?.phong_ban_id || (myNvId ? (await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]))[0]?.[0]?.phong_ban_id : null);
    if (!myPbId || Number(myPbId) !== Number(don.phong_ban_id)) {
      return { ok: false, loi: 'Trưởng phòng chỉ được xử lý đơn thuộc phòng ban mình phụ trách.' };
    }
    if (laDonTruongPhong) {
      return { ok: false, loi: 'Trưởng phòng không thể từ chối đơn của Trưởng phòng khác. Thẩm quyền này thuộc về Ban Giám đốc.' };
    }
  } else if (quyen === 'giamdoc') {
    if (!laDonTruongPhong) {
      return { ok: false, loi: 'Giám đốc chỉ có thẩm quyền xử lý đơn nghỉ phép của các Trưởng phòng. Đơn của nhân viên trực thuộc do Trưởng phòng phụ trách xử lý.' };
    }
  }

  let chucDanhNguoiDuyet = '';
  if (quyen === 'giamdoc') chucDanhNguoiDuyet = '[Giám đốc] ';
  else if (quyen === 'truongphong') chucDanhNguoiDuyet = '[Trưởng phòng] ';
  else if (quyen === 'admin') chucDanhNguoiDuyet = '[Admin] ';

  const tenNguoiDuyet = contextUser?.ho_ten 
    ? `${chucDanhNguoiDuyet}${contextUser.ho_ten}` 
    : (contextUser?.ten_dang_nhap || 'Ban Quản trị');
  const nguoiDuyetId = contextUser?.id || null;

  await db.execute(`
    UPDATE nghi_phep
    SET trang_thai = 'tuChoi',
        nguoi_duyet_id = ?,
        ten_nguoi_duyet = ?,
        ngay_duyet = NOW(),
        ly_do_tu_choi = ?
    WHERE id = ?
  `, [nguoiDuyetId, tenNguoiDuyet, lyDoTuChoi.trim(), donId]);

  await ghiLog(contextUser, 'TỪ CHỐI ĐƠN NGHỈ PHÉP', 'Nghỉ phép', `Từ chối đơn ${don.ma_don} của ${laDonTruongPhong ? 'Trưởng phòng ' : ''}${don.ho_ten}. Lý do: ${lyDoTuChoi}`, donId);

  return { ok: true };
}

/**
 * Lấy chi tiết một đơn nghỉ phép theo ID
 */
async function layChiTietDon(donId, contextUser = null) {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT np.*, nv.ho_ten, nv.ma_nhan_vien, pb.ten_phong_ban, nv.phong_ban_id,
           cv.ten_chuc_vu, cv.ma_chuc_vu, cv.cap_bac,
           (SELECT tk.quyen FROM tai_khoan tk WHERE tk.nhan_vien_id = nv.id LIMIT 1) AS tai_khoan_quyen
    FROM nghi_phep np
    JOIN nhan_vien nv ON np.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE np.id = ?
  `, [donId]);
  const don = rows[0];
  if (!don) return null;

  // Kiểm tra quyền xem chi tiết đơn
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;
  if ((quyen === 'nhanvien' || quyen === 'thucTap') && don.nhan_vien_id !== myNvId) {
    return null;
  }
  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id && don.phong_ban_id !== me[0].phong_ban_id) {
      return null;
    }
  }

  return don;
}

module.exports = {
  taoMaDonNghi,
  tinhSoNgayNghiDuKien,
  layDanhSachDon,
  layChiTietDon,
  layHanMucNghiPhep,
  taoDonNghiPhep,
  huyDonNghiPhep,
  duyetDonNghiPhep,
  tuChoiDonNghiPhep
};
