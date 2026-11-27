/**
 * handlers.js - Dang ky tat ca IPC handlers + Audit Log
 */

const { ipcMain, shell } = require('electron');
const { layDB } = require('../database/db');
const taiKhoan = require('../modules/taiKhoan');
const nhanVien = require('../modules/nhanVien');
const phongBan = require('../modules/phongBan');
const chucVu   = require('../modules/chucVu');
const chamCong = require('../modules/chamCong');
const chamCongDisplay = require('../modules/chamCongDisplay');
const bangLuong = require('../modules/bangLuong');
const lichSu = require('../modules/lichSu');
const thongKe = require('../modules/thongKe');

const cache = {
  phongBan: { data: null, expire: 0 },
  chucVu: { data: null, expire: 0 }
};

let currentUser = null;
const TTL = 10000;

const wrap = (fn, boQuaKiemTraKhoa = false) => async (...args) => {
  try {
    // Kiem tra thu hoi phien neu tai khoan bi khoa trong CSDL
    if (currentUser && !boQuaKiemTraKhoa) {
      const db = layDB();
      const [tkRows] = await db.execute('SELECT trang_thai FROM tai_khoan WHERE id = ?', [currentUser.id]);
      if (tkRows.length === 0 || tkRows[0].trang_thai === 0) {
        currentUser = null;
        return { ok: false, loi: 'Tài khoản của bạn đã bị khóa. Phiên làm việc đã bị thu hồi.', biKhoa: true };
      }
    }
    return await fn(...args, currentUser);
  } catch (err) {
    console.error('[IPC Error]:', err);
    let msg = err.message;
    if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST')
      msg = 'Khong the ket noi toi CSDL. Vui long kiem tra MySQL trong XAMPP.';
    return { ok: false, loi: msg };
  }
};

// Helper: Ghi nhat ky sau thao tac thanh cong (bat dong bo, khong block)
const log = (hanh_dong, doi_tuong, noi_dung, id) => {
  lichSu.ghiLog(currentUser, hanh_dong, doi_tuong, noi_dung, id || null).catch(() => {});
};

function setContext(user) {
  currentUser = user;
}

