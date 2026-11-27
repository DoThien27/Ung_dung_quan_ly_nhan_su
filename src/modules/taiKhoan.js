/**
 * Module quan ly tài khoản va xac thuc
 */

const bcrypt = require('bcryptjs');
const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');

/**
 * Dang nhap: kiem tra ten dang nhap va mat khau
 */
async function dangNhap(tenDangNhap, matKhau) {
  try {
    const db = layDB();
    const [rows] = await db.execute(`
      SELECT tk.*, nv.ho_ten, nv.ma_nhan_vien, nv.anh_dai_dien, nv.phong_ban_id, pb.ten_phong_ban, pb.ma_phong_ban
      FROM tai_khoan tk
      LEFT JOIN nhan_vien nv ON tk.nhan_vien_id = nv.id
      LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
      WHERE tk.ten_dang_nhap = ?
    `, [tenDangNhap]);

    const tk = rows[0];
    if (!tk) {
      return { ok: false, loi: 'Tên đăng nhập không tồn tại' };
    }

    if (tk.trang_thai === 0) {
      return { ok: false, loi: 'Tài khoản của bạn đã bị khóa' };
    }

    const hopLe = bcrypt.compareSync(matKhau, tk.mat_khau);
    if (!hopLe) {
      return { ok: false, loi: 'Mật khẩu không chính xác' };
    }

    // Cap nhat lan dang nhap cuoi
    await db.execute(`UPDATE tai_khoan SET lan_dang_nhap_cuoi = CURRENT_TIMESTAMP WHERE id = ?`, [tk.id]);

    // Ghi log dang nhap
    await ghiLog(tk, 'Đăng nhập', 'Tài khoản', 'Đăng nhập vào hệ thống thành công');

    // Tra ve thong tin không có mat khau
    const { mat_khau, ...thongTin } = tk;
    return { ok: true, data: thongTin };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Lay danh sach tat ca tài khoản
 */
async function layDanhSachTaiKhoan(currentUser = null) {
  const db = layDB();
  const quyen = currentUser?.quyen;
  if (!quyen || !['admin', 'giamdoc', 'truongphong'].includes(quyen)) {
    return [];
  }
  const myNvId = currentUser?.nhan_vien_id;

  let sql = `
    SELECT tk.id, tk.ten_dang_nhap, tk.quyen, tk.trang_thai,
           tk.nhan_vien_id, tk.lan_dang_nhap_cuoi, tk.ngay_tao,
           nv.ho_ten, nv.ma_nhan_vien
    FROM tai_khoan tk
    LEFT JOIN nhan_vien nv ON tk.nhan_vien_id = nv.id
    WHERE 1=1
  `;
  const params = [];

  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sql += ` AND (nv.phong_ban_id = ? OR tk.nhan_vien_id = ?)`;
      params.push(me[0].phong_ban_id, myNvId);
    }
  }

  sql += ` ORDER BY tk.id`;
  const [rows] = await db.execute(sql, params);
  return rows;
}

/**
 * Doi mat khau
 */
