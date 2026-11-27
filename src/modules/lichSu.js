/**
 * Module quan ly lịch sử he thong (Audit Log)
 */
const { layDB } = require('../database/db');

/**
 * Ghi mot dong nhat ky moi
 */
async function ghiLog(contextUser, hanh_dong, doi_tuong, noi_dung, doi_tuong_id = null) {
  try {
    const db = layDB();
    const tai_khoan_id = contextUser?.id || null;
    const ten_dang_nhap = contextUser?.ten_dang_nhap 
      ? (contextUser.quyen ? `[${contextUser.quyen}] ${contextUser.ten_dang_nhap}`.slice(0, 50) : contextUser.ten_dang_nhap.slice(0, 50))
      : 'System';

    try {
      await db.execute(`
        INSERT INTO lich_su_he_thong (tai_khoan_id, ten_dang_nhap, hanh_dong, doi_tuong, doi_tuong_id, noi_dung)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [tai_khoan_id, ten_dang_nhap, hanh_dong, doi_tuong, doi_tuong_id, noi_dung]);
    } catch (fkErr) {
      if (fkErr.code === 'ER_NO_REFERENCED_ROW_2' || fkErr.code === 'ER_NO_REFERENCED_ROW') {
        await db.execute(`
          INSERT INTO lich_su_he_thong (tai_khoan_id, ten_dang_nhap, hanh_dong, doi_tuong, doi_tuong_id, noi_dung)
          VALUES (NULL, ?, ?, ?, ?, ?)
        `, [ten_dang_nhap, hanh_dong, doi_tuong, doi_tuong_id, noi_dung]);
      } else {
        throw fkErr;
      }
    }
    
    return { ok: true };
  } catch (err) {
    console.error('[Log Error]:', err.message);
    return { ok: false, loi: err.message };
  }
}

/**
 * Lay danh sach lịch sử (Admin only)
 */
async function layDanhSachLichSu(filter = {}, contextUser = null) {
  try {
    // Guard: Chi admin moi duoc xem nhat ky he thong
    if (!contextUser || contextUser.quyen !== 'admin') {
      return { rows: [], total: 0, page: 1, pageSize: 50, totalPages: 0, loi: 'Chỉ Quản trị viên mới có quyền xem Nhật ký hệ thống.' };
    }
    const db = layDB();
    const page = parseInt(filter.page) || 1;
    const pageSize = parseInt(filter.pageSize) || 50;
    const offset = (page - 1) * pageSize;

    let sqlWhere = ' FROM lich_su_he_thong WHERE 1=1';
    const params = [];

    if (filter.tuKhoa) {
      sqlWhere += ` AND (ten_dang_nhap LIKE ? OR hanh_dong LIKE ? OR doi_tuong LIKE ? OR noi_dung LIKE ?)`;
      const kw = `%${filter.tuKhoa}%`;
      params.push(kw, kw, kw, kw);
    }

    if (filter.tacNhan) {
      sqlWhere += ` AND ten_dang_nhap LIKE ?`;
      params.push(`%${filter.tacNhan}%`);
    }

    if (filter.ngay) {
      sqlWhere += ` AND DATE(ngay_tao) = ?`;
      params.push(filter.ngay);
    }

    if (filter.doiTuong) {
      sqlWhere += ` AND doi_tuong = ?`;
      params.push(filter.doiTuong);
    }

    // 1. Tinh tong so ban ghi thoa man dieu kien
    const [countRows] = await db.execute(`SELECT COUNT(*) as total ${sqlWhere}`, params);
    const total = countRows[0].total;

    // 2. Lay du lieu phan trang
    let sqlData = `SELECT * ${sqlWhere} ORDER BY ngay_tao DESC LIMIT ? OFFSET ?`;
    const [rows] = await db.execute(sqlData, [...params, pageSize, offset]);

    return {
      rows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

module.exports = {
  ghiLog,
  layDanhSachLichSu
};
