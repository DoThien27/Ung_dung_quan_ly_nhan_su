/**
 * Module quản lý Hợp đồng lao động (hop_dong)
 * - CRUD hợp đồng liên kết với hồ sơ nhân viên
 * - Gia hạn hợp đồng (lưu vết vào lich_su_hop_dong)
 * - Chấm dứt hợp đồng
 * - Thống kê cảnh báo: sắp hết hạn (30 ngày), đã hết hạn, sắp có hiệu lực
 * - Lưu trữ file đính kèm hợp đồng an toàn trong uploads/contracts/
 */

const path = require('path');
const fs = require('fs');
const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');

const THU_MUC_HOP_DONG = path.join(__dirname, '..', '..', 'uploads', 'contracts');

// Đảm bảo thư mục lưu trữ hợp đồng tồn tại
if (!fs.existsSync(THU_MUC_HOP_DONG)) {
  fs.mkdirSync(THU_MUC_HOP_DONG, { recursive: true });
}

/**
 * Sinh mã hợp đồng tự động HD001, HD002...
 */
async function taoMaHopDong() {
  const db = layDB();
  const [rows] = await db.execute(`SELECT ma_hop_dong FROM hop_dong`);
  if (rows.length === 0) return 'HD0001';

  let maxSo = 0;
  rows.forEach(r => {
    const m = r.ma_hop_dong ? r.ma_hop_dong.match(/\d+/) : null;
    if (m) {
      const s = parseInt(m[0], 10);
      if (s > maxSo) maxSo = s;
    }
  });
  const nextSo = maxSo + 1;
  const padLen = nextSo < 1000 ? 4 : String(nextSo).length;
  return 'HD' + String(nextSo).padStart(padLen, '0');
}

/**
 * Tính trạng thái thực tế của hợp đồng dựa trên ngày hiệu lực & ngày hết hạn
 */
function tinhTrangThaiHopDong(hd) {
  if (hd.trang_thai === 'daChamDut') return 'daChamDut';

  const homNay = new Date();
  homNay.setHours(0, 0, 0, 0);

  const start = new Date(hd.ngay_hieu_luc);
  start.setHours(0, 0, 0, 0);

  if (start > homNay) return 'chuaHieuLuc';

  if (!hd.ngay_het_han) {
    hd.so_ngay_con_lai = null;
    return 'dangHieuLuc';
  }

  const end = new Date(hd.ngay_het_han);
  end.setHours(23, 59, 59, 999);

  const thoiGianConLai = end.getTime() - homNay.getTime();
  const soNgayConLai = Math.ceil(thoiGianConLai / (1000 * 60 * 60 * 24));
  hd.so_ngay_con_lai = soNgayConLai;

  if (end < homNay) return 'hetHan';
  if (soNgayConLai <= 30 && soNgayConLai >= 0) return 'sapHetHan';

  return 'dangHieuLuc';
}

/**
 * RÀNG BUỘC TOÀN VẸN: Tự động đồng bộ trạng thái nhân viên theo hợp đồng lao động
 * - Hợp đồng hết hạn (ngay_het_han < homNay) hoặc đã chấm dứt (daChamDut) -> Chuyển nhân viên sang 'nghiViec'
 * - Hợp đồng còn hạn (ngay_het_han >= homNay hoặc không thời hạn) và đang hiệu lực -> Khôi phục nhân viên sang 'dangLam'
 */
async function dongBoTrangThaiHetHanHopDong() {
  const db = layDB();
  const homNay = new Date().toISOString().split('T')[0];

  try {
    // 1. Cập nhật các hợp đồng đã hết hạn (ngay_het_han < homNay và chưa chấm dứt)
    await db.execute(`
      UPDATE hop_dong 
      SET trang_thai = 'hetHan' 
      WHERE ngay_het_han IS NOT NULL 
        AND ngay_het_han < ? 
        AND trang_thai NOT IN ('hetHan', 'daChamDut')
    `, [homNay]);

    // 2. Chuyển nhân viên sang 'nghiViec' nếu có hợp đồng đã hết hạn hoặc đã chấm dứt (và không còn hợp đồng nào khác đang có hiệu lực)
    const [resNghiViec] = await db.execute(`
      UPDATE nhan_vien nv
      SET nv.trang_thai = 'nghiViec'
      WHERE nv.trang_thai != 'nghiViec'
        AND EXISTS (
          SELECT 1 FROM hop_dong hd 
          WHERE hd.nhan_vien_id = nv.id
            AND ((hd.ngay_het_han IS NOT NULL AND hd.ngay_het_han < ?) OR hd.trang_thai IN ('daChamDut', 'hetHan'))
        )
        AND NOT EXISTS (
          SELECT 1 FROM hop_dong hd2
          WHERE hd2.nhan_vien_id = nv.id
            AND hd2.trang_thai NOT IN ('daChamDut', 'hetHan')
            AND (hd2.ngay_het_han IS NULL OR hd2.ngay_het_han >= ?)
        )
    `, [homNay, homNay]);

    // 3. Khôi phục nhân viên sang 'dangLam' nếu hợp đồng đang còn hạn và có hiệu lực
    const [resDangLam] = await db.execute(`
      UPDATE nhan_vien nv
      JOIN hop_dong hd ON hd.nhan_vien_id = nv.id
      SET nv.trang_thai = 'dangLam'
      WHERE (
        (hd.ngay_het_han IS NULL OR hd.ngay_het_han >= ?)
        AND hd.trang_thai NOT IN ('daChamDut', 'hetHan')
      )
      AND nv.trang_thai = 'nghiViec'
    `, [homNay]);

    return {
      soNhanVienNghiViec: resNghiViec.affectedRows || 0,
      soNhanVienKhoiPhuc: resDangLam.affectedRows || 0
    };
  } catch (err) {
    console.warn('[HopDong] Loi dong bo trang thai nhan vien theo HD:', err.message);
    return { soNhanVienNghiViec: 0, soNhanVienKhoiPhuc: 0 };
  }
}