async function doiMatKhau(id, matKhauCu, matKhauMoi) {
  try {
    const db = layDB();
    const [rows] = await db.execute('SELECT mat_khau FROM tai_khoan WHERE id = ?', [id]);
    const tk = rows[0];
    if (!tk) return { ok: false, loi: 'Tài khoản không tồn tại' };

    const hopLe = bcrypt.compareSync(matKhauCu, tk.mat_khau);
    if (!hopLe) return { ok: false, loi: 'Mật khẩu cũ không đúng' };

    const hash = bcrypt.hashSync(matKhauMoi, 10);
    await db.execute('UPDATE tai_khoan SET mat_khau = ? WHERE id = ?', [hash, id]);
    
    // Ghi log
    await ghiLog({ id }, 'Đổi mật khẩu', 'Tài khoản', 'Người dùng tự đổi mật khẩu');
    
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Dat lai mat khau (admin)
 */
async function datLaiMatKhau(id, matKhauMoi, contextUser = null) {
  try {
    // Guard: Chi admin moi duoc dat lai mat khau cua nguoi khac
    if (!contextUser || contextUser.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền đặt lại mật khẩu. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }
    const db = layDB();
    const hash = bcrypt.hashSync(matKhauMoi, 10);
    await db.execute('UPDATE tai_khoan SET mat_khau = ? WHERE id = ?', [hash, id]);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Ket noi tài khoản voi nhân viên
 */
async function taoTaiKhoan(tenDangNhap, matKhau, quyen, nhanVienId, contextUser = null) {
  try {
    const db = layDB();
    const quyenThucHien = contextUser?.quyen;

    // Guard: Chi admin va truongphong moi duoc tao tai khoan
    if (!contextUser || !['admin', 'truongphong'].includes(quyenThucHien)) {
      return { ok: false, loi: 'Bạn không có quyền tạo tài khoản người dùng.' };
    }

    // Ràng buộc nghiêm ngặt cho Trưởng phòng (chống leo thang đặc quyền)
    if (quyenThucHien === 'truongphong') {
      if (!['nhanvien', 'thucTap'].includes(quyen)) {
        return { ok: false, loi: 'Trưởng phòng chỉ được cấp tài khoản với vai trò Nhân viên hoặc Thực tập.' };
      }
      if (nhanVienId) {
        const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [contextUser.nhan_vien_id]);
        const [target] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [nhanVienId]);
        if (!target[0] || target[0].phong_ban_id !== me[0]?.phong_ban_id) {
          return { ok: false, loi: 'Trưởng phòng chỉ được cấp tài khoản cho nhân viên thuộc phòng ban mình phụ trách.' };
        }
      }
    }

    const hash = bcrypt.hashSync(matKhau, 10);
    const [result] = await db.execute(`
      INSERT INTO tai_khoan (ten_dang_nhap, mat_khau, quyen, nhan_vien_id)
      VALUES (?, ?, ?, ?)
    `, [tenDangNhap, hash, quyen || 'nhanvien', nhanVienId || null]);
    
    // Ghi log tao tai khoan
    await ghiLog(
      contextUser,
      'Tạo tài khoản',
      'Tài khoản',
      `Đã tạo tài khoản mới: "${tenDangNhap}" (Quyền: ${quyen || 'nhanvien'})`,
      result.insertId
    );
    
    return { ok: true, id: result.insertId };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      if (err.message?.includes('nhan_vien_id') || err.sqlMessage?.includes('nhan_vien_id')) {
        return { ok: false, loi: 'Nhân viên này đã được liên kết với một tài khoản khác.' };
      }
      return { ok: false, loi: 'Tên đăng nhập đã tồn tại' };
    }
    return { ok: false, loi: err.message };
  }
}

/**
 * Khoa/Mo khoa tài khoản
 */
async function capNhatTrangThaiTK(id, trangThai, contextUser = null) {
  try {
    // Guard: Chi admin va giamdoc moi duoc khoa/mo khoa tai khoan
    if (!contextUser || !['admin', 'giamdoc'].includes(contextUser.quyen)) {
      return { ok: false, loi: 'Bạn không có quyền khóa hoặc mở khóa tài khoản.' };
    }
    const db = layDB();
    await db.execute('UPDATE tai_khoan SET trang_thai = ? WHERE id = ?', [trangThai, id]);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Cap nhat thong tin tài khoản (quyen, trang thai, nhân viên)
 */
async function capNhatTaiKhoan(id, data, contextUser = null) {
  try {
    // Guard: Chi admin moi duoc cap nhat tai khoan
    if (!contextUser || contextUser.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền cập nhật tài khoản. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }
    const db = layDB();
    const fields = [];
    const params = [];

    // Log input de debug neu can
    console.log(`[Module:TaiKhoan] Dang cap nhat ID: ${id}, Data:`, JSON.stringify(data));

    if (data.quyen) { 
      fields.push('quyen = ?'); 
      params.push(data.quyen); 
    }
    if (data.trangThai !== undefined) { 
      fields.push('trang_thai = ?'); 
      params.push(parseInt(data.trangThai)); 
    }
    // Cho phep truyen null de xoa lien ket
    if (data.nhanVienId !== undefined) {
      fields.push('nhan_vien_id = ?');
      params.push(data.nhanVienId || null);
    }

    // Cap nhat mat khau neu co truyen len
    let coDoiMatKhau = false;
    if (data.matKhau && String(data.matKhau).trim()) {
      const mk = String(data.matKhau).trim();
      if (mk.length < 6) {
        return { ok: false, loi: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' };
      }
      const hash = bcrypt.hashSync(mk, 10);
      fields.push('mat_khau = ?');
      params.push(hash);
      coDoiMatKhau = true;
    }

    if (fields.length === 0) return { ok: true };

    params.push(parseInt(id));
    const [result] = await db.execute(`UPDATE tai_khoan SET ${fields.join(', ')} WHERE id = ?`, params);
    
    if (result.affectedRows === 0) {
      return { ok: false, loi: 'Không tìm thấy tài khoản để cập nhật' };
    }

    // Ghi log hanh dong (lay ten_dang_nhap cua doi tuong bi sua de log co y nghia)
    const [rows] = await db.execute('SELECT ten_dang_nhap FROM tai_khoan WHERE id = ?', [id]);
    const tenBiSua = rows[0]?.ten_dang_nhap || `ID:${id}`;
    
    const thayDoi = Object.keys(data).filter(k => k !== 'matKhau');
    if (coDoiMatKhau) thayDoi.push('đổi mật khẩu mới');

    await ghiLog(
      contextUser, 
      'Cập nhật tài khoản', 
      'Tài khoản', 
      `Sửa thông tin tài khoản "${tenBiSua}". Thay đổi: ${thayDoi.join(', ')}`,
      id
    );

    return { ok: true };
  } catch (err) {
    console.error('[Module:TaiKhoan] Loi cap nhat:', err.message);
    if (err.code === 'ER_DUP_ENTRY') {
      return { ok: false, loi: 'Nhân viên này đã được liên kết với một tài khoản khác.' };
    }
    return { ok: false, loi: err.message };
  }
}

/**
 * Xoa tài khoản vinh vien (admin only)
 * Ràng buộc an toàn: Không cho phép xóa tài khoản khi đang còn hoạt động (phải khóa trước khi xóa)
 */
async function xoaTaiKhoan(id, contextUser = null) {
  try {
    // Guard: Chi admin moi duoc xoa tai khoan
    if (!contextUser || contextUser.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền xóa tài khoản. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }
    const db = layDB();
    
    // Kiem tra ton tai va lay thong tin
    const [rows] = await db.execute('SELECT id, ten_dang_nhap, trang_thai FROM tai_khoan WHERE id = ?', [id]);
    if (rows.length === 0) return { ok: false, loi: 'Tài khoản không tồn tại' };
    
    const tkMain = rows[0];
    if (tkMain.ten_dang_nhap === 'admin') {
      return { ok: false, loi: 'Không thể xóa tài khoản Quản trị viên hệ thống (admin)!' };
    }

    // Ràng buộc nghiệp vụ: Không cho phép xóa tài khoản đang hoạt động
    if (tkMain.trang_thai === 1) {
      return { 
        ok: false, 
        loi: `Tài khoản "${tkMain.ten_dang_nhap}" đang ở trạng thái hoạt động. Để đảm bảo an toàn, bạn phải khóa tài khoản trước khi thực hiện xóa.` 
      };
    }

    await db.execute('DELETE FROM tai_khoan WHERE id = ?', [id]);

    // Ghi log
    await ghiLog(
      contextUser, 
      'Xóa tài khoản', 
      'Tài khoản', 
      `Đã xóa vĩnh viễn tài khoản đã khóa "${tkMain.ten_dang_nhap}" khỏi hệ thống`,
      id
    );

    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Lay thong tin tài khoản theo nhan_vien_id
 */
async function layTaiKhoanTheoNV(nhanVienId, contextUser = null) {
  try {
    const db = layDB();
    if (contextUser) {
      const quyen = contextUser.quyen || 'nhanvien';
      const myNvId = contextUser.nhan_vien_id;
      // Nhân viên chỉ được xem tài khoản của chính mình
      if ((quyen === 'nhanvien' || quyen === 'thucTap') && parseInt(nhanVienId) !== parseInt(myNvId)) {
        return null;
      }
      // Trưởng phòng chỉ được xem tài khoản của nhân viên phòng mình
      if (quyen === 'truongphong' && myNvId) {
        const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
        const [target] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [nhanVienId]);
        if (!target[0] || target[0].phong_ban_id !== me[0]?.phong_ban_id) {
          return null;
        }
      }
    }
    const [rows] = await db.execute(
      'SELECT id, ten_dang_nhap, quyen, trang_thai, lan_dang_nhap_cuoi FROM tai_khoan WHERE nhan_vien_id = ? LIMIT 1',
      [nhanVienId]
    );
    return rows[0] || null;
  } catch (err) {
    return null;
  }
}

module.exports = { 
  dangNhap, 
  layDanhSachTaiKhoan, 
  doiMatKhau, 
  datLaiMatKhau, 
  taoTaiKhoan, 
  capNhatTrangThaiTK,
  capNhatTaiKhoan,
  xoaTaiKhoan,
  layTaiKhoanTheoNV
};
