/**
 * Preload script - tao cau noi an toan giua renderer va main process
 * Su dung contextBridge de expose API
 */

const { contextBridge, ipcRenderer } = require('electron');

// Helper: goi IPC mot cach ngan gon
const goi = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

// Expose IPC send (mot chieu, khong co return)
contextBridge.exposeInMainWorld('ipc', {
  send: (channel, ...args) => ipcRenderer.send(channel, ...args),
  on: (channel, callback) => ipcRenderer.on(channel, callback),
});

contextBridge.exposeInMainWorld('api', {

  // ===== TAI KHOAN =====
  taiKhoan: {
    dangNhap: (tenDN, matKhau)  => goi('taiKhoan:dangNhap', tenDN, matKhau),
    layDanhSach: ()             => goi('taiKhoan:layDanhSach'),
    doiMatKhau: (id, cu, moi)  => goi('taiKhoan:doiMatKhau', id, cu, moi),
    datLai: (id, mk)            => goi('taiKhoan:datLai', id, mk),
    tao: (dn, mk, q, nvId)      => goi('taiKhoan:tao', dn, mk, q, nvId),
    capNhatTrangThai: (id, tt)  => goi('taiKhoan:capNhatTrangThai', id, tt),
    xoa: (id)                   => goi('taiKhoan:xoa', id),
    capNhat: (id, data)         => goi('taiKhoan:capNhat', id, data),
    layTheoNV: (nvId)           => goi('taiKhoan:layTheoNV', nvId),
  },

  // ===== NHAN VIEN =====
  nhanVien: {
    layDanhSach: (filter)     => goi('nhanVien:layDanhSach', filter || {}),
    layChiTiet: (id)          => goi('nhanVien:layChiTiet', id),
    taoMa: ()                 => goi('nhanVien:taoMa'),
    them: (data)              => goi('nhanVien:them', data),
    sua: (id, data)           => goi('nhanVien:sua', id, data),
    xoa: (id)                 => goi('nhanVien:xoa', id),
    thongKe: ()               => goi('nhanVien:thongKe'),
  },

  // ===== PHONG BAN =====
  phongBan: {
    layDanhSach: ()           => goi('phongBan:layDanhSach'),
    layChiTiet: (id)          => goi('phongBan:layChiTiet', id),
    them: (data)              => goi('phongBan:them', data),
    sua: (id, data)           => goi('phongBan:sua', id, data),
    xoa: (id)                 => goi('phongBan:xoa', id),
  },

  // ===== CHUC VU =====
  chucVu: {
    layDanhSach: (filter)     => goi('chucVu:layDanhSach', filter || {}),
    layChiTiet: (id)          => goi('chucVu:layChiTiet', id),
    them: (data)              => goi('chucVu:them', data),
    sua: (id, data)           => goi('chucVu:sua', id, data),
    xoa: (id)                 => goi('chucVu:xoa', id),
  },

  // ===== CHAM CONG =====
  chamCong: {
    layLichSu: (filter)       => goi('chamCong:layLichSu', filter || {}),
    layNgay: (nvId, ngay)     => goi('chamCong:layNgay', nvId, ngay),
    layKyDuLieu: ()           => goi('chamCong:layKyDuLieu'),
    ghiNhan: (data)           => goi('chamCong:ghiNhan', data),
    xoa: (id)                 => goi('chamCong:xoa', id),
    thongKe: (nvId, t, n)     => goi('chamCong:thongKe', nvId, t, n),
    kiemTraChamCongQuen: ()   => goi('chamCong:kiemTraChamCongQuen'),
    layTrangThaiThang: (t, n) => goi('chamCong:layTrangThaiThang', t, n),
    chotCong: (t, n, st)      => goi('chamCong:chotCong', t, n, st),
    layThongKeNgay: (ngay)    => goi('chamCong:layThongKeNgay', ngay),
    dieuChinh: (data)         => goi('chamCong:dieuChinh', data),
    tuDongKhoiTaoCong: (params) => goi('chamCong:tuDongKhoiTaoCong', params || {}),
    chamCongDenHomNay: (params) => goi('chamCong:chamCongDenHomNay', params || {}),
  },

  // ===== BANG LUONG =====
  bangLuong: {
    layDanhSach: (filter)     => goi('bangLuong:layDanhSach', filter || {}),
    layChiTiet: (id)          => goi('bangLuong:layChiTiet', id),
    layLichSuTinh: (id)       => goi('bangLuong:layLichSuTinh', id),
    tinhLuong: (nvId, t, n)   => goi('bangLuong:tinhLuong', nvId, t, n),
    tinhHangLoat: (t, n)      => goi('bangLuong:tinhHangLoat', t, n),
    chotHangLoat: (t, n)      => goi('bangLuong:chotHangLoat', t, n),
    moKhoaHangLoat: (t, n)    => goi('bangLuong:moKhoaHangLoat', t, n),
    luu: (data)               => goi('bangLuong:luu', data),
    capNhatTrangThai: (id, tt) => goi('bangLuong:capNhatTrangThai', id, tt),
    xoa: (id)                 => goi('bangLuong:xoa', id),
    baoCao: (t, n)            => goi('bangLuong:baoCao', t, n),
    layKyDuLieu: ()           => goi('bangLuong:layKyDuLieu'),
  },

  // ===== CHINH SACH & NGAY LE =====
  chinhSach: {
    layHienTai: ()            => goi('chinhSach:layHienTai'),
    capNhat: (data)           => goi('chinhSach:capNhat', data),
  },
  ngayLe: {
    layDanhSach: (nam)        => goi('ngayLe:layDanhSach', nam),
    them: (data)              => goi('ngayLe:them', data),
    sua: (id, data)           => goi('ngayLe:sua', id, data),
    xoa: (id)                 => goi('ngayLe:xoa', id),
  },

  // ===== LICH SU HE THONG =====
  lichSu: {
    layDanhSach: (filter)     => goi('lichSu:layDanhSach', filter || {}),
  },
  
  // ===== THONG KE DASHBOARD =====
  thongKe: {
    layTongHop: (t, n)       => goi('thongKe:layTongHop', t, n),
    layBienDong: ()           => goi('thongKe:layBienDong'),
    layKPIPB: (t, n)         => goi('thongKe:layKPIPB', t, n),
    layTiLeNghiViec: (t, n)   => goi('thongKe:layTiLeNghiViec', t, n),
  },

  // ===== NGHI PHEP =====
  nghiPhep: {
    layDanhSach: (filter)     => goi('nghiPhep:layDanhSach', filter || {}),
    layChiTiet: (id)          => goi('nghiPhep:layChiTiet', id),
    layHanMuc: (nvId, nam)    => goi('nghiPhep:layHanMuc', nvId, nam),
    taoDon: (data)            => goi('nghiPhep:taoDon', data),
    huyDon: (donId)           => goi('nghiPhep:huyDon', donId),
    duyetDon: (donId)         => goi('nghiPhep:duyetDon', donId),
    tuChoiDon: (donId, lyDo)  => goi('nghiPhep:tuChoiDon', donId, lyDo),
  },

  // ===== HOP DONG LAO DONG =====
  hopDong: {
    taoMa: ()                 => goi('hopDong:taoMa'),
    layDanhSach: (filter)     => goi('hopDong:layDanhSach', filter || {}),
    layChiTiet: (id)          => goi('hopDong:layChiTiet', id),
    layNhanVienHopDong: ()    => goi('hopDong:layNhanVienHopDong'),
    them: (data)              => goi('hopDong:them', data),
    sua: (id, data)           => goi('hopDong:sua', id, data),
    giaHan: (id, data)        => goi('hopDong:giaHan', id, data),
    chamDut: (id, data)       => goi('hopDong:chamDut', id, data),
    luuTep: (tenTep, buffer)  => goi('hopDong:luuTep', tenTep, buffer),
    moTep: (tenTep)           => goi('hopDong:moTep', tenTep),
  },

  // ===== NHAP DU LIEU =====
  nhapDuLieu: {
    kiemTraCSV: (csvText)     => goi('nhapDuLieu:kiemTraCSV', csvText),
    thucHienNhap: (dsHopLe)   => goi('nhapDuLieu:thucHienNhap', dsHopLe),
    layCSVMau: ()             => goi('nhapDuLieu:layCSVMau'),
  },

  // ===== SAO LUU & KHOI PHUC =====
  saoLuu: {
    layDanhSach: ()             => goi('saoLuu:layDanhSach'),
    thucHienSaoLuu: ()          => goi('saoLuu:thucHienSaoLuu'),
    thucHienKhoiPhuc: (tenTep)   => goi('saoLuu:thucHienKhoiPhuc', tenTep),
    xoaBanSaoLuu: (tenTep)      => goi('saoLuu:xoaBanSaoLuu', tenTep),
    layCaiDatLich: ()           => goi('saoLuu:layCaiDatLich'),
    capNhatCaiDatLich: (data)   => goi('saoLuu:capNhatCaiDatLich', data),
    moThuMucChua: ()            => goi('saoLuu:moThuMucChua'),
    kiemTraCongCu: ()           => goi('saoLuu:kiemTraCongCu'),
  },
});