/**
 * RÀNG BUỘC TOÀN VẸN: Tự động đồng bộ 2 chiều giữa Lương hợp đồng và Lương cơ bản nhân sự
 * - Căn cứ pháp lý: Hợp đồng lao động có hiệu lực (chưa chấm dứt) là căn cứ lương cao nhất.
 * - Lương thỏa thuận của hợp đồng > 0 và lệch với lương cơ bản nhân viên -> đồng bộ sang nhan_vien.luong_co_ban.
 * - Nếu hợp đồng chưa có lương (0 hoặc null) mà nhân sự có lương cơ bản -> cập nhật sang hop_dong.luong_thoa_thuan.
 * - Chuẩn hóa toàn bộ giá trị âm (nếu có lỗi cũ) về 0.
 */
async function dongBoLuongHopDongVaNhanVien() {
  const db = layDB();
  try {
    // 1. Chuẩn hóa mọi mức lương âm về 0
    await db.execute(`UPDATE nhan_vien SET luong_co_ban = 0 WHERE luong_co_ban < 0`);
    await db.execute(`UPDATE hop_dong SET luong_thoa_thuan = 0 WHERE luong_thoa_thuan < 0`);

    // 2. Cập nhật nhan_vien.luong_co_ban theo hop_dong.luong_thoa_thuan
    const [resNV] = await db.execute(`
      UPDATE nhan_vien nv
      JOIN hop_dong hd ON hd.nhan_vien_id = nv.id
      SET nv.luong_co_ban = hd.luong_thoa_thuan
      WHERE hd.trang_thai != 'daChamDut'
        AND hd.luong_thoa_thuan > 0
        AND nv.luong_co_ban != hd.luong_thoa_thuan
    `);

    // 3. Cập nhật ngược lại hop_dong.luong_thoa_thuan nếu hợp đồng = 0 mà nv > 0
    const [resHD] = await db.execute(`
      UPDATE hop_dong hd
      JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
      SET hd.luong_thoa_thuan = nv.luong_co_ban
      WHERE hd.trang_thai != 'daChamDut'
        AND (hd.luong_thoa_thuan IS NULL OR hd.luong_thoa_thuan = 0)
        AND nv.luong_co_ban > 0
    `);

    return {
      soBanGhiDongBo: (resNV.affectedRows || 0) + (resHD.affectedRows || 0)
    };
  } catch (err) {
    console.warn('[HopDong] Loi dong bo luong HD va NV:', err.message);
    return { soBanGhiDongBo: 0 };
  }
}

/**
 * Lấy danh sách hợp đồng (lọc, tìm kiếm, phân trang)
 */
async function layDanhSachHopDong(filter = {}, contextUser = null) {
  // Tự động đồng bộ trạng thái nhân viên và đồng bộ mức lương trước khi lấy dữ liệu
  await dongBoTrangThaiHetHanHopDong();
  await dongBoLuongHopDongVaNhanVien();

  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  const page = parseInt(filter.page, 10) || 1;
  const pageSize = parseInt(filter.pageSize, 10) || 15;
  const offset = (page - 1) * pageSize;

  let sqlFrom = `
    FROM hop_dong hd
    JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON hd.chuc_vu_id = cv.id
    WHERE 1=1
  `;
  const params = [];

  if (filter.nhanVienId) {
    sqlFrom += ` AND hd.nhan_vien_id = ?`;
    params.push(filter.nhanVienId);
  }

  if (filter.phongBanId) {
    sqlFrom += ` AND nv.phong_ban_id = ?`;
    params.push(filter.phongBanId);
  }

  if (filter.loaiHopDong) {
    sqlFrom += ` AND hd.loai_hop_dong = ?`;
    params.push(filter.loaiHopDong);
  }

  if (filter.tuKhoa) {
    sqlFrom += ` AND (hd.ma_hop_dong LIKE ? OR hd.so_hop_dong LIKE ? OR nv.ho_ten LIKE ? OR nv.ma_nhan_vien LIKE ?)`;
    const kw = `%${filter.tuKhoa}%`;
    params.push(kw, kw, kw, kw);
  }

  // PHÂN QUYỀN:
  if (quyen === 'nhanvien' || quyen === 'thucTap') {
    if (!myNvId) return { rows: [], total: 0, page, pageSize, totalPages: 0, stats: {} };
    sqlFrom += ` AND hd.nhan_vien_id = ?`;
    params.push(myNvId);
  } else if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sqlFrom += ` AND nv.phong_ban_id = ?`;
      params.push(me[0].phong_ban_id);
    }
  }

  // Lấy toàn bộ để tính trạng thái động chính xác
  const [allRows] = await db.execute(`
    SELECT hd.*, nv.ho_ten, nv.ma_nhan_vien, pb.ten_phong_ban, pb.id as phong_ban_id, cv.ten_chuc_vu
    ${sqlFrom}
    ORDER BY hd.ngay_tao DESC
  `, params);

  // Cập nhật trạng thái động
  const processedRows = allRows.map(hd => {
    const stt = tinhTrangThaiHopDong(hd);
    return { ...hd, trang_thai_tinh: stt };
  });

  // Lọc theo trạng thái sau khi tính nếu có filter.trangThai
  let filteredRows = processedRows;
  if (filter.trangThai) {
    filteredRows = processedRows.filter(r => r.trang_thai_tinh === filter.trangThai || r.trang_thai === filter.trangThai);
  }

  const total = filteredRows.length;
  const pagedRows = filteredRows.slice(offset, offset + pageSize);

  // Thống kê nhanh
  const stats = {
    dangHieuLuc: 0,
    sapHetHan: 0,
    hetHan: 0,
    chuaHieuLuc: 0,
    daChamDut: 0
  };
  processedRows.forEach(r => {
    if (stats[r.trang_thai_tinh] !== undefined) stats[r.trang_thai_tinh]++;
  });

  return {
    rows: pagedRows,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
    stats
  };
}

