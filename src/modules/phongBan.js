/**
 * Module quan ly phòng ban
 */

const { layDB } = require('../database/db');

async function layDanhSachPhongBan() {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT pb.*, COUNT(nv.id) as so_nhan_vien
    FROM phong_ban pb
    LEFT JOIN nhan_vien nv ON pb.id = nv.phong_ban_id AND nv.trang_thai = 'dangLam'
    GROUP BY pb.id
    ORDER BY pb.ma_phong_ban
  `);
  return rows;
}

async function layChiTietPhongBan(id) {
  const db = layDB();
  const [rows] = await db.execute('SELECT * FROM phong_ban WHERE id = ?', [id]);
  return rows[0];
}

async function themPhongBan(data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền thêm phòng ban.' };
    }
    const db = layDB();
    if (!data.ten_phong_ban || !data.ten_phong_ban.trim()) return { ok: false, loi: 'Tên phòng ban không được để trống' };
    if (!data.ma_phong_ban || !data.ma_phong_ban.trim()) return { ok: false, loi: 'Mã phòng ban không được để trống' };

    const maPB = data.ma_phong_ban.trim().toUpperCase();
    const tenPB = data.ten_phong_ban.trim();

    // Kiểm tra trùng mã phòng ban
    const [trungMa] = await db.execute('SELECT id FROM phong_ban WHERE UPPER(TRIM(ma_phong_ban)) = ?', [maPB]);
    if (trungMa.length > 0) {
      return { ok: false, loi: `Mã phòng ban "${maPB}" đã tồn tại trên hệ thống.` };
    }

    // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Không thể tạo 2 phòng ban cùng tên
    const [trungTen] = await db.execute(
      'SELECT id, ma_phong_ban FROM phong_ban WHERE LOWER(TRIM(ten_phong_ban)) = LOWER(?)',
      [tenPB]
    );
    if (trungTen.length > 0) {
      return {
        ok: false,
        loi: `Tên phòng ban "${tenPB}" đã tồn tại trên hệ thống (Mã đơn vị: ${trungTen[0].ma_phong_ban}). Không thể tạo 2 phòng ban cùng tên.`
      };
    }

    const [result] = await db.execute(`
      INSERT INTO phong_ban (ma_phong_ban, ten_phong_ban, mo_ta)
      VALUES (?, ?, ?)
    `, [maPB, tenPB, data.mo_ta || null]);
    
    return { ok: true, id: result.insertId };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return { ok: false, loi: 'Mã phòng ban hoặc tên phòng ban đã tồn tại trên hệ thống.' };
    return { ok: false, loi: err.message };
  }
}

async function suaPhongBan(id, data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền chỉnh sửa phòng ban.' };
    }
    const db = layDB();
    if (!data.ten_phong_ban || !data.ten_phong_ban.trim()) return { ok: false, loi: 'Tên phòng ban không được để trống' };

    const tenPB = data.ten_phong_ban.trim();

    // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Không thể sửa thành tên phòng ban đã tồn tại (chặn 2 phòng ban cùng tên)
    const [trungTen] = await db.execute(
      'SELECT id, ma_phong_ban, ten_phong_ban FROM phong_ban WHERE LOWER(TRIM(ten_phong_ban)) = LOWER(?) AND id != ?',
      [tenPB, id]
    );
    if (trungTen.length > 0) {
      return {
        ok: false,
        loi: `Tên phòng ban "${tenPB}" đã tồn tại trên hệ thống (Mã đơn vị: ${trungTen[0].ma_phong_ban}). Không thể đặt 2 phòng ban cùng tên.`
      };
    }

    await db.execute(`
      UPDATE phong_ban SET ten_phong_ban = ?, mo_ta = ? WHERE id = ?
    `, [tenPB, data.mo_ta || null, id]);
    
    return { ok: true };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return { ok: false, loi: 'Tên phòng ban này đã được sử dụng cho phòng ban khác.' };
    return { ok: false, loi: err.message };
  }
}

async function xoaPhongBan(id, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền xóa phòng ban.' };
    }
    const db = layDB();
    // Kiểm tra còn nhân viên không (đang làm hoặc tạm nghỉ)
    const [rows] = await db.execute(`SELECT COUNT(*) as cnt FROM nhan_vien WHERE phong_ban_id = ? AND trang_thai != 'nghiViec'`, [id]);
    const soNV = rows[0];
    if (soNV.cnt > 0) return { ok: false, loi: `Phòng ban còn ${soNV.cnt} nhân viên (đang làm hoặc tạm nghỉ), không thể xóa.` };

    await db.execute('DELETE FROM phong_ban WHERE id = ?', [id]);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

module.exports = { layDanhSachPhongBan, layChiTietPhongBan, themPhongBan, suaPhongBan, xoaPhongBan };
