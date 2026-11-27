/**
 * Module quan ly chức vụ
 */

const { layDB } = require('../database/db');

async function layDanhSachChucVu(filter = {}) {
  const db = layDB();
  let sql = `
    SELECT cv.*, COUNT(nv.id) as so_nhan_vien
    FROM chuc_vu cv
    LEFT JOIN nhan_vien nv ON cv.id = nv.chuc_vu_id AND nv.trang_thai = 'dangLam'
    WHERE 1=1
  `;
  const params = [];
  // Trưởng phòng chỉ được thêm chức vụ nhân viên / thực tập (không có quản lý)
  if (filter.chiBaoGomNhanVien) {
    sql += ` AND (cv.cap_bac IS NULL OR cv.cap_bac IN ('nhanvien','thucTap'))`;
  }
  sql += ` GROUP BY cv.id ORDER BY cv.luong_co_ban DESC`;
  const [rows] = await db.execute(sql, params);
  return rows;
}

async function layChiTietChucVu(id) {
  const db = layDB();
  const [rows] = await db.execute('SELECT * FROM chuc_vu WHERE id = ?', [id]);
  return rows[0];
}

async function themChucVu(data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền thêm chức vụ.' };
    }
    const db = layDB();
    if (!data.ten_chuc_vu || !data.ten_chuc_vu.trim()) return { ok: false, loi: 'Tên chức vụ không được để trống' };
    if (!data.ma_chuc_vu || !data.ma_chuc_vu.trim()) return { ok: false, loi: 'Mã chức vụ không được để trống' };

    if (data.luong_co_ban !== undefined && data.luong_co_ban !== null && data.luong_co_ban !== '') {
      const lcb = parseFloat(data.luong_co_ban);
      if (isNaN(lcb) || lcb < 0) {
        return { ok: false, loi: 'Lương cơ bản của chức vụ không được để giá trị âm.' };
      }
    }

    const luongCB = Math.max(0, parseFloat(data.luong_co_ban) || 0);

    const [result] = await db.execute(`
      INSERT INTO chuc_vu (ma_chuc_vu, ten_chuc_vu, luong_co_ban, mo_ta)
      VALUES (?, ?, ?, ?)
    `, [
      data.ma_chuc_vu.trim().toUpperCase(),
      data.ten_chuc_vu.trim(),
      luongCB,
      data.mo_ta || null
    ]);
    return { ok: true, id: result.insertId };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return { ok: false, loi: 'Mã chức vụ đã tồn tại' };
    return { ok: false, loi: err.message };
  }
}

async function suaChucVu(id, data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền chỉnh sửa chức vụ.' };
    }
    const db = layDB();
    if (!data.ten_chuc_vu || !data.ten_chuc_vu.trim()) return { ok: false, loi: 'Tên chức vụ không được để trống' };

    if (data.luong_co_ban !== undefined && data.luong_co_ban !== null && data.luong_co_ban !== '') {
      const lcb = parseFloat(data.luong_co_ban);
      if (isNaN(lcb) || lcb < 0) {
        return { ok: false, loi: 'Lương cơ bản của chức vụ không được để giá trị âm.' };
      }
    }

    const luongCB = Math.max(0, parseFloat(data.luong_co_ban) || 0);

    await db.execute(`
      UPDATE chuc_vu SET ten_chuc_vu = ?, luong_co_ban = ?, mo_ta = ? WHERE id = ?
    `, [data.ten_chuc_vu.trim(), luongCB, data.mo_ta || null, id]);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

async function xoaChucVu(id, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền xóa chức vụ.' };
    }
    const db = layDB();
    const [rows] = await db.execute(`SELECT COUNT(*) as cnt FROM nhan_vien WHERE chuc_vu_id = ? AND trang_thai != 'nghiViec'`, [id]);
    const soNV = rows[0];
    if (soNV.cnt > 0) return { ok: false, loi: `Chức danh này còn ${soNV.cnt} nhân viên (đang làm hoặc tạm nghỉ), không thể xóa.` };

    await db.execute('DELETE FROM chuc_vu WHERE id = ?', [id]);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

module.exports = { layDanhSachChucVu, layChiTietChucVu, themChucVu, suaChucVu, xoaChucVu };