/**
 * Lấy chi tiết hợp đồng + lịch sử gia hạn/chấm dứt
 */
async function layChiTietHopDong(id, contextUser = null) {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT hd.*, nv.ho_ten, nv.ma_nhan_vien, nv.email, nv.so_dien_thoai, nv.so_cccd,
           pb.ten_phong_ban, pb.id as phong_ban_id, 
           cv.ten_chuc_vu,
           cv_nv.ten_chuc_vu as chuc_vu_nhan_vien
    FROM hop_dong hd
    JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON hd.chuc_vu_id = cv.id
    LEFT JOIN chuc_vu cv_nv ON nv.chuc_vu_id = cv_nv.id
    WHERE hd.id = ?
  `, [id]);

  if (rows.length === 0) return null;
  const hd = rows[0];
  if (!hd.ten_chuc_vu && hd.chuc_vu_nhan_vien) {
    hd.ten_chuc_vu = hd.chuc_vu_nhan_vien;
  }
  hd.trang_thai_tinh = tinhTrangThaiHopDong(hd);

  // Kiểm tra quyền xem chi tiết hợp đồng
  if (contextUser) {
    const quyen = contextUser.quyen || 'nhanvien';
    const myNvId = contextUser.nhan_vien_id;

    if ((quyen === 'nhanvien' || quyen === 'thucTap') && hd.nhan_vien_id !== myNvId) {
      return null;
    }
    if (quyen === 'truongphong' && myNvId) {
      const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
      if (!me[0]?.phong_ban_id || hd.phong_ban_id !== me[0].phong_ban_id) {
        return null;
      }
    }
  }

  // Lấy lịch sử biến động hợp đồng
  const [lichSu] = await db.execute(`
    SELECT * FROM lich_su_hop_dong
    WHERE hop_dong_id = ?
    ORDER BY ngay_tao DESC
  `, [id]);

  return { ...hd, lichSu };
}

/**
 * Thêm hợp đồng mới
 */
async function themHopDong(data, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';

  if (!['admin', 'truongphong'].includes(quyen)) {
    return { ok: false, loi: 'Bạn không có quyền tạo hợp đồng lao động.' };
  }

  if (!data.nhan_vien_id) return { ok: false, loi: 'Vui lòng chọn nhân viên sở hữu hợp đồng.' };
  if (!data.loai_hop_dong) return { ok: false, loi: 'Vui lòng chọn loại hợp đồng.' };
  if (!data.ngay_hieu_luc) return { ok: false, loi: 'Vui lòng chọn ngày bắt đầu hiệu lực.' };

  // Số hợp đồng là mã của hợp đồng tự sinh nếu không truyền hoặc để trống
  const maHD = (data.ma_hop_dong && String(data.ma_hop_dong).trim()) ? String(data.ma_hop_dong).trim() : await taoMaHopDong();
  const soHD = (data.so_hop_dong && String(data.so_hop_dong).trim()) ? String(data.so_hop_dong).trim() : maHD;

  // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Mỗi nhân viên chỉ có duy nhất 1 hợp đồng lao động đang hiệu lực (chưa chấm dứt)
  const [hdTonTai] = await db.execute(
    `SELECT hd.id, hd.ma_hop_dong, hd.so_hop_dong, nv.ho_ten, nv.ma_nhan_vien 
     FROM hop_dong hd 
     JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id 
     WHERE hd.nhan_vien_id = ? AND hd.trang_thai != 'daChamDut'`,
    [data.nhan_vien_id]
  );
  if (hdTonTai.length > 0) {
    const nvInfo = `${hdTonTai[0].ho_ten} (${hdTonTai[0].ma_nhan_vien})`;
    return {
      ok: false,
      loi: `Nhân viên ${nvInfo} đã có hợp đồng lao động đang hiệu lực trên hệ thống (Mã: ${hdTonTai[0].ma_hop_dong} - Số: ${hdTonTai[0].so_hop_dong}). Mỗi nhân viên chỉ được phép có 1 hợp đồng lao động hiệu lực tại một thời điểm. Vui lòng sử dụng chức năng "Gia hạn" hoặc "Chỉnh sửa" hợp đồng hiện có.`
    };
  }

  // Ràng buộc quyền Trưởng phòng: Chỉ ký cho nhân viên phòng mình & lấy lương theo khung chức vụ
  if (quyen === 'truongphong') {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [contextUser.nhan_vien_id]);
    const [target] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [data.nhan_vien_id]);
    if (!target[0] || target[0].phong_ban_id !== me[0]?.phong_ban_id) {
      return { ok: false, loi: 'Trưởng phòng chỉ được ký hợp đồng cho nhân viên thuộc phòng ban mình phụ trách.' };
    }
    // Lương thỏa thuận mặc định lấy theo khung chức vụ (không cho trưởng phòng tự ý đặt mức lương thỏa thuận vượt quyền)
    if (data.chuc_vu_id) {
      const [cv] = await db.execute('SELECT luong_co_ban FROM chuc_vu WHERE id = ?', [data.chuc_vu_id]);
      data.luong_thoa_thuan = cv[0]?.luong_co_ban || 0;
    }
  }

  // Ràng buộc lương thỏa thuận không được để giá trị âm
  if (data.luong_thoa_thuan !== undefined && data.luong_thoa_thuan !== null && data.luong_thoa_thuan !== '') {
    const ltt = parseFloat(data.luong_thoa_thuan);
    if (isNaN(ltt) || ltt < 0) {
      return { ok: false, loi: 'Mức lương thỏa thuận không được để giá trị âm.' };
    }
  }

  // Kiểm tra ngày hết hạn
  if (data.ngay_het_han && data.ngay_het_han < data.ngay_hieu_luc) {
    return { ok: false, loi: 'Ngày hết hạn không được trước ngày bắt đầu hiệu lực.' };
  }

  // Kiểm tra trùng số hợp đồng
  const [trungSo] = await db.execute(`SELECT id FROM hop_dong WHERE so_hop_dong = ?`, [soHD]);
  if (trungSo.length > 0) {
    return { ok: false, loi: `Số hợp đồng "${soHD}" đã tồn tại trên hệ thống.` };
  }

  // Xác định trạng thái ban đầu
  const sttBanDau = tinhTrangThaiHopDong({
    trang_thai: 'dangHieuLuc',
    ngay_hieu_luc: data.ngay_hieu_luc,
    ngay_het_han: data.ngay_het_han || null
  });

  const luongHopDong = Math.max(0, parseFloat(data.luong_thoa_thuan) || 0);

  const [res] = await db.execute(`
    INSERT INTO hop_dong (
      ma_hop_dong, so_hop_dong, nhan_vien_id, loai_hop_dong, ngay_ky,
      ngay_hieu_luc, ngay_het_han, chuc_vu_id, chuc_danh, luong_thoa_thuan,
      tep_dinh_kem, trang_thai, ghi_chu
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    maHD, soHD, data.nhan_vien_id, data.loai_hop_dong,
    data.ngay_ky || null, data.ngay_hieu_luc, data.ngay_het_han || null,
    data.chuc_vu_id || null, data.chuc_danh || null, luongHopDong,
    data.tep_dinh_kem || null, sttBanDau, data.ghi_chu || null
  ]);

  // RÀNG BUỘC ĐỒNG BỘ: Tự động cập nhật mức lương cơ bản của nhân sự theo hợp đồng lao động vừa ký
  await db.execute(`UPDATE nhan_vien SET luong_co_ban = ? WHERE id = ?`, [luongHopDong, data.nhan_vien_id]);

  // RÀNG BUỘC PHỤC HỒI: Nếu nhân viên đang ở trạng thái 'nghiViec' mà hợp đồng mới có hiệu lực, tự động chuyển về 'dangLam' và xóa ngày nghỉ việc
  if (sttBanDau === 'dangHieuLuc') {
    await db.execute(`UPDATE nhan_vien SET trang_thai = 'dangLam', ngay_nghi_viec = NULL WHERE id = ?`, [data.nhan_vien_id]);
    await db.execute(`UPDATE tai_khoan SET trang_thai = 1 WHERE nhan_vien_id = ?`, [data.nhan_vien_id]);
  }

  // Ghi nhật ký lịch sử hợp đồng
  await db.execute(`
    INSERT INTO lich_su_hop_dong (hop_dong_id, loai_thao_tac, ngay_hieu_luc_moi, ngay_het_han_moi, luong_moi, noi_dung, nguoi_thuc_hien)
    VALUES (?, 'TAO_MOI', ?, ?, ?, 'Ký tạo mới hợp đồng', ?)
  `, [
    res.insertId, data.ngay_hieu_luc, data.ngay_het_han || null,
    luongHopDong, contextUser?.ho_ten || contextUser?.ten_dang_nhap || 'Admin'
  ]);

  await ghiLog(contextUser, 'TẠO HỢP ĐỒNG', 'Hợp đồng', `Tạo hợp đồng ${maHD} - Số: ${soHD}`, res.insertId);

  return { ok: true, id: res.insertId, maHD, soHD };
}

