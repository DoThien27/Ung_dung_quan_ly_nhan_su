/**
 * Module quan ly nhân viên
 */

const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');

/**
 * Lay danh sach nhân viên (co filter)
 */
async function layDanhSachNhanVien(filter = {}, contextUser = null) {
  try {
    const { dongBoTrangThaiHetHanHopDong, dongBoLuongHopDongVaNhanVien } = require('./hopDong');
    await dongBoTrangThaiHetHanHopDong();
    await dongBoLuongHopDongVaNhanVien();
  } catch (e) {}

  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;
  let sql = `
    SELECT nv.*, pb.ten_phong_ban, cv.ten_chuc_vu, cv.luong_co_ban as luong_chuc_vu
    FROM nhan_vien nv
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE 1=1
  `;
  const params = [];

  if (filter.tuKhoa) {
    sql += ` AND (nv.ho_ten LIKE ? OR nv.ma_nhan_vien LIKE ? OR nv.email LIKE ? OR nv.so_dien_thoai LIKE ?)`;
    const kw = `%${filter.tuKhoa}%`;
    params.push(kw, kw, kw, kw);
  }
  if (filter.phongBanId) {
    sql += ` AND nv.phong_ban_id = ?`;
    params.push(filter.phongBanId);
  }
  if (filter.trangThai) {
    sql += ` AND nv.trang_thai = ?`;
    params.push(filter.trangThai);
  }
  if (filter.chucVuId) {
    sql += ` AND nv.chuc_vu_id = ?`;
    params.push(filter.chucVuId);
  }

  // Phan quyen du lieu
  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sql += ` AND nv.phong_ban_id = ?`;
      params.push(me[0].phong_ban_id);
    }
  } else if ((quyen === 'nhanvien' || quyen === 'thucTap') && myNvId) {
    sql += ` AND nv.id = ?`;
    params.push(myNvId);
  }
  sql += ` ORDER BY nv.ma_nhan_vien`;
  
  const [rows] = await db.execute(sql, params);

  // Bảo vệ thông tin nhạy cảm: Làm mờ CCCD và STK đối với Giám đốc (Read-only monitoring)
  if (quyen === 'giamdoc') {
    return rows.map(r => ({
      ...r,
      so_cccd: r.so_cccd && r.so_cccd.length >= 8 ? r.so_cccd.slice(0, 4) + '****' + r.so_cccd.slice(-3) : r.so_cccd,
      so_tai_khoan: r.so_tai_khoan && r.so_tai_khoan.length >= 6 ? '****' + r.so_tai_khoan.slice(-4) : r.so_tai_khoan
    }));
  }

  return rows;
}

/**
 * Lay chi tiet mot nhân viên theo ID (kèm kiểm tra quyền truy cập)
 */