function dangKyHandlers() {

  // ===== TAI KHOAN =====
  ipcMain.handle('taiKhoan:dangNhap', wrap(async (_, dn, mk) => {
    const kq = await taiKhoan.dangNhap(dn, mk);
    if (kq.ok && kq.data) {
      setContext(kq.data);
    }
    return kq;
  }, true));
  ipcMain.handle('taiKhoan:dangXuat', wrap(async () => {
    currentUser = null;
    return { ok: true };
  }, true));
  ipcMain.handle('taiKhoan:layDanhSach', wrap((_, currentUser) => taiKhoan.layDanhSachTaiKhoan(currentUser)));
  ipcMain.handle('taiKhoan:layTheoNV', wrap((_, nvId, ctx) => taiKhoan.layTaiKhoanTheoNV(nvId, ctx)));

  ipcMain.handle('taiKhoan:tao', wrap(async (_, dn, mk, q, nvId, ctx) => {
    const kq = await taiKhoan.taoTaiKhoan(dn, mk, q, nvId, ctx);
    if (kq.ok) log('TẠO TÀI KHOẢN', 'Tài khoản', 'Tạo tài khoản "' + dn + '" - quyền: ' + q, kq.id);
    return kq;
  }));

  ipcMain.handle('taiKhoan:capNhat', wrap(async (_, id, data, ctx) => {
    const kq = await taiKhoan.capNhatTaiKhoan(id, data, ctx);
    if (kq.ok) log('CẬP NHẬT TÀI KHOẢN', 'Tài khoản', 'Cập nhật tài khoản ID=' + id + ' quyền: ' + (data.quyen || ''), id);
    return kq;
  }));

  ipcMain.handle('taiKhoan:capNhatTrangThai', wrap(async (_, id, tt, ctx) => {
    if (ctx && ctx.id === parseInt(id) && parseInt(tt) === 0) {
      return { ok: false, loi: 'Không thể tự khóa tài khoản đang đăng nhập!' };
    }
    const kq = await taiKhoan.capNhatTrangThaiTK(id, tt, ctx);
    if (kq.ok) log('CẬP NHẬT TRẠNG THÁI TK', 'Tài khoản', 'TK ID=' + id + ' -> ' + (tt === 1 ? 'Hoạt động' : 'Khóa'), id);
    return kq;
  }));

  ipcMain.handle('taiKhoan:doiMatKhau', wrap(async (_, id, cu, moi) => {
    const kq = await taiKhoan.doiMatKhau(id, cu, moi);
    if (kq.ok) log('ĐỔI MẬT KHẨU', 'Tài khoản', 'Đổi mật khẩu tài khoản ID=' + id, id);
    return kq;
  }));

  ipcMain.handle('taiKhoan:datLai', wrap(async (_, id, mk, ctx) => {
    const kq = await taiKhoan.datLaiMatKhau(id, mk, ctx);
    if (kq.ok) log('ĐẶT LẠI MẬT KHẨU', 'Tài khoản', 'Đặt lại mật khẩu tài khoản ID=' + id, id);
    return kq;
  }));

  ipcMain.handle('taiKhoan:xoa', wrap(async (_, id, ctx) => {
    if (ctx && ctx.id === parseInt(id)) {
      return { ok: false, loi: 'Không thể tự xóa tài khoản đang đăng nhập!' };
    }
    const kq = await taiKhoan.xoaTaiKhoan(id, ctx);
    if (kq.ok) log('XÓA TÀI KHOẢN', 'Tài khoản', 'Xóa tài khoản ID=' + id, id);
    return kq;
  }));

  // ===== NHAN VIEN =====
  ipcMain.handle('nhanVien:layDanhSach', wrap((_, f, ctx) => nhanVien.layDanhSachNhanVien(f, ctx)));
  ipcMain.handle('nhanVien:layChiTiet', wrap((_, id, ctx) => nhanVien.layChiTietNhanVien(id, ctx)));
  ipcMain.handle('nhanVien:taoMa', wrap(() => nhanVien.taoMaNhanVien()));
  ipcMain.handle('nhanVien:thongKe', wrap((_, ctx) => nhanVien.thongKeNhanVienTheoPhongBan(ctx)));

  ipcMain.handle('nhanVien:them', wrap(async (_, data, ctx) => {
    const kq = await nhanVien.themNhanVien(data, ctx);
    if (kq.ok) log('THÊM NHÂN VIÊN', 'Nhân viên', 'Thêm mới: ' + (data.ho_ten || '') + ' (' + data.ma_nhan_vien + ')', kq.id);
    return kq;
  }));

  ipcMain.handle('nhanVien:sua', wrap(async (_, id, data, ctx) => {
    const kq = await nhanVien.suaNhanVien(id, data, ctx);
    if (kq.ok) log('SỬA NHÂN VIÊN', 'Nhân viên', 'Cập nhật hồ sơ: ' + (data.ho_ten || '') + ' (ID=' + id + ')', id);
    return kq;
  }));

  ipcMain.handle('nhanVien:xoa', wrap(async (_, id, ctx) => {
    const nv = await nhanVien.layChiTietNhanVien(id);
    const kq = await nhanVien.xoaNhanVien(id, ctx);
    if (kq.ok) log('XÓA NHÂN VIÊN', 'Nhân viên', 'Xóa hồ sơ: ' + ((nv && nv.ho_ten) || '') + ' (ID=' + id + ')', id);
    return kq;
  }));

  // ===== PHONG BAN =====
  ipcMain.handle('phongBan:layDanhSach', wrap(async () => {
    if (Date.now() < cache.phongBan.expire && cache.phongBan.data) return cache.phongBan.data;
    const data = await phongBan.layDanhSachPhongBan();
    cache.phongBan.data = data;
    cache.phongBan.expire = Date.now() + TTL;
    return data;
  }));
  ipcMain.handle('phongBan:layChiTiet', wrap((_, id) => phongBan.layChiTietPhongBan(id)));

  ipcMain.handle('phongBan:them', wrap(async (_, data, ctx) => {
    cache.phongBan.expire = 0;
    const kq = await phongBan.themPhongBan(data, ctx);
    if (kq.ok) log('THÊM PHÒNG BAN', 'Phòng ban', 'Thêm phòng ban: ' + (data.ten_phong_ban || '') + ' (' + data.ma_phong_ban + ')', kq.id);
    return kq;
  }));

  ipcMain.handle('phongBan:sua', wrap(async (_, id, data, ctx) => {
    cache.phongBan.expire = 0;
    const kq = await phongBan.suaPhongBan(id, data, ctx);
    if (kq.ok) log('SỬA PHÒNG BAN', 'Phòng ban', 'Cập nhật phòng ban: ' + (data.ten_phong_ban || '') + ' (ID=' + id + ')', id);
    return kq;
  }));

  ipcMain.handle('phongBan:xoa', wrap(async (_, id, ctx) => {
    cache.phongBan.expire = 0;
    const pb = await phongBan.layChiTietPhongBan(id);
    const kq = await phongBan.xoaPhongBan(id, ctx);
    if (kq.ok) log('XÓA PHÒNG BAN', 'Phòng ban', 'Xóa phòng ban: ' + ((pb && pb.ten_phong_ban) || '') + ' (ID=' + id + ')', id);
    return kq;
  }));

  // ===== CHUC VU =====
  ipcMain.handle('chucVu:layDanhSach', wrap(async (_, filter) => {
    // Tranh tinh trang wrap day currentUser vao tham so filter
    const f = (filter && typeof filter === 'object' && !filter.ten_dang_nhap) ? filter : {};
    if (f && f.chiBaoGomNhanVien) {
      return await chucVu.layDanhSachChucVu(f);
    }
    if (Date.now() < cache.chucVu.expire && cache.chucVu.data) return cache.chucVu.data;
    const data = await chucVu.layDanhSachChucVu(f);
    cache.chucVu.data = data;
    cache.chucVu.expire = Date.now() + TTL;
    return data;
  }));
  ipcMain.handle('chucVu:layChiTiet', wrap((_, id) => chucVu.layChiTietChucVu(id)));

  ipcMain.handle('chucVu:them', wrap(async (_, data, ctx) => {
    cache.chucVu.expire = 0;
    const kq = await chucVu.themChucVu(data, ctx);
    if (kq.ok) log('THÊM CHỨC DANH', 'Chức danh', 'Thêm chức danh: ' + (data.ten_chuc_vu || '') + ' (' + data.ma_chuc_vu + ')', kq.id);
    return kq;
  }));

  ipcMain.handle('chucVu:sua', wrap(async (_, id, data, ctx) => {
    cache.chucVu.expire = 0;
    const kq = await chucVu.suaChucVu(id, data, ctx);
    if (kq.ok) log('SỬA CHỨC DANH', 'Chức danh', 'Cập nhật chức danh: ' + (data.ten_chuc_vu || '') + ' (ID=' + id + ')', id);
    return kq;
  }));

  ipcMain.handle('chucVu:xoa', wrap(async (_, id, ctx) => {
    cache.chucVu.expire = 0;
    const cv = await chucVu.layChiTietChucVu(id);
    const kq = await chucVu.xoaChucVu(id, ctx);
    if (kq.ok) log('XÓA CHỨC DANH', 'Chức danh', 'Xóa chức danh: ' + ((cv && cv.ten_chuc_vu) || '') + ' (ID=' + id + ')', id);
    return kq;
  }));

  // ===== CHAM CONG =====
  ipcMain.handle('chamCong:layLichSu', wrap(async (_, filter, ctx) => {
    const result = await chamCong.layLichSuChamCong(filter, ctx);
    if (result && Array.isArray(result.rows)) result.rows = chamCongDisplay.processList(result.rows);
    return result;
  }));
  ipcMain.handle('chamCong:layKyDuLieu', wrap(() => chamCong.layKyDuLieu()));
  ipcMain.handle('chamCong:layNgay', wrap(async (_, nvId, ngay, ctx) => {
    const record = await chamCong.layChamCongNgay(nvId, ngay, ctx);
    return chamCongDisplay.applyExtendedInfo(record);
  }));
  ipcMain.handle('chamCong:thongKe', wrap((_, nvId, t, n) => chamCong.thongKeChamCongTheoThang(nvId, t, n)));
  ipcMain.handle('chamCong:kiemTraChamCongQuen', wrap(() => chamCong.kiemTraChamCongQuen()));
  ipcMain.handle('chamCong:layTrangThaiThang', wrap((_, t, n) => chamCong.layTrangThaiThang(t, n)));
  ipcMain.handle('chamCong:layThongKeNgay', wrap((_, ngay) => chamCong.layThongKeNgay(ngay)));

  ipcMain.handle('chamCong:ghiNhan', wrap(async (_, data, ctx) => {
    const kq = await chamCong.ghiNhanChamCong(data, ctx);
    if (kq.ok) {
      const mapTt = { diLam: 'Đúng giờ', nuaNgay: 'Làm nửa ngày', nghi: 'Nghỉ không phép', diMuon: 'Trễ giờ', nghiPhep: 'Nghỉ phép', congTac: 'Công tác', veSom: 'Về sớm', tangCa: 'Tăng ca', thieuCheckIn: 'Thiếu check-in', thieuCheckOut: 'Thiếu check-out' };
      const tt = mapTt[kq.trang_thai || data.trang_thai] || (kq.trang_thai || data.trang_thai || 'Không xác định');
      log('GHI CHẤM CÔNG', 'Chấm công', 'NV ID=' + data.nhan_vien_id + ' - Ngày: ' + data.ngay + ' - Trạng thái: ' + tt, data.nhan_vien_id);
    }
    return kq;
  }));

  ipcMain.handle('chamCong:chotCong', wrap(async (_, t, n, st, ctx) => {
    const kq = await chamCong.chotCong(t, n, st, ctx);
    if (kq.ok) log('CHỐT CÔNG', 'Chấm công', 'Chốt công tháng ' + t + '/' + n, null);
    return kq;
  }));
  ipcMain.handle('chamCong:xoa', wrap(async (_, id, ctx) => {
    const kq = await chamCong.xoaChamCong(id, ctx);
    if (kq.ok) log('XÓA CHẤM CÔNG', 'Chấm công', 'Xóa bản ghi chấm công ID=' + id, id);
    return kq;
  }));
  ipcMain.handle('chamCong:dieuChinh', wrap(async (_, data, ctx) => {
    return await chamCong.dieuChinhChamCong(data, ctx);
  }));
  ipcMain.handle('chamCong:tuDongKhoiTaoCong', wrap((_, params, ctx) => chamCong.tuDongKhoiTaoCong(params, ctx)));
  ipcMain.handle('chamCong:chamCongDenHomNay', wrap((_, params, ctx) => chamCong.chamCongDenHomNay(params, ctx)));

  // ===== BANG LUONG =====
  ipcMain.handle('bangLuong:layDanhSach', wrap((_, f, ctx) => bangLuong.layDanhSachBangLuong(f, ctx)));
  ipcMain.handle('bangLuong:layChiTiet', wrap((_, id, ctx) => bangLuong.layChiTietBangLuong(id, ctx)));
  ipcMain.handle('bangLuong:layLichSuTinh', wrap((_, id, ctx) => bangLuong.layLichSuTinhLuong(id, ctx)));
  ipcMain.handle('bangLuong:baoCao', wrap((_, t, n, ctx) => bangLuong.baoCaoLuongTheoThang(t, n, ctx)));
  ipcMain.handle('bangLuong:layKyDuLieu', wrap(() => bangLuong.layKyDuLieu()));

  ipcMain.handle('bangLuong:tinhLuong', wrap(async (_, nvId, t, n, ctx) => {
    const kq = await bangLuong.tinhLuong(nvId, t, n, ctx);
    if (kq.ok) log('TÍNH LƯƠNG', 'Bảng lương', 'Tính lương NV ID=' + nvId + ' tháng ' + t + '/' + n, nvId);
    return kq;
  }));

  ipcMain.handle('bangLuong:tinhHangLoat', wrap(async (_, t, n, ctx) => {
    const kq = await bangLuong.tinhLuongHangLoat(t, n, ctx);
    if (kq.ok) log('TÍNH LƯƠNG HÀNG LOẠT', 'Bảng lương', 'Tính lương hàng loạt tháng ' + t + '/' + n, null);
    return kq;
  }));

  ipcMain.handle('bangLuong:chotHangLoat', wrap(async (_, t, n, ctx) => {
    const kq = await bangLuong.chotLuongHangLoat(t, n, ctx);
    if (kq.ok) log('CHỐT LƯƠNG HÀNG LOẠT', 'Bảng lương', 'Chốt lương hàng loạt tháng ' + t + '/' + n, null);
    return kq;
  }));

  ipcMain.handle('bangLuong:moKhoaHangLoat', wrap(async (_, t, n, ctx) => {
    const kq = await bangLuong.moKhoaLuongHangLoat(t, n, ctx);
    if (kq.ok) log('MỞ KHÓA LƯƠNG HÀNG LOẠT', 'Bảng lương', 'Mở khóa lương hàng loạt tháng ' + t + '/' + n, null);
    return kq;
  }));

  ipcMain.handle('bangLuong:luu', wrap(async (_, data, ctx) => {
    const kq = await bangLuong.luuBangLuong(data, ctx);
    if (kq.ok) log('LƯU BẢNG LƯƠNG', 'Bảng lương', 'Lưu bảng lương NV ID=' + data.nhan_vien_id + ' tháng ' + data.thang + '/' + data.nam, data.nhan_vien_id);
    return kq;
  }));

  ipcMain.handle('bangLuong:capNhatTrangThai', wrap(async (_, id, tt, ctx) => {
    const kq = await bangLuong.capNhatTrangThaiLuong(id, tt, ctx);
    if (kq.ok) log('CẬP NHẬT TRẠNG THÁI LƯƠNG', 'Bảng lương', 'Bảng lương ID=' + id + ' -> ' + tt, id);
    return kq;
  }));
  ipcMain.handle('bangLuong:xoa', wrap(async (_, id, ctx) => {
    const kq = await bangLuong.xoaBangLuong(id, ctx);
    if (kq.ok) log('XÓA BẢNG LƯƠNG', 'Bảng lương', 'Xóa bản ghi lương ID=' + id, id);
    return kq;
  }));

  // ===== CHINH SACH & NGAY LE =====
  const chinhSach = require('../modules/chinhSach');
  ipcMain.handle('chinhSach:layHienTai', wrap(() => chinhSach.layChinhSachHienTai()));
  ipcMain.handle('chinhSach:capNhat', wrap(async (_, data, ctx) => {
    const kq = await chinhSach.capNhatChinhSach(data, ctx);
    return kq;
  }));
  ipcMain.handle('ngayLe:layDanhSach', wrap((_, nam) => chinhSach.layDanhSachNgayLe(nam)));
  ipcMain.handle('ngayLe:them', wrap(async (_, data, ctx) => {
    const kq = await chinhSach.themNgayLe(data, ctx);
    return kq;
  }));
  ipcMain.handle('ngayLe:sua', wrap(async (_, id, data, ctx) => {
    const kq = await chinhSach.suaNgayLe(id, data, ctx);
    return kq;
  }));
  ipcMain.handle('ngayLe:xoa', wrap(async (_, id, ctx) => {
    const kq = await chinhSach.xoaNgayLe(id, ctx);
    return kq;
  }));

  // ===== LICH SU HE THONG =====
  ipcMain.handle('lichSu:layDanhSach', wrap((_, filter, ctx) => lichSu.layDanhSachLichSu(filter, ctx)));

  // ===== THONG KE DASHBOARD =====
  ipcMain.handle('thongKe:layTongHop', wrap((_, t, n, ctx) => thongKe.layDashboardTongHop(t, n, ctx)));
  ipcMain.handle('thongKe:layBienDong', wrap((_, ctx) => thongKe.layThongKeBienDong12Thang(ctx)));
  ipcMain.handle('thongKe:layKPIPB', wrap((_, t, n, ctx) => thongKe.layThongKeKPIPhongBan(t, n, ctx)));
  ipcMain.handle('thongKe:layTiLeNghiViec', wrap((_, t, n, ctx) => thongKe.layTiLeNghiViec(t, n, ctx)));

  // ===== NGHI PHEP =====
  const nghiPhep = require('../modules/nghiPhep');
  ipcMain.handle('nghiPhep:layDanhSach', wrap((_, filter, ctx) => nghiPhep.layDanhSachDon(filter, ctx)));
  ipcMain.handle('nghiPhep:layHanMuc', wrap((_, nvId, nam) => nghiPhep.layHanMucNghiPhep(nvId, nam)));
  ipcMain.handle('nghiPhep:taoDon', wrap((_, data, ctx) => nghiPhep.taoDonNghiPhep(data, ctx)));
  ipcMain.handle('nghiPhep:huyDon', wrap((_, donId, ctx) => nghiPhep.huyDonNghiPhep(donId, ctx)));
  ipcMain.handle('nghiPhep:duyetDon', wrap((_, donId, ctx) => nghiPhep.duyetDonNghiPhep(donId, ctx)));
  ipcMain.handle('nghiPhep:tuChoiDon', wrap((_, donId, lyDo, ctx) => nghiPhep.tuChoiDonNghiPhep(donId, lyDo, ctx)));
  ipcMain.handle('nghiPhep:layChiTiet', wrap((_, donId, ctx) => nghiPhep.layChiTietDon(donId, ctx)));

  // ===== HOP DONG LAO DONG =====
  const hopDong = require('../modules/hopDong');
  ipcMain.handle('hopDong:taoMa', wrap(() => hopDong.taoMaHopDong()));
  ipcMain.handle('hopDong:layDanhSach', wrap((_, filter, ctx) => hopDong.layDanhSachHopDong(filter, ctx)));
  ipcMain.handle('hopDong:layChiTiet', wrap((_, id, ctx) => hopDong.layChiTietHopDong(id, ctx)));
  ipcMain.handle('hopDong:them', wrap((_, data, ctx) => hopDong.themHopDong(data, ctx)));
  ipcMain.handle('hopDong:sua', wrap((_, id, data, ctx) => hopDong.suaHopDong(id, data, ctx)));
  ipcMain.handle('hopDong:giaHan', wrap((_, id, data, ctx) => hopDong.giaHanHopDong(id, data, ctx)));
  ipcMain.handle('hopDong:chamDut', wrap((_, id, data, ctx) => hopDong.chamDutHopDong(id, data, ctx)));
  ipcMain.handle('hopDong:layNhanVienHopDong', wrap((_, __, ctx) => hopDong.layDanhSachNhanVienHopDong(ctx)));
  ipcMain.handle('hopDong:luuTep', wrap((_, tenTep, bufferBase64) => hopDong.luuTepHopDong(tenTep, bufferBase64)));
  ipcMain.handle('hopDong:moTep', wrap(async (_, tenTep, ctx) => {
    const quyen = ctx?.quyen || 'nhanvien';
    const myNvId = ctx?.nhan_vien_id;
    // Kiểm tra quyền sở hữu tệp đối với nhân viên và trưởng phòng
    if (quyen === 'nhanvien' || quyen === 'thucTap') {
      const db = layDB();
      const [hdRows] = await db.execute('SELECT nhan_vien_id FROM hop_dong WHERE tep_dinh_kem = ?', [tenTep]);
      if (hdRows.length === 0 || hdRows[0].nhan_vien_id !== myNvId) {
        return { ok: false, loi: 'Bạn không có quyền mở tệp hợp đồng của người khác.' };
      }
    } else if (quyen === 'truongphong') {
      const db = layDB();
      const [hdRows] = await db.execute(`
        SELECT nv.phong_ban_id FROM hop_dong hd
        JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
        WHERE hd.tep_dinh_kem = ?
      `, [tenTep]);
      const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
      if (hdRows.length === 0 || hdRows[0].phong_ban_id !== me[0]?.phong_ban_id) {
        return { ok: false, loi: 'Trưởng phòng chỉ được mở tệp hợp đồng của nhân viên thuộc phòng mình.' };
      }
    }
    const duongDan = hopDong.layDuongDanTepHopDong(tenTep);
    if (!duongDan) return { ok: false, loi: 'Tệp đính kèm không tồn tại trên hệ thống.' };
    const err = await shell.openPath(duongDan);
    if (err) return { ok: false, loi: 'Không thể mở tệp: ' + err };
    return { ok: true };
  }));

  // ===== NHAP DU LIEU (CSV) =====
  const nhapDuLieu = require('../modules/nhapDuLieu');
  ipcMain.handle('nhapDuLieu:kiemTraCSV', wrap((_, csvText) => nhapDuLieu.kiemTraDuLieuCSV(csvText)));
  ipcMain.handle('nhapDuLieu:thucHienNhap', wrap((_, dsHopLe, ctx) => nhapDuLieu.thucHienNhapNhanVien(dsHopLe, ctx)));
  ipcMain.handle('nhapDuLieu:layCSVMau', wrap(() => nhapDuLieu.layTepCSVMau()));

  // ===== SAO LUU & KHOI PHUC =====
  const saoLuu = require('../modules/saoLuu');
  ipcMain.handle('saoLuu:layDanhSach', wrap((_, ctx) => saoLuu.layDanhSachSaoLuu(ctx)));
  ipcMain.handle('saoLuu:thucHienSaoLuu', wrap((_, ctx) => saoLuu.thucHienSaoLuu(ctx)));
  ipcMain.handle('saoLuu:thucHienKhoiPhuc', wrap((_, tenTep, ctx) => saoLuu.thucHienKhoiPhuc(tenTep, ctx)));
  ipcMain.handle('saoLuu:xoaBanSaoLuu', wrap((_, tenTep, ctx) => saoLuu.xoaBanSaoLuu(tenTep, ctx)));
  ipcMain.handle('saoLuu:layCaiDatLich', wrap((_, ctx) => saoLuu.layCaiDatLich(ctx)));
  ipcMain.handle('saoLuu:capNhatCaiDatLich', wrap((_, data, ctx) => saoLuu.capNhatCaiDatLich(data, ctx)));
  ipcMain.handle('saoLuu:moThuMucChua', wrap((_, ctx) => saoLuu.moThuMucChua(ctx)));
  ipcMain.handle('saoLuu:kiemTraCongCu', wrap((_, ctx) => saoLuu.kiemTraCongCu(ctx)));

  console.log('[IPC] Da dang ky tat ca handlers (bao gom cac module nang cap)');
}

module.exports = { dangKyHandlers, setContext };