/**
 * Cập nhật thông tin hợp đồng
 */
async function suaHopDong(id, data, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';

  if (!['admin', 'truongphong'].includes(quyen)) {
    return { ok: false, loi: 'Bạn không có quyền chỉnh sửa hợp đồng.' };
  }

  // Ràng buộc quyền Trưởng phòng
  if (quyen === 'truongphong') {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [contextUser.nhan_vien_id]);
    const [target] = await db.execute(`
      SELECT nv.phong_ban_id, hd.luong_thoa_thuan
      FROM hop_dong hd JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
      WHERE hd.id = ?
    `, [id]);
    if (!target[0] || target[0].phong_ban_id !== me[0]?.phong_ban_id) {
      return { ok: false, loi: 'Trưởng phòng chỉ được chỉnh sửa hợp đồng của nhân viên thuộc phòng ban mình phụ trách.' };
    }
    // Không cho phép Trưởng phòng tự ý thay đổi mức lương thỏa thuận
    data.luong_thoa_thuan = target[0].luong_thoa_thuan;
  }

  // Ràng buộc lương thỏa thuận không được để giá trị âm
  if (data.luong_thoa_thuan !== undefined && data.luong_thoa_thuan !== null && data.luong_thoa_thuan !== '') {
    const ltt = parseFloat(data.luong_thoa_thuan);
    if (isNaN(ltt) || ltt < 0) {
      return { ok: false, loi: 'Mức lương thỏa thuận không được để giá trị âm.' };
    }
  }

  const [currentHd] = await db.execute('SELECT * FROM hop_dong WHERE id = ?', [id]);
  if (!currentHd[0]) return { ok: false, loi: 'Hợp đồng không tồn tại.' };

  // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Hợp đồng đã chấm dứt chỉ cho xem, không được phép chỉnh sửa
  if (currentHd[0].trang_thai === 'daChamDut') {
    return {
      ok: false,
      loi: 'Hợp đồng lao động này đã chấm dứt hiệu lực. Hệ thống chỉ cho phép xem và không được phép chỉnh sửa.'
    };
  }

  const soHD = (data.so_hop_dong && String(data.so_hop_dong).trim()) 
    ? String(data.so_hop_dong).trim() 
    : (currentHd[0].so_hop_dong || currentHd[0].ma_hop_dong);

  if (!data.ngay_hieu_luc) return { ok: false, loi: 'Ngày hiệu lực không được để trống.' };

  if (data.ngay_het_han && data.ngay_het_han < data.ngay_hieu_luc) {
    return { ok: false, loi: 'Ngày hết hạn không được trước ngày bắt đầu hiệu lực.' };
  }

  // Kiểm tra ràng buộc duy nhất nếu có cập nhật nhan_vien_id
  if (data.nhan_vien_id) {
    const [hdKhac] = await db.execute(
      `SELECT hd.id, hd.ma_hop_dong, hd.so_hop_dong, nv.ho_ten, nv.ma_nhan_vien 
       FROM hop_dong hd 
       JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id 
       WHERE hd.nhan_vien_id = ? AND hd.id != ? AND hd.trang_thai != 'daChamDut'`,
      [data.nhan_vien_id, id]
    );
    if (hdKhac.length > 0) {
      const nvInfo = `${hdKhac[0].ho_ten} (${hdKhac[0].ma_nhan_vien})`;
      return {
        ok: false,
        loi: `Nhân viên ${nvInfo} đã có hợp đồng lao động khác trên hệ thống (${hdKhac[0].ma_hop_dong} - Số: ${hdKhac[0].so_hop_dong}). Mỗi nhân viên chỉ được phép có 1 hợp đồng lao động duy nhất.`
      };
    }
  }

  // Kiểm tra trùng số hợp đồng (loại trừ chính hợp đồng đang sửa)
  const [trungSo] = await db.execute(`SELECT id FROM hop_dong WHERE so_hop_dong = ? AND id != ?`, [soHD, id]);
  if (trungSo.length > 0) {
    return { ok: false, loi: `Số hợp đồng "${soHD}" đã được sử dụng cho hợp đồng khác.` };
  }

  // Kiểm tra trạng thái hiện tại để tính lại trạng thái hiệu lực nếu chưa chấm dứt
  let newStt = currentHd[0]?.trang_thai;
  if (newStt !== 'daChamDut') {
    newStt = tinhTrangThaiHopDong({
      trang_thai: 'dangHieuLuc',
      ngay_hieu_luc: data.ngay_hieu_luc,
      ngay_het_han: data.ngay_het_han || null
    });
  }

  // Xử lý tệp đính kèm: Nếu yêu cầu xóa tệp (xoa_tep === true) thì set NULL, ngược lại nếu có tệp mới thì lưu, không thì giữ nguyên
  let sqlTep = 'tep_dinh_kem = COALESCE(?, tep_dinh_kem)';
  let valTep = data.tep_dinh_kem || null;
  if (data.xoa_tep && !data.tep_dinh_kem) {
    sqlTep = 'tep_dinh_kem = NULL';
  }

  const luongHopDong = Math.max(0, parseFloat(data.luong_thoa_thuan) || 0);

  const sqlUpdate = `
    UPDATE hop_dong
    SET so_hop_dong = ?,
        loai_hop_dong = ?,
        ngay_ky = ?,
        ngay_hieu_luc = ?,
        ngay_het_han = ?,
        chuc_vu_id = ?,
        chuc_danh = ?,
        luong_thoa_thuan = ?,
        ${sqlTep},
        trang_thai = ?,
        ghi_chu = ?
    WHERE id = ?
  `;

  const paramsUpdate = [
    soHD, data.loai_hop_dong, data.ngay_ky || null,
    data.ngay_hieu_luc, data.ngay_het_han || null, data.chuc_vu_id || null,
    data.chuc_danh || null, luongHopDong
  ];
  if (sqlTep.includes('COALESCE')) {
    paramsUpdate.push(valTep);
  }
  paramsUpdate.push(newStt, data.ghi_chu || null, id);

  await db.execute(sqlUpdate, paramsUpdate);

  // RÀNG BUỘC: Đồng bộ trạng thái và mức lương nhân viên theo hợp đồng sau khi cập nhật
  const [hdOwner] = await db.execute('SELECT nhan_vien_id FROM hop_dong WHERE id = ?', [id]);
  const nvId = hdOwner[0]?.nhan_vien_id;
  if (nvId) {
    // 1. Đồng bộ mức lương sang hồ sơ nhân viên
    await db.execute(`UPDATE nhan_vien SET luong_co_ban = ? WHERE id = ?`, [luongHopDong, nvId]);

    // 2. Đồng bộ trạng thái làm việc theo thời hạn
    const homNay = new Date().toISOString().split('T')[0];
    if (newStt === 'daChamDut' || (data.ngay_het_han && data.ngay_het_han < homNay)) {
      await db.execute(`UPDATE nhan_vien SET trang_thai = 'nghiViec' WHERE id = ?`, [nvId]);
    } else if (!data.ngay_het_han || data.ngay_het_han >= homNay) {
      await db.execute(`UPDATE nhan_vien SET trang_thai = 'dangLam' WHERE id = ? AND trang_thai = 'nghiViec'`, [nvId]);
    }
  }

  // Ghi nhận vào bảng lịch sử hợp đồng
  await db.execute(`
    INSERT INTO lich_su_hop_dong (hop_dong_id, loai_thao_tac, ngay_hieu_luc_moi, ngay_het_han_moi, luong_moi, noi_dung, nguoi_thuc_hien)
    VALUES (?, 'CAP_NHAT', ?, ?, ?, ?, ?)
  `, [
    id, data.ngay_hieu_luc, data.ngay_het_han || null,
    luongHopDong,
    `Cập nhật thông tin hợp đồng số: ${soHD}`,
    contextUser?.ho_ten || contextUser?.ten_dang_nhap || 'Admin'
  ]);

  await ghiLog(contextUser, 'CẬP NHẬT HỢP ĐỒNG', 'Hợp đồng', `Cập nhật thông tin hợp đồng ID=${id}`, id);

  return { ok: true };
}