async function layChiTietNhanVien(id, contextUser = null) {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT nv.*, pb.ten_phong_ban, pb.ma_phong_ban,
           cv.ten_chuc_vu, cv.ma_chuc_vu, cv.luong_co_ban as luong_chuc_vu
    FROM nhan_vien nv
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE nv.id = ?
  `, [id]);
  const nv = rows[0];
  if (!nv) return null;

  if (contextUser) {
    const quyen = contextUser.quyen || 'nhanvien';
    const myNvId = contextUser.nhan_vien_id;

    // Nhân viên chỉ được xem hồ sơ của chính mình
    if ((quyen === 'nhanvien' || quyen === 'thucTap') && parseInt(id) !== parseInt(myNvId)) {
      return null;
    }

    // Trưởng phòng chỉ được xem nhân viên thuộc phòng ban mình
    if (quyen === 'truongphong' && myNvId) {
      const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
      if (!me[0]?.phong_ban_id || nv.phong_ban_id !== me[0].phong_ban_id) {
        return null;
      }
    }

    // Giám đốc: Làm mờ thông tin nhạy cảm và ghi vết kiểm toán
    if (quyen === 'giamdoc') {
      await ghiLog(contextUser, 'XEM CHI TIẾT HỒ SƠ', 'Nhân viên', `Giám đốc xem hồ sơ chi tiết của NV: ${nv.ho_ten} (${nv.ma_nhan_vien})`, id);
      return {
        ...nv,
        so_cccd: nv.so_cccd && nv.so_cccd.length >= 8 ? nv.so_cccd.slice(0, 4) + '****' + nv.so_cccd.slice(-3) : nv.so_cccd,
        so_tai_khoan: nv.so_tai_khoan && nv.so_tai_khoan.length >= 6 ? '****' + nv.so_tai_khoan.slice(-4) : nv.so_tai_khoan
      };
    }
  }

  return nv;
}

/**
 * Tao ma nhân viên tu dong
 */
async function taoMaNhanVien(dbOrConn = null) {
  const executor = dbOrConn || layDB();
  // Lay tat ca ma nhân viên de tim so lon nhat (vi ma co the không theo thu tu ID nhat quan)
  const [rows] = await executor.execute(`SELECT ma_nhan_vien FROM nhan_vien`);
  if (rows.length === 0) return 'NV001';
  
  let maxSo = 0;
  rows.forEach(row => {
    const matched = row.ma_nhan_vien ? row.ma_nhan_vien.match(/\d+/) : null;
    if (matched) {
      const so = parseInt(matched[0], 10);
      if (so > maxSo) maxSo = so;
    }
  });
  
  return 'NV' + String(maxSo + 1).padStart(3, '0');
}

/**
 * Helper kiem tra rang buoc du lieu
 */
function validateNhanVien(data) {
  if (!data.ho_ten || !data.ho_ten.trim()) return 'Họ tên không được để trống';
  if (!data.phong_ban_id && !data.laGiamDoc) return 'Vui lòng chọn Phòng ban';
  if (!data.chuc_vu_id) return 'Vui lòng chọn Chức vụ';

  // SDT 10 so
  if (data.so_dien_thoai && !/^\d{10}$/.test(data.so_dien_thoai)) {
    return 'Số điện thoại phải bao gồm đúng 10 chữ số';
  }

  // Email hop le theo chuan RFC 5322 (don gian hoa)
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    return 'Email không đúng định dạng (ví dụ: ten@congty.com)';
  }

  // SĐT người thân nếu chỉ nhập số thì phải đúng 10 số
  if (data.nguoi_lien_he_khan_cap && data.nguoi_lien_he_khan_cap.trim()) {
    const rawThan = data.nguoi_lien_he_khan_cap.trim();
    if (/^\d+$/.test(rawThan) && !/^\d{10}$/.test(rawThan)) {
      return 'Số điện thoại người thân phải bao gồm đúng 10 chữ số';
    }
  }

  // Ràng buộc: SĐT người thân không được trùng với SĐT của chính nhân viên
  if (data.so_dien_thoai && data.nguoi_lien_he_khan_cap) {
    const sdtNV = data.so_dien_thoai.replace(/\D/g, '');
    const matchThan = data.nguoi_lien_he_khan_cap.match(/\d{9,11}/);
    const sdtThan = matchThan ? matchThan[0].replace(/\D/g, '') : data.nguoi_lien_he_khan_cap.replace(/\D/g, '');
    if (sdtNV && sdtThan && sdtNV === sdtThan) {
      return 'Số điện thoại người thân không được trùng với số điện thoại của nhân viên';
    }
  }

  // Ràng buộc: Lương cơ bản không được để giá trị âm
  if (data.luong_co_ban !== undefined && data.luong_co_ban !== null && data.luong_co_ban !== '') {
    const lcb = parseFloat(data.luong_co_ban);
    if (isNaN(lcb) || lcb < 0) {
      return 'Lương cơ bản không được để giá trị âm';
    }
  }

  return null;
}

/**
 * Kiem tra trung lap CCCD, SDT, email, so tai khoan, nguoi lien he khan cap
 * @param {object} db - db instance
 * @param {object} data - du lieu can kiem tra
 * @param {number|null} excludeId - ID nhân viên cần loại trừ (khi sửa)
 * @returns {string|null} - thông báo lỗi hoặc null nếu hợp lệ
 */
async function kiemTraTrungLap(db, data, excludeId = null) {
  const exclude = excludeId ? ' AND id != ?' : '';
  const excludeParams = excludeId ? [excludeId] : [];

  if (data.so_cccd && data.so_cccd.trim()) {
    const [rows] = await db.execute(
      `SELECT id FROM nhan_vien WHERE so_cccd = ?${exclude}`,
      [data.so_cccd.trim(), ...excludeParams]
    );
    if (rows.length > 0) return 'Số CCCD này đã được đăng ký cho nhân viên khác';
  }

  if (data.so_dien_thoai && data.so_dien_thoai.trim()) {
    const sdt = data.so_dien_thoai.trim();
    const [rows] = await db.execute(
      `SELECT id FROM nhan_vien WHERE so_dien_thoai = ?${exclude}`,
      [sdt, ...excludeParams]
    );
    if (rows.length > 0) return 'Số điện thoại này đã được đăng ký cho nhân viên khác';

    // Ràng buộc chéo: SĐT nhân viên không được trùng với SĐT người thân của nhân viên khác
    const [rowsThan] = await db.execute(
      `SELECT id FROM nhan_vien WHERE (nguoi_lien_he_khan_cap = ? OR nguoi_lien_he_khan_cap LIKE ?)${exclude}`,
      [sdt, `%${sdt}%`, ...excludeParams]
    );
    if (rowsThan.length > 0) {
      return 'Số điện thoại này đã được đăng ký làm liên hệ người thân của nhân viên khác';
    }
  }

  if (data.email && data.email.trim()) {
    const [rows] = await db.execute(
      `SELECT id FROM nhan_vien WHERE email = ?${exclude}`,
      [data.email.trim().toLowerCase(), ...excludeParams]
    );
    if (rows.length > 0) return 'Email này đã được đăng ký cho nhân viên khác';
  }

  if (data.so_tai_khoan && data.so_tai_khoan.trim()) {
    const [rows] = await db.execute(
      `SELECT id FROM nhan_vien WHERE so_tai_khoan = ?${exclude}`,
      [data.so_tai_khoan.trim(), ...excludeParams]
    );
    if (rows.length > 0) return 'Số tài khoản ngân hàng này đã được đăng ký cho nhân viên khác';
  }

  if (data.nguoi_lien_he_khan_cap && data.nguoi_lien_he_khan_cap.trim()) {
    const rawThan = data.nguoi_lien_he_khan_cap.trim();
    const matchThan = rawThan.match(/\d{9,11}/);
    const sdtThan = matchThan ? matchThan[0] : rawThan;

    // 1. Ràng buộc không trùng SĐT người thân giữa các nhân viên
    const [rowsThan] = await db.execute(
      `SELECT id FROM nhan_vien WHERE (nguoi_lien_he_khan_cap = ? OR nguoi_lien_he_khan_cap LIKE ?)${exclude}`,
      [rawThan, `%${sdtThan}%`, ...excludeParams]
    );
    if (rowsThan.length > 0) {
      return 'Số điện thoại người thân này đã được đăng ký cho nhân viên khác';
    }

    // 2. Ràng buộc chéo: SĐT người thân không được trùng với SĐT chính của bất kỳ nhân viên nào
    const [rowsSdt] = await db.execute(
      `SELECT id FROM nhan_vien WHERE so_dien_thoai = ?${exclude}`,
      [sdtThan, ...excludeParams]
    );
    if (rowsSdt.length > 0) {
      return 'Số điện thoại người thân không được trùng với số điện thoại của nhân viên trong hệ thống';
    }
  }

  return null;
}

/**
 * Them nhân viên moi
 */
async function themNhanVien(data, context) {
  try {
    // Guard: Chi admin va truongphong moi duoc them nhan vien
    const quyen = context?.quyen;
    if (!quyen || !['admin', 'truongphong'].includes(quyen)) {
      return { ok: false, loi: 'Bạn không có quyền thêm nhân viên mới.' };
    }
    const db = layDB();

    // Ràng buộc nghiêm ngặt cho Trưởng phòng
    if (quyen === 'truongphong') {
      const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [context.nhan_vien_id]);
      if (!me[0]?.phong_ban_id) {
        return { ok: false, loi: 'Không xác định được phòng ban của Trưởng phòng.' };
      }
      data.phong_ban_id = me[0].phong_ban_id; // Khóa cứng vào phòng ban của trưởng phòng
      if (data.chuc_vu_id) {
        const [cv] = await db.execute('SELECT cap_bac FROM chuc_vu WHERE id = ?', [data.chuc_vu_id]);
        if (cv[0]?.cap_bac === 'quanly') {
          return { ok: false, loi: 'Trưởng phòng không được phép bổ nhiệm chức vụ ngạch quản lý.' };
        }
      }
    }

    if (data.chuc_vu_id) {
      const [cvRow] = await db.execute('SELECT ten_chuc_vu, cap_bac FROM chuc_vu WHERE id = ?', [data.chuc_vu_id]);
      if (cvRow[0] && (cvRow[0].ten_chuc_vu === 'Giám đốc' || cvRow[0].cap_bac === 'giamDoc')) {
        data.laGiamDoc = true;
      }
    }

    const loi = validateNhanVien(data);
    if (loi) return { ok: false, loi };

    // Kiem tra trung lap
    const loiTrung = await kiemTraTrungLap(db, data, null);
    if (loiTrung) return { ok: false, loi: loiTrung };

    const maNV = data.ma_nhan_vien || await taoMaNhanVien();
    const [result] = await db.execute(`
      INSERT INTO nhan_vien
      (ma_nhan_vien, ho_ten, ngay_sinh, gioi_tinh, so_dien_thoai, email,
       dia_chi, phong_ban_id, chuc_vu_id, ngay_vao_lam, trang_thai,
       loai_hop_dong, so_tai_khoan, ngan_hang, nguoi_lien_he_khan_cap, luong_co_ban, so_cccd)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      maNV, data.ho_ten.trim(), data.ngay_sinh || null, data.gioi_tinh || 'Nam',
      data.so_dien_thoai || null, data.email || null, data.dia_chi || null,
      data.phong_ban_id || null, data.chuc_vu_id || null,
      data.ngay_vao_lam || null, data.trang_thai || 'dangLam',
      data.loai_hop_dong || null, data.so_tai_khoan || null, data.ngan_hang || null, data.nguoi_lien_he_khan_cap || null,
      parseFloat(data.luong_co_ban) || 0, data.so_cccd || null
    ]);

    const nhanVienId = result.insertId;

    // Tự động khởi tạo Hợp đồng lao động với mã hợp đồng tự sinh nếu chưa có
    let maHDMoi = null;
    let hopDongIdMoi = null;
    if (data.tao_hop_dong !== false) {
      try {
        const { taoMaHopDong } = require('./hopDong');
        maHDMoi = data.ma_hop_dong ? String(data.ma_hop_dong).trim() : await taoMaHopDong();

        let soHD = data.so_hop_dong ? String(data.so_hop_dong).trim() : maHDMoi;

        // Kiểm tra tránh trùng lặp số hợp đồng
        const [trungSo] = await db.execute('SELECT id FROM hop_dong WHERE so_hop_dong = ?', [soHD]);
        if (trungSo.length > 0) {
          const maMoiKhac = await taoMaHopDong();
          soHD = maMoiKhac;
          maHDMoi = maMoiKhac;
        }

        const mapLoaiHD = {
          'Chính thức': 'xacDinhThoiHan',
          'xacDinhThoiHan': 'xacDinhThoiHan',
          'Không thời hạn': 'khongXacDinhThoiHan',
          'khongXacDinhThoiHan': 'khongXacDinhThoiHan',
          'Thử việc': 'thuViec',
          'thuViec': 'thuViec',
          'Thực tập': 'thucTap',
          'thucTap': 'thucTap',
          'Thời vụ': 'thoiVu',
          'thoiVu': 'thoiVu'
        };
        const loaiHD = mapLoaiHD[data.loai_hop_dong] || 'xacDinhThoiHan';

        const ngayHL = data.ngay_hieu_luc || data.ngay_vao_lam || new Date().toISOString().split('T')[0];
        let ngayHH = data.ngay_het_han || null;
        if (!ngayHH && loaiHD !== 'khongXacDinhThoiHan') {
          const dHL = new Date(ngayHL);
          if (loaiHD === 'thuViec') {
            dHL.setMonth(dHL.getMonth() + 2);
            ngayHH = dHL.toISOString().split('T')[0];
          } else if (loaiHD === 'thucTap') {
            dHL.setMonth(dHL.getMonth() + 3);
            ngayHH = dHL.toISOString().split('T')[0];
          } else {
            dHL.setFullYear(dHL.getFullYear() + 1);
            ngayHH = dHL.toISOString().split('T')[0];
          }
        }

        const chucVuId = data.chuc_vu_id || null;
        let chucDanh = null;
        if (chucVuId) {
          const [cvRow] = await db.execute('SELECT ten_chuc_vu FROM chuc_vu WHERE id = ?', [chucVuId]);
          chucDanh = cvRow[0]?.ten_chuc_vu || null;
        }

        const luongThoaThuan = parseFloat(data.luong_co_ban) || 0;

        const [hdRes] = await db.execute(`
          INSERT INTO hop_dong (
            ma_hop_dong, so_hop_dong, nhan_vien_id, loai_hop_dong, ngay_ky,
            ngay_hieu_luc, ngay_het_han, chuc_vu_id, chuc_danh, luong_thoa_thuan,
            trang_thai, ghi_chu
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dangHieuLuc', ?)
        `, [
          maHDMoi, soHD, nhanVienId, loaiHD, ngayHL,
          ngayHL, ngayHH, chucVuId, chucDanh, luongThoaThuan,
          'Tự động khởi tạo hợp đồng khi tiếp nhận nhân sự'
        ]);

        hopDongIdMoi = hdRes.insertId;

        await db.execute(`
          INSERT INTO lich_su_hop_dong (hop_dong_id, loai_thao_tac, ngay_hieu_luc_moi, ngay_het_han_moi, luong_moi, noi_dung, nguoi_thuc_hien)
          VALUES (?, 'TAO_MOI', ?, ?, ?, 'Tự động khởi tạo hợp đồng lao động theo hồ sơ nhân sự mới', ?)
        `, [hopDongIdMoi, ngayHL, ngayHH, luongThoaThuan, context?.ten_dang_nhap || 'Hệ thống']);
      } catch (errHD) {
        console.error('[Module:NhanVien] Loi tu dong tao hop dong:', errHD.message);
      }
    }

    await ghiLog(context, 'Thêm nhân viên', 'Nhân viên', `Thêm nhân viên mới: ${data.ho_ten} (${maNV})${maHDMoi ? ` kèm HĐ (${maHDMoi})` : ''}`, nhanVienId);

    return { ok: true, id: nhanVienId, maNV, maHD: maHDMoi, hopDongId: hopDongIdMoi };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return { ok: false, loi: 'Mã nhân viên đã tồn tại' };
    return { ok: false, loi: err.message };
  }
}