/**
 * Gia hạn hợp đồng (cập nhật ngày hết hạn mới & lưu lịch sử gia hạn)
 */
async function giaHanHopDong(id, data, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';

  if (!['admin', 'truongphong'].includes(quyen)) {
    return { ok: false, loi: 'Bạn không có quyền gia hạn hợp đồng.' };
  }

  const [rows] = await db.execute(`
    SELECT hd.*, nv.phong_ban_id, nv.ho_ten
    FROM hop_dong hd
    JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
    WHERE hd.id = ?
  `, [id]);
  const hd = rows[0];
  if (!hd) return { ok: false, loi: 'Hợp đồng không tồn tại.' };

  // Ràng buộc quyền Trưởng phòng: Kiểm tra phòng ban và giữ nguyên mức lương
  if (quyen === 'truongphong') {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [contextUser.nhan_vien_id]);
    if (!me[0]?.phong_ban_id || hd.phong_ban_id !== me[0].phong_ban_id) {
      return { ok: false, loi: 'Trưởng phòng chỉ được gia hạn hợp đồng của nhân viên thuộc phòng mình.' };
    }
    data.luong_moi = hd.luong_thoa_thuan;
  }

  const ngayHetHanMoi = data.ngay_het_han_moi;
  if (!ngayHetHanMoi) return { ok: false, loi: 'Vui lòng chọn ngày hết hạn mới.' };

  if (ngayHetHanMoi <= hd.ngay_hieu_luc) {
    return { ok: false, loi: 'Ngày hết hạn mới phải sau ngày bắt đầu hiệu lực của hợp đồng.' };
  }

  // Ràng buộc mức lương mới không được để giá trị âm
  if (data.luong_moi !== undefined && data.luong_moi !== null && data.luong_moi !== '') {
    const lm = parseFloat(data.luong_moi);
    if (isNaN(lm) || lm < 0) {
      return { ok: false, loi: 'Mức lương mới khi gia hạn không được để giá trị âm.' };
    }
  }

  const luongMoi = Math.max(0, data.luong_moi ? parseFloat(data.luong_moi) : hd.luong_thoa_thuan);
  const nguoiThucHien = contextUser?.ho_ten || contextUser?.ten_dang_nhap || 'Admin';

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(`
      UPDATE hop_dong
      SET ngay_het_han = ?,
          luong_thoa_thuan = ?,
          trang_thai = 'dangHieuLuc'
      WHERE id = ?
    `, [ngayHetHanMoi, luongMoi, id]);

    // RÀNG BUỘC ĐỒNG BỘ: Cập nhật mức lương cơ bản trong hồ sơ nhân viên theo mức lương mới gia hạn
    await conn.execute(`
      UPDATE nhan_vien
      SET luong_co_ban = ?
      WHERE id = ?
    `, [luongMoi, hd.nhan_vien_id]);

    // RÀNG BUỘC: Khôi phục nhân viên sang 'dangLam' nếu ngày hết hạn mới có hiệu lực
    const homNay = new Date().toISOString().split('T')[0];
    if (ngayHetHanMoi >= homNay) {
      await conn.execute(`
        UPDATE nhan_vien
        SET trang_thai = 'dangLam'
        WHERE id = ? AND trang_thai = 'nghiViec'
      `, [hd.nhan_vien_id]);
    }

    await conn.execute(`
      INSERT INTO lich_su_hop_dong (hop_dong_id, loai_thao_tac, ngay_het_han_moi, luong_moi, noi_dung, nguoi_thuc_hien)
      VALUES (?, 'GIA_HAN', ?, ?, ?, ?)
    `, [id, ngayHetHanMoi, luongMoi, data.ghi_chu || 'Gia hạn thời hạn hợp đồng (Khôi phục trạng thái Đang làm việc)', nguoiThucHien]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  await ghiLog(contextUser, 'GIA HẠN HỢP ĐỒNG', 'Hợp đồng', `Gia hạn hợp đồng ${hd.ma_hop_dong} đến ${ngayHetHanMoi} (NV ${hd.ho_ten} đang làm việc)`, id);

  return { ok: true };
}

/**
 * Chấm dứt hợp đồng lao động
 */
async function chamDutHopDong(id, data, contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';

  if (!['admin', 'truongphong'].includes(quyen)) {
    return { ok: false, loi: 'Bạn không có quyền chấm dứt hợp đồng.' };
  }

  const [rows] = await db.execute(`
    SELECT hd.*, nv.phong_ban_id, nv.ho_ten
    FROM hop_dong hd
    JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
    WHERE hd.id = ?
  `, [id]);
  const hd = rows[0];
  if (!hd) return { ok: false, loi: 'Hợp đồng không tồn tại.' };

  // RÀNG BUỘC NGHIỆP VỤ: Không chấm dứt lại hợp đồng đã chấm dứt
  if (hd.trang_thai === 'daChamDut') {
    return { ok: false, loi: 'Hợp đồng này đã ở trạng thái chấm dứt hiệu lực trước đó.' };
  }

  // Ràng buộc quyền Trưởng phòng: Kiểm tra phòng ban
  if (quyen === 'truongphong') {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [contextUser.nhan_vien_id]);
    if (!me[0]?.phong_ban_id || hd.phong_ban_id !== me[0].phong_ban_id) {
      return { ok: false, loi: 'Trưởng phòng chỉ được chấm dứt hợp đồng của nhân viên thuộc phòng mình.' };
    }
  }

  const now = new Date();
  const nam = now.getFullYear();
  const thang = String(now.getMonth() + 1).padStart(2, '0');
  const ngay = String(now.getDate()).padStart(2, '0');
  const homNay = `${nam}-${thang}-${ngay}`;

  let ngayChamDut = data.ngay_cham_dut;
  if (ngayChamDut instanceof Date) {
    ngayChamDut = `${ngayChamDut.getFullYear()}-${String(ngayChamDut.getMonth() + 1).padStart(2, '0')}-${String(ngayChamDut.getDate()).padStart(2, '0')}`;
  } else if (typeof ngayChamDut === 'string') {
    ngayChamDut = ngayChamDut.trim();
  }
  if (!ngayChamDut) {
    ngayChamDut = homNay;
  }

  // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Ngày chấm dứt hợp đồng không được nhỏ hơn ngày hôm nay
  if (ngayChamDut < homNay) {
    const homNayFormat = `${ngay}/${thang}/${nam}`;
    return {
      ok: false,
      loi: `Ngày chấm dứt hợp đồng không được nhỏ hơn ngày hôm nay (${homNayFormat}).`
    };
  }

  const lyDo = (data.ly_do_cham_dut || '').trim();
  if (!lyDo) return { ok: false, loi: 'Vui lòng nhập lý do chấm dứt hợp đồng.' };

  const nguoiThucHien = contextUser?.ho_ten || contextUser?.ten_dang_nhap || 'Admin';

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(`
      UPDATE hop_dong
      SET trang_thai = 'daChamDut',
          ngay_cham_dut = ?,
          ly_do_cham_dut = ?
      WHERE id = ?
    `, [ngayChamDut, lyDo, id]);

    // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Khi chấm dứt hợp đồng, chuyển nhân viên sang 'nghiViec' và cập nhật ngày nghỉ việc
    await conn.execute(`
      UPDATE nhan_vien
      SET trang_thai = 'nghiViec',
          ngay_nghi_viec = ?
      WHERE id = ?
    `, [ngayChamDut, hd.nhan_vien_id]);

    // Đồng thời khóa tài khoản đăng nhập của nhân viên đã nghỉ việc (nếu có)
    await conn.execute(`
      UPDATE tai_khoan
      SET trang_thai = 0
      WHERE nhan_vien_id = ?
    `, [hd.nhan_vien_id]);

    await conn.execute(`
      INSERT INTO lich_su_hop_dong (hop_dong_id, loai_thao_tac, noi_dung, nguoi_thuc_hien)
      VALUES (?, 'CHAM_DUT', ?, ?)
    `, [id, `Chấm dứt hợp đồng vào ngày ${ngayChamDut}. Lý do: ${lyDo} (Chuyển nhân viên sang trạng thái Nghỉ việc)`, nguoiThucHien]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  await ghiLog(contextUser, 'CHẤM DỨT HỢP ĐỒNG', 'Hợp đồng', `Chấm dứt hợp đồng ${hd.ma_hop_dong} của NV ${hd.ho_ten}, chuyển sang trạng thái nghỉ việc. Lý do: ${lyDo}`, id);

  return { ok: true };
}