/**
 * Sua thong tin nhân viên
 */
async function suaNhanVien(id, data, context) {
  try {
    // Guard: Chi admin va truongphong moi duoc sua thong tin nhan vien
    const quyen = context?.quyen;
    if (!quyen || !['admin', 'truongphong'].includes(quyen)) {
      return { ok: false, loi: 'Bạn không có quyền chỉnh sửa thông tin nhân viên.' };
    }
    const db = layDB();

    const [target] = await db.execute('SELECT phong_ban_id, luong_co_ban, trang_thai, ho_ten, ma_nhan_vien FROM nhan_vien WHERE id = ?', [id]);
    if (!target[0]) {
      return { ok: false, loi: 'Nhân viên không tồn tại trong hệ thống.' };
    }

    // Ràng buộc nghiêm ngặt cho Trưởng phòng
    if (quyen === 'truongphong') {
      const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [context.nhan_vien_id]);
      const myPbId = me[0]?.phong_ban_id;
      if (!target[0] || target[0].phong_ban_id !== myPbId) {
        return { ok: false, loi: 'Trưởng phòng chỉ được chỉnh sửa thông tin nhân viên thuộc phòng ban mình phụ trách.' };
      }
      // Khóa cứng không cho đổi phòng ban và không cho tự ý sửa mức lương cơ bản (chỉ Admin mới có quyền)
      data.phong_ban_id = target[0].phong_ban_id;
      data.luong_co_ban = target[0].luong_co_ban;

      if (data.chuc_vu_id) {
        const [cv] = await db.execute('SELECT cap_bac FROM chuc_vu WHERE id = ?', [data.chuc_vu_id]);
        if (cv[0]?.cap_bac === 'quanly') {
          return { ok: false, loi: 'Trưởng phòng không được phép bổ nhiệm chức vụ ngạch quản lý.' };
        }
      }
    }

    if (data.chuc_vu_id) {
      const [cvRow] = await db.execute('SELECT ten_chuc_vu, cap_bac FROM chuc_vu WHERE id = ?', [data.chuc_vu_id]);
      if (cvRow[0] && (cvRow[0].ten_chuc_vu === 'Giám đốc' || cvRow[0].cap_bac === 'giamDoc')) {
        data.laGiamDoc = true;
      }
    }

    const loi = validateNhanVien(data);
    if (loi) return { ok: false, loi };

    // Kiem tra trung lap (loại trừ chính nhân viên đang sửa)
    const loiTrung = await kiemTraTrungLap(db, data, id);
    if (loiTrung) return { ok: false, loi: loiTrung };

    // Tự động ghi/xóa ngày nghỉ việc dựa theo trạng thái
    let ngayNghiViec = data.ngay_nghi_viec || null;
    const trangThai = data.trang_thai || 'dangLam';
    if (trangThai === 'nghiViec' && !ngayNghiViec) {
      // Chuyển sang nghỉ việc → ghi ngày hôm nay nếu chưa có
      ngayNghiViec = new Date().toISOString().split('T')[0];
    } else if (trangThai === 'dangLam' || trangThai === 'tamNghi') {
      // Quay lại đang làm hoặc tạm nghỉ → xóa ngày nghỉ
      ngayNghiViec = null;
    }

    const luongCoBanMoi = Math.max(0, parseFloat(data.luong_co_ban) || 0);

    await db.execute(`
      UPDATE nhan_vien SET
        ho_ten = ?, ngay_sinh = ?, gioi_tinh = ?, so_dien_thoai = ?,
        email = ?, dia_chi = ?, phong_ban_id = ?, chuc_vu_id = ?,
        ngay_vao_lam = ?, trang_thai = ?, ngay_nghi_viec = ?,
        loai_hop_dong = ?, so_tai_khoan = ?, ngan_hang = ?, nguoi_lien_he_khan_cap = ?, luong_co_ban = ?, so_cccd = ?
      WHERE id = ?
    `, [
      data.ho_ten.trim(), data.ngay_sinh || null, data.gioi_tinh || 'Nam',
      data.so_dien_thoai || null, data.email || null, data.dia_chi || null,
      data.phong_ban_id || null, data.chuc_vu_id || null,
      data.ngay_vao_lam || null, trangThai, ngayNghiViec,
      data.loai_hop_dong || null, data.so_tai_khoan || null, data.ngan_hang || null, data.nguoi_lien_he_khan_cap || null,
      luongCoBanMoi, data.so_cccd || null,
      id
    ]);

    // RÀNG BUỘC ĐỒNG BỘ: Tự động cập nhật mức lương thỏa thuận trong hợp đồng lao động theo lương mới của nhân sự
    if (data.luong_co_ban !== undefined && data.luong_co_ban !== null && data.luong_co_ban !== '') {
      const [hdRows] = await db.execute(
        `SELECT id, luong_thoa_thuan FROM hop_dong WHERE nhan_vien_id = ? AND trang_thai != 'daChamDut'`,
        [id]
      );
      if (hdRows.length > 0) {
        const hd = hdRows[0];
        if (parseFloat(hd.luong_thoa_thuan) !== luongCoBanMoi) {
          await db.execute(`UPDATE hop_dong SET luong_thoa_thuan = ? WHERE id = ?`, [luongCoBanMoi, hd.id]);
          // Ghi lịch sử biến động hợp đồng
          await db.execute(`
            INSERT INTO lich_su_hop_dong (hop_dong_id, loai_thao_tac, luong_moi, noi_dung, nguoi_thuc_hien)
            VALUES (?, 'DIEU_CHINH_LUONG', ?, ?, ?)
          `, [
            hd.id,
            luongCoBanMoi,
            `Đồng bộ điều chỉnh lương từ hồ sơ nhân sự (${parseFloat(hd.luong_thoa_thuan || 0).toLocaleString('vi-VN')} -> ${luongCoBanMoi.toLocaleString('vi-VN')} đ)`,
            context?.ho_ten || context?.ten_dang_nhap || 'Admin'
          ]);
        }
      }
    }

    await ghiLog(context, 'Sửa nhân viên', 'Nhân viên', `Cập nhật thông tin nhân viên ID: ${id} (${data.ho_ten})`, id);

    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Xoa nhân viên (chỉ cho phép nếu đã nghỉ việc)
 * - Nhân viên dangLam / tamNghi: từ chối, trả về lỗi
 * - Nhân viên nghiViec: xóa vĩnh viễn khỏi DB
 */
async function xoaNhanVien(id, context) {
  try {
    // Guard: Chi admin moi duoc xoa nhan vien
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền xóa hồ sơ nhân viên. Chỉ Quản trị viên mới được thực hiện thao tác này.' };
    }
    const db = layDB();

    // Kiểm tra trạng thái hiện tại
    const [rows] = await db.execute(
      'SELECT ho_ten, ma_nhan_vien, trang_thai FROM nhan_vien WHERE id = ?',
      [id]
    );
    if (rows.length === 0) return { ok: false, loi: 'Không tìm thấy nhân viên' };

    const nv = rows[0];

    // Chặn nếu đang làm việc hoặc tạm nghỉ
    if (nv.trang_thai === 'dangLam' || nv.trang_thai === 'tamNghi') {
      return {
        ok: false,
        loi: `Không thể xóa nhân viên đang làm việc. Vui lòng chuyển trạng thái sang "Nghỉ việc" trước.`
      };
    }

    // Chỉ xóa khi đã nghỉ việc
    const tenHienThi = `${nv.ho_ten} (${nv.ma_nhan_vien})`;

    // Khóa tài khoản liên kết trước khi xóa
    await db.execute(`UPDATE tai_khoan SET trang_thai = 0 WHERE nhan_vien_id = ?`, [id]);

    // Xóa vĩnh viễn
    await db.execute('DELETE FROM nhan_vien WHERE id = ?', [id]);

    await ghiLog(context, 'Xóa nhân viên', 'Nhân viên', `Đã xóa vĩnh viễn nhân viên ${tenHienThi} (đã nghỉ việc)`, id);

    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}



/**
 * Lay thong ke nhân viên theo phòng ban
 */
async function thongKeNhanVienTheoPhongBan(contextUser = null) {
  const db = layDB();
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  let sql = `
    SELECT pb.ten_phong_ban, COUNT(nv.id) as so_luong
    FROM phong_ban pb
    LEFT JOIN nhan_vien nv ON pb.id = nv.phong_ban_id AND nv.trang_thai = 'dangLam'
    WHERE 1=1
  `;
  const params = [];

  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sql += ` AND pb.id = ?`;
      params.push(me[0].phong_ban_id);
    }
  } else if (quyen === 'nhanvien' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
       sql += ` AND pb.id = ?`;
       params.push(me[0].phong_ban_id);
    }
  }

  sql += ` GROUP BY pb.id ORDER BY so_luong DESC`;
  const [rows] = await db.execute(sql, params);
  return rows;
}

module.exports = {
  layDanhSachNhanVien, layChiTietNhanVien, taoMaNhanVien,
  themNhanVien, suaNhanVien, xoaNhanVien,
  thongKeNhanVienTheoPhongBan, kiemTraTrungLap
};