/**
 * Lưu tệp hợp đồng đính kèm (chỉ hỗ trợ PDF/DOCX/PNG/JPG, tối đa 10MB)
 */
async function luuTepHopDong(tenTepGoc, bufferBase64) {
  try {
    const ext = path.extname(tenTepGoc).toLowerCase();
    const hopLeExt = ['.pdf', '.docx', '.doc', '.png', '.jpg', '.jpeg'];
    if (!hopLeExt.includes(ext)) {
      return { ok: false, loi: 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, Word, Ảnh JPG/PNG).' };
    }

    const buffer = Buffer.from(bufferBase64, 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      return { ok: false, loi: 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB).' };
    }

    const tenTepLuu = `contract_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
    const duongDanLuu = path.join(THU_MUC_HOP_DONG, tenTepLuu);
    fs.writeFileSync(duongDanLuu, buffer);

    return { ok: true, tenTep: tenTepLuu, duongDanTuongDoi: `uploads/contracts/${tenTepLuu}` };
  } catch (err) {
    return { ok: false, loi: 'Lỗi khi lưu tệp đính kèm: ' + err.message };
  }
}

/**
 * Đọc file hợp đồng để mở/tải về
 */
function layDuongDanTepHopDong(tenTep) {
  // Chặn directory traversal attack
  const safeName = path.basename(tenTep);
  const fullPath = path.join(THU_MUC_HOP_DONG, safeName);
  if (fs.existsSync(fullPath)) {
    return fullPath;
  }
  return null;
}

/**
 * Lấy danh sách nhân viên đang làm việc kèm thông tin hợp đồng hiện có
 * Dùng để hiển thị trong form tạo hợp đồng mới (đánh dấu ai đã có HĐ, hỗ trợ ràng buộc 1 NV 1 HĐ)
 */
async function layDanhSachNhanVienHopDong(contextUser) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  let sql = `
    SELECT nv.id, nv.ma_nhan_vien, nv.ho_ten, nv.luong_co_ban, nv.chuc_vu_id, nv.trang_thai as trang_thai_nv,
           pb.ten_phong_ban, pb.id as phong_ban_id, cv.ten_chuc_vu,
           hd.hop_dong_id, hd.ma_hop_dong, hd.so_hop_dong, hd.trang_thai_hop_dong
    FROM nhan_vien nv
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    LEFT JOIN (
      SELECT nhan_vien_id, id as hop_dong_id, ma_hop_dong, so_hop_dong, trang_thai as trang_thai_hop_dong
      FROM hop_dong
      WHERE trang_thai != 'daChamDut'
    ) hd ON hd.nhan_vien_id = nv.id
    WHERE 1=1
  `;
  const params = [];

  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sql += ` AND nv.phong_ban_id = ?`;
      params.push(me[0].phong_ban_id);
    }
  }

  sql += ` ORDER BY nv.ho_ten ASC`;
  const [rows] = await db.execute(sql, params);
  return rows.map(r => ({
    id: r.id,
    ma_nhan_vien: r.ma_nhan_vien,
    ho_ten: r.ho_ten,
    luong_co_ban: r.luong_co_ban,
    chuc_vu_id: r.chuc_vu_id,
    phong_ban_id: r.phong_ban_id,
    ten_phong_ban: r.ten_phong_ban,
    ten_chuc_vu: r.ten_chuc_vu,
    trang_thai_nv: r.trang_thai_nv,
    da_co_hop_dong: !!r.hop_dong_id,
    ma_hop_dong: r.ma_hop_dong,
    so_hop_dong: r.so_hop_dong,
    trang_thai_hop_dong: r.trang_thai_hop_dong
  }));
}

module.exports = {
  taoMaHopDong,
  tinhTrangThaiHopDong,
  layDanhSachHopDong,
  layChiTietHopDong,
  themHopDong,
  suaHopDong,
  giaHanHopDong,
  chamDutHopDong,
  luuTepHopDong,
  layDuongDanTepHopDong,
  layDanhSachNhanVienHopDong,
  dongBoTrangThaiHetHanHopDong,
  dongBoLuongHopDongVaNhanVien
};
