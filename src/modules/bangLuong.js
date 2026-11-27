/**
 * Module quan ly Bang Luong
 */

const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');

/**
 * Tinh thue TNCN theo bieu luy tien tung phan (7 bac)
 * Thu nhap tinh thue = Tong thu nhap - Cac khoan giam tru (BHXH, BHYT, BHTN + Giam tru ban than + Giam tru nguoi phu thuoc)
 */
function tinhThueTNCN(thuNhapTinhThue) {
  if (thuNhapTinhThue <= 0) return 0;
  
  let thue = 0;
  if (thuNhapTinhThue <= 5000000) {
    thue = thuNhapTinhThue * 0.05;
  } else if (thuNhapTinhThue <= 10000000) {
    thue = 5000000 * 0.05 + (thuNhapTinhThue - 5000000) * 0.10;
  } else if (thuNhapTinhThue <= 18000000) {
    thue = 5000000 * 0.05 + 5000000 * 0.10 + (thuNhapTinhThue - 10000000) * 0.15;
  } else if (thuNhapTinhThue <= 32000000) {
    thue = 5000000 * 0.05 + 5000000 * 0.10 + 8000000 * 0.15 + (thuNhapTinhThue - 18000000) * 0.20;
  } else if (thuNhapTinhThue <= 52000000) {
    thue = 5000000 * 0.05 + 5000000 * 0.10 + 8000000 * 0.15 + 14000000 * 0.20 + (thuNhapTinhThue - 32000000) * 0.25;
  } else if (thuNhapTinhThue <= 80000000) {
    thue = 5000000 * 0.05 + 5000000 * 0.10 + 8000000 * 0.15 + 14000000 * 0.20 + 20000000 * 0.25 + (thuNhapTinhThue - 52000000) * 0.30;
  } else {
    thue = 5000000 * 0.05 + 5000000 * 0.10 + 8000000 * 0.15 + 14000000 * 0.20 + 20000000 * 0.25 + 28000000 * 0.30 + (thuNhapTinhThue - 80000000) * 0.35;
  }
  return Math.round(thue);
}

/**
 * Tinh ngay cong chuan trong thang dua vao lich thuc te
 * - So ngay trong thang
 * - Tru di cac ngay Chu Nhat (hoac ca Thu 7 neu lam 5 ngay/tuan)
 * - Tru di cac ngay Le (roi vao ngay lam viec)
 * Tra ve { tongNgay, soNgayNghiTuan, soNgayLe, ngayCongChuan, danhSachNgay }
 */
function tinhLichThang(arg1, arg2, arg3 = 6, arg4 = []) {
  let nam, thang;
  if (arg1 > 100) {
    nam = parseInt(arg1);
    thang = parseInt(arg2);
  } else {
    thang = parseInt(arg1);
    nam = parseInt(arg2);
  }

  const soNgayLamTuan = (arg3 === 5 || arg3 === '5_NGAY') ? 5 : 6;
  const tongNgay = new Date(nam, thang, 0).getDate();

  // Danh sach ngay le trong thang
  const ngayLeSet = new Set();
  if (Array.isArray(arg4)) {
    arg4.forEach(r => {
      const d = r.ngay instanceof Date 
        ? `${r.ngay.getFullYear()}-${String(r.ngay.getMonth() + 1).padStart(2, '0')}-${String(r.ngay.getDate()).padStart(2, '0')}`
        : String(r.ngay).split('T')[0];
      ngayLeSet.add(d);
    });
  }

  let soNgayNghiTuan = 0;
  let soNgayLe = 0;
  const danhSachNgay = [];

  for (let d = 1; d <= tongNgay; d++) {
    const curDate = new Date(nam, thang - 1, d);
    const dayOfWeek = curDate.getDay(); // 0: CN, 6: T7
    const dStr = `${nam}-${String(thang).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const isCN = (dayOfWeek === 0);
    const isT7 = (dayOfWeek === 6);
    const isNghiTuan = isCN || (soNgayLamTuan === 5 && isT7);
    const isLe = ngayLeSet.has(dStr);

    if (isNghiTuan) {
      soNgayNghiTuan++;
    } else if (isLe) {
      soNgayLe++;
    }

    danhSachNgay.push({
      ngay: dStr,
      thu: dayOfWeek,
      laNgayNghiTuan: isNghiTuan,
      laNgayLe: isLe
    });
  }

  const ngayCongChuan = tongNgay - soNgayNghiTuan;
  return {
    tongNgay,
    soNgayNghiTuan,
    soNgayLe,
    soNgayLeTrongLich: soNgayLe,
    ngayCongChuan: Math.max(1, ngayCongChuan),
    danhSachNgay
  };
}

/**
 * Lay danh sach bang luong theo thang/nam
 * Co ap dung quyen han:
 * - Admin, Giamdoc: xem toan bo
 * - Truongphong: chi xem nhan vien trong phong ban cua minh
 * - Nhanvien, ThucTap: chi xem bang luong cua chinh minh
 */
async function layDanhSachBangLuong(thangOrFilter, namOrContext, contextUser = null, options = {}) {
  const db = layDB();
  let thang, nam, ctx, opts;
  if (thangOrFilter && typeof thangOrFilter === 'object') {
    opts = thangOrFilter;
    ctx = namOrContext || contextUser;
    thang = opts.thang;
    nam = opts.nam;
  } else {
    thang = thangOrFilter;
    nam = namOrContext;
    ctx = contextUser;
    opts = options || {};
  }

  const quyen = ctx?.quyen || 'nhanvien';
  const myNvId = ctx?.nhan_vien_id;

  let sql = `
    SELECT bl.*, nv.ho_ten, nv.ma_nhan_vien, nv.so_nguoi_phu_thuoc, pb.ten_phong_ban, pb.id as phong_ban_id, cv.ten_chuc_vu,
           COALESCE(
             NULLIF(bl.so_gio_ot, 0),
             (SELECT SUM(cc.gio_tang_ca) FROM cham_cong cc 
              WHERE cc.nhan_vien_id = bl.nhan_vien_id 
                AND MONTH(cc.ngay) = bl.thang 
                AND YEAR(cc.ngay) = bl.nam),
             0
           ) as so_gio_ot
    FROM bang_luong bl
    JOIN nhan_vien nv ON bl.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE bl.thang = ? AND bl.nam = ?
  `;
  const params = [parseInt(thang), parseInt(nam)];

  // Loc theo quyen
  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sql += ` AND nv.phong_ban_id = ?`;
      params.push(me[0].phong_ban_id);
    }
  } else if ((quyen === 'nhanvien' || quyen === 'thucTap') && myNvId) {
    sql += ` AND bl.nhan_vien_id = ?`;
    params.push(myNvId);
  } else if (opts.phongBanId) {
    sql += ` AND nv.phong_ban_id = ?`;
    params.push(opts.phongBanId);
  }

  // Loc bo sung tu client (search, trangThai)
  if (options.tuKhoa && String(options.tuKhoa).trim()) {
    const kw = `%${String(options.tuKhoa).trim()}%`;
    sql += ` AND (nv.ho_ten LIKE ? OR nv.ma_nhan_vien LIKE ? OR cv.ten_chuc_vu LIKE ? OR pb.ten_phong_ban LIKE ?)`;
    params.push(kw, kw, kw, kw);
  }
  if (options.trangThai && options.trangThai !== 'tatCa') {
    sql += ` AND bl.trang_thai = ?`;
    params.push(options.trangThai);
  }

  // Sap xep
  if (options.sapXep === 'luong_asc') {
    sql += ` ORDER BY bl.tong_luong ASC, nv.ho_ten ASC`;
  } else if (options.sapXep === 'luong_desc') {
    sql += ` ORDER BY bl.tong_luong DESC, nv.ho_ten ASC`;
  } else if (options.sapXep === 'lcb_asc') {
    sql += ` ORDER BY bl.luong_co_ban ASC, nv.ho_ten ASC`;
  } else if (options.sapXep === 'lcb_desc') {
    sql += ` ORDER BY bl.luong_co_ban DESC, nv.ho_ten ASC`;
  } else if (options.sapXep === 'ten_desc') {
    sql += ` ORDER BY nv.ho_ten DESC`;
  } else if (options.sapXep === 'ten_asc') {
    sql += ` ORDER BY nv.ho_ten ASC`;
  } else {
    sql += ` ORDER BY bl.id ASC`;
  }

  const [rows] = await db.execute(sql, params);
  return rows;
}

/**
 * Tinh toan luong cho 1 nhan vien trong thang
 */
async function tinhLuong(nhanVienId, thang, nam, context = null, ghiChu = 'Tính lương định kỳ') {
  try {
    const db = layDB();
    const thangInt = parseInt(thang);
    const namInt = parseInt(nam);

    // 0. Kiểm tra nếu bảng lương của tháng đã bị khóa sổ
    const [sttRows] = await db.execute(`
      SELECT chot_luong FROM trang_thai_thang WHERE thang = ? AND nam = ?
    `, [thangInt, namInt]);
    if (sttRows[0]?.chot_luong === 1) {
      return { ok: false, loi: `Bảng lương tháng ${thangInt}/${namInt} đã bị khóa sổ. Không thể tính toán lại lương khi bảng lương đang khóa!` };
    }

    // 1. Lay thong tin nhan vien
    const [nvRows] = await db.execute(`
      SELECT nv.*, pb.ten_phong_ban, cv.ten_chuc_vu, cv.luong_co_ban as cv_luong_co_ban
      FROM nhan_vien nv
      LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
      LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
      WHERE nv.id = ?
    `, [nhanVienId]);

    if (nvRows.length === 0) {
      return { ok: false, loi: 'Không tìm thấy nhân viên' };
    }
    const nv = nvRows[0];

    // 2. Lay chinh sach cong ty hien hanh
    const { layChinhSachHienTai } = require('./chinhSach');
    const cs = await layChinhSachHienTai();
    const soNgayLamTuan = cs.che_do_lam_viec === '5_NGAY' ? 5 : 6;

    // 3. Tinh ngay cong chuan dua tren lich thuc te
    const [ngayLeRows] = await db.execute(`
      SELECT DATE_FORMAT(ngay, '%Y-%m-%d') as ngay, ten_ngay_le 
      FROM ngay_le 
      WHERE MONTH(ngay) = ? AND YEAR(ngay) = ?
    `, [thangInt, namInt]);
    const lich = tinhLichThang(thangInt, namInt, soNgayLamTuan, ngayLeRows);
    const ngayCongChuan = lich.ngayCongChuan;

    // 4. Lay hop dong lao dong con hieu luc (neu co de lay muc luong thoa thuan)
    const [hdRows] = await db.execute(`
      SELECT luong_thoa_thuan FROM hop_dong
      WHERE nhan_vien_id = ? 
        AND trang_thai = 'dangHieuLuc'
        AND ngay_hieu_luc <= LAST_DAY(CONCAT(?, '-', LPAD(?, 2, '0'), '-01'))
      ORDER BY id DESC LIMIT 1
    `, [nhanVienId, namInt, thangInt]);

    // Luong co ban: Uu tien Hop dong -> Lương nhan vien -> Luong chuc vu -> 0
    let luongCoBan = 0;
    if (hdRows.length > 0 && parseFloat(hdRows[0].luong_thoa_thuan) > 0) {
      luongCoBan = parseFloat(hdRows[0].luong_thoa_thuan);
    } else if (parseFloat(nv.luong_co_ban) > 0) {
      luongCoBan = parseFloat(nv.luong_co_ban);
    } else if (parseFloat(nv.cv_luong_co_ban) > 0) {
      luongCoBan = parseFloat(nv.cv_luong_co_ban);
    }

    // 5. Lay toan bo cham cong trong thang cua nhan vien
    // Dùng DATE_FORMAT(ngay, '%Y-%m-%d') để triệt tiêu 100% lỗi lệch múi giờ UTC+7
    const [ccRows] = await db.execute(`
      SELECT DATE_FORMAT(ngay, '%Y-%m-%d') as ngay, trang_thai, so_gio_lam, gio_tang_ca, gio_vao, gio_ra, can_xac_minh
      FROM cham_cong
      WHERE nhan_vien_id = ? 
        AND MONTH(ngay) = ? 
        AND YEAR(ngay) = ?
    `, [nhanVienId, thangInt, namInt]);

    const ccMap = new Map();
    ccRows.forEach(r => {
      const dStr = String(r.ngay).split('T')[0];
      ccMap.set(dStr, r);
    });

    // 6. Tinh toan chi tiet cong:
    // - soNgayDiLam: diLam, diMuon, veSom (co mat thuc te)
    // - soNgayNghiHuongLuong: nghiPhep (duyet), ngayLe (100% luong theo Luat Lao Dong)
    // - soNgayNghiKhongLuong: khongLuong
    // - soNgayVangKhongPhep: nghi (khong phep) -> bi tru phat
    // - gioOT: gio tang ca theo he so (thuong: 1.5, nghi tuan: 2.0, le: 3.0)
    let soNgayDiLam = 0;
    let soNgayNghiHuongLuong = 0;
    let soNgayNghiKhongLuong = 0;
    let soNgayVangKhongPhep = 0;
    let gioOTNgayThuong = 0;
    let gioOTNgayNghi = 0;
    let gioOTNgayLe = 0;

    const soGioChuanNgay = parseFloat(cs.so_gio_chuan_ngay) || 8.0;

    lich.danhSachNgay.forEach(info => {
      const cc = ccMap.get(info.ngay);
      if (cc) {
        const tt = cc.trang_thai;
        const soGio = parseFloat(cc.so_gio_lam) || 0;
        const otVal = parseFloat(cc.gio_tang_ca) || 0;

        if (tt === 'diLam' || tt === 'diMuon' || tt === 'veSom') {
          // Tinh theo ty le gio lam thuc te / so gio chuan (neu lam nua ngay)
          const cong = Math.min(1.0, soGio / soGioChuanNgay);
          soNgayDiLam += (cong >= 0.9 ? 1.0 : (cong >= 0.4 ? 0.5 : cong));
        } else if (tt === 'nghiPhep' || tt === 'ngayLe') {
          soNgayNghiHuongLuong += 1.0;
        } else if (tt === 'khongLuong') {
          soNgayNghiKhongLuong += 1.0;
        } else if (tt === 'nghi') {
          // Nghi khong phep
          soNgayVangKhongPhep += 1.0;
        }

        // Đọc trực tiếp gio_tang_ca từ bảng cham_cong
        let gioOTNgay = otVal;
        if (gioOTNgay <= 0 && soGio > soGioChuanNgay && !info.laNgayLe && !info.laNgayNghiTuan) {
          gioOTNgay = soGio - soGioChuanNgay;
        }

        if (gioOTNgay > 0) {
          if (info.laNgayLe) {
            gioOTNgayLe += gioOTNgay;
          } else if (info.laNgayNghiTuan) {
            gioOTNgayNghi += gioOTNgay;
          } else {
            gioOTNgayThuong += gioOTNgay;
          }
        }
      } else {
        // Khong co ban ghi cham cong:
        // Neu la ngay le: mac dinh huong 100% luong
        if (info.laNgayLe) {
          soNgayNghiHuongLuong += 1.0;
        }
      }
    });

    // 7. Cong tinh luong tong the
    const congTinhLuong = soNgayDiLam + soNgayNghiHuongLuong;

    // 8. Tinh Luong theo cong thuc chuan:
    // Don gia 1 ngay cong = Luong co ban / Ngay cong chuan
    // Don gia 1 gio = Luong co ban / Ngay cong chuan / soGioChuanNgay
    const donGiaNgay = ngayCongChuan > 0 ? (luongCoBan / ngayCongChuan) : 0;
    const donGiaGio = donGiaNgay / soGioChuanNgay;

    const luongTheoCong = Math.round(donGiaNgay * congTinhLuong);

    // Luong OT = gio * donGiaGio * heSo
    const luongOTThuong = gioOTNgayThuong * donGiaGio * (parseFloat(cs.he_so_ot_ngay_thuong) || 1.5);
    const luongOTNghi = gioOTNgayNghi * donGiaGio * (parseFloat(cs.he_so_ot_ngay_nghi || cs.he_so_ot_nghi_tuan) || 2.0);
    const luongOTLe = gioOTNgayLe * donGiaGio * (parseFloat(cs.he_so_ot_ngay_le) || 3.0);
    const luongOT = Math.round(luongOTThuong + luongOTNghi + luongOTLe);

    // Phu cap (theo chinh sach)
    const phuCap = parseFloat(cs.phu_cap_mac_dinh) || 0;

    // Thuong chuyen can: neu di lam du cong chuan va khong nghi khong phep
    let thuongChuyenCan = 0;
    if (congTinhLuong >= ngayCongChuan && soNgayVangKhongPhep === 0) {
      thuongChuyenCan = parseFloat(cs.thuong_chuyen_can) || 0;
    }

    // Phat vao vi pham: nghi khong phep * muc phat
    const phatVangMat = soNgayVangKhongPhep * (parseFloat(cs.phat_nghi_khong_phep || cs.muc_phat_nghi_khong_phep) || 0);

    // Tong thu nhap (chua tru thue/bao hiem)
    const tongThuNhap = luongTheoCong + phuCap + thuongChuyenCan + luongOT;

    // 9. Khau tru Bao Hiem (tinh tren Luong Co Ban):
    const bhxh = Math.round(luongCoBan * ((parseFloat(cs.ty_le_bhxh_nv || cs.ty_le_bhxh) || 8.0) / 100));
    const bhyt = Math.round(luongCoBan * ((parseFloat(cs.ty_le_bhyt_nv || cs.ty_le_bhyt) || 1.5) / 100));
    const bhtn = Math.round(luongCoBan * ((parseFloat(cs.ty_le_bhtn_nv || cs.ty_le_bhtn) || 1.0) / 100));
    const tongBaoHiem = bhxh + bhyt + bhtn;

    // 10. Tinh Thue TNCN:
    // Theo luat: Phan tien luong OT vuot muc (0.5x gio thuong, 1.0x gio nghi, 2.0x gio le) duoc mien thue TNCN
    const luongOTChiuThue = Math.round((gioOTNgayThuong + gioOTNgayNghi + gioOTNgayLe) * donGiaGio);
    const thuNhapChiuThue = (tongThuNhap - (luongOT - luongOTChiuThue));

    const soNguoiPhuThuoc = parseInt(nv.so_nguoi_phu_thuoc) || 0;
    const giamTruGiaCanh = (parseFloat(cs.giam_tru_ban_than) || 11000000) + 
                          (soNguoiPhuThuoc * (parseFloat(cs.giam_tru_phu_thuoc) || 4400000));

    const thuNhapTinhThue = Math.max(0, thuNhapChiuThue - tongBaoHiem - giamTruGiaCanh);
    const thueTNCN = tinhThueTNCN(thuNhapTinhThue);

    // Tong khau tru = Bao hiem + Thue TNCN + Phat vi pham
    const tongKhauTru = tongBaoHiem + thueTNCN + phatVangMat;

    // Thuc linh = Tong thu nhap - Tong khau tru
    const tongLuong = Math.max(0, tongThuNhap - tongKhauTru);

    // 11. Kiem tra lan tinh luong trong thang (neu da tinh truoc do -> tang lan_tinh)
    const [existingRows] = await db.execute(`
      SELECT id, lan_tinh, trang_thai FROM bang_luong 
      WHERE nhan_vien_id = ? AND thang = ? AND nam = ?
    `, [nhanVienId, thangInt, namInt]);

    let lanTinh = 1;
    let bangLuongId = null;

    if (existingRows.length > 0) {
      // Neu da khoa so hoac da thanh toan -> Bao loi khong the tinh lai
      if (existingRows[0].trang_thai === 'daThanhToan') {
        return { ok: false, loi: `Bảng lương của nhân viên này tháng ${thangInt}/${namInt} đã ở trạng thái ĐÃ THANH TOÁN, không thể tính lại.` };
      }
      lanTinh = (existingRows[0].lan_tinh || 1) + 1;
      bangLuongId = existingRows[0].id;
    }

    // 12. Luu vao CSDL (bang_luong va lich_su_tinh_luong)
    const tongGioOT = parseFloat((gioOTNgayThuong + gioOTNgayNghi + gioOTNgayLe).toFixed(2));
    
    if (bangLuongId) {
      await db.execute(`
        UPDATE bang_luong SET
          luong_co_ban = ?, ngay_cong_chuan = ?, so_ngay_lam = ?,
          so_ngay_nghi = ?,
          so_ngay_nghi_huong_luong = ?, so_ngay_nghi_khong_luong = ?,
          cong_tinh_luong = ?, luong_theo_cong = ?, phu_cap = ?,
          thuong_chuyen_can = ?, luong_ot = ?, so_gio_ot = ?, thuong = 0,
          bhxh_nv = ?, bhyt_nv = ?, bhtn_nv = ?,
          thue_tncn = ?, khau_tru = ?, tong_khau_tru = ?,
          tong_thu_nhap = ?, tong_luong = ?, lan_tinh = ?,
          trang_thai = 'choThanhToan'
        WHERE id = ?
      `, [
        luongCoBan, ngayCongChuan, soNgayDiLam,
        soNgayVangKhongPhep,
        soNgayNghiHuongLuong, soNgayNghiKhongLuong,
        congTinhLuong, luongTheoCong, phuCap,
        thuongChuyenCan, luongOT, tongGioOT,
        bhxh, bhyt, bhtn,
        thueTNCN, phatVangMat, tongKhauTru,
        tongThuNhap, tongLuong, lanTinh,
        bangLuongId
      ]);
    } else {
      const [insertRes] = await db.execute(`
        INSERT INTO bang_luong (
          nhan_vien_id, thang, nam, luong_co_ban, ngay_cong_chuan,
          so_ngay_lam, so_ngay_nghi,
          so_ngay_nghi_huong_luong, so_ngay_nghi_khong_luong,
          cong_tinh_luong, luong_theo_cong, phu_cap, thuong_chuyen_can,
          luong_ot, so_gio_ot, thuong, bhxh_nv, bhyt_nv, bhtn_nv,
          thue_tncn, khau_tru, tong_khau_tru, tong_thu_nhap, tong_luong,
          lan_tinh, trang_thai
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?,
          ?, ?,
          ?, ?, ?, ?,
          ?, ?, 0, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, 'choThanhToan'
        )
      `, [
        nhanVienId, thangInt, namInt, luongCoBan, ngayCongChuan,
        soNgayDiLam, soNgayVangKhongPhep,
        soNgayNghiHuongLuong, soNgayNghiKhongLuong,
        congTinhLuong, luongTheoCong, phuCap, thuongChuyenCan,
        luongOT, tongGioOT, bhxh, bhyt, bhtn,
        thueTNCN, phatVangMat, tongKhauTru, tongThuNhap, tongLuong,
        lanTinh
      ]);
      bangLuongId = insertRes.insertId;
    }

    // 13. Luu snapshot chi tiet vao lich_su_tinh_luong
    await db.execute(`
      INSERT INTO lich_su_tinh_luong (
        bang_luong_id, nhan_vien_id, thang, nam, lan_tinh,
        cong_chuan, cong_thuc_te, cong_huong_luong, cong_tinh_luong,
        luong_co_ban, luong_theo_cong, phu_cap, thuong_chuyen_can, thuong_khac,
        luong_ot, so_gio_ot, tong_thu_nhap, bhxh_nv, bhyt_nv, bhtn_nv, thue_tncn,
        khau_tru_khac, tong_khau_tru, thuc_linh, nguoi_tinh, ly_do_tinh_lai
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      bangLuongId, nhanVienId, thangInt, namInt, lanTinh,
      ngayCongChuan, soNgayDiLam, soNgayNghiHuongLuong, congTinhLuong,
      luongCoBan, luongTheoCong, phuCap, thuongChuyenCan, 0,
      luongOT, tongGioOT, tongThuNhap, bhxh, bhyt, bhtn, thueTNCN,
      phatVangMat, tongKhauTru, tongLuong, context?.ten_dang_nhap || 'Admin Hệ Thống', ghiChu
    ]);

    await ghiLog(context, 'Tính lương', 'Bảng lương', `Tính lương tháng ${thangInt}/${namInt} cho ${nv.ho_ten} (${nv.ma_nhan_vien}) - Lần ${lanTinh}: Thực lĩnh ${tongLuong.toLocaleString('vi-VN')} đ`);

    const chiTietKq = {
      hoTen: nv.ho_ten,
      maNV: nv.ma_nhan_vien,
      luongCoBan,
      ngayCongChuan,
      congTinhLuong,
      luongTheoCong,
      phuCap,
      thuongChuyenCan,
      luongOT,
      tongGioOT,
      tongThuNhap,
      tongBaoHiem,
      thueTNCN,
      tongKhauTru,
      tongLuong
    };

    return {
      ok: true,
      bangLuongId,
      lanTinh,
      chiTiet: chiTietKq,
      data: {
        bangLuongId,
        lanTinh,
        thucLinh: tongLuong,
        ...chiTietKq
      }
    };
  } catch (err) {
    console.error('[BangLuong] Loi tinh luong:', err.message || err);
    return { ok: false, loi: err.message };
  }
}

/**
 * Tinh luong hang loat cho toan bo cong ty hoac theo phong ban
 */
async function tinhLuongHangLoat(thang, nam, phongBanId = null, context = null) {
  try {
    if (phongBanId && typeof phongBanId === 'object' && !context) {
      context = phongBanId;
      phongBanId = null;
    }
    const db = layDB();
    const thangInt = parseInt(thang);
    const namInt = parseInt(nam);

    // Kiem tra chot cong & chot luong truoc khi tinh luong
    const [sttRows] = await db.execute(`
      SELECT chot_cong, chot_luong FROM trang_thai_thang WHERE thang = ? AND nam = ?
    `, [thangInt, namInt]);
    const daChotCong = sttRows[0]?.chot_cong === 1;
    const daChotLuong = sttRows[0]?.chot_luong === 1;

    // Ràng buộc: Khi khóa bảng lương thì không thể tính lương tự động được
    if (daChotLuong) {
      return {
        ok: false,
        loi: `Bảng lương tháng ${thangInt}/${namInt} đã bị khóa sổ. Không thể tính lương tự động khi bảng lương đang khóa! Vui lòng mở khóa sổ bảng lương trước nếu muốn tính lại.`
      };
    }

    // Ràng buộc: Bắt buộc phải chốt công trước khi tính lương
    if (!daChotCong) {
      return {
        ok: false,
        loi: `Tháng ${thangInt}/${namInt} chưa được khóa biểu công. Bắt buộc phải chốt công trước khi tính lương!`
      };
    }

    // Lay danh sach nhan vien can tinh luong
    let sql = `SELECT id, ho_ten, ma_nhan_vien FROM nhan_vien WHERE trang_thai = 'dangLam'`;
    const params = [];
    if (phongBanId) {
      sql += ` AND phong_ban_id = ?`;
      params.push(phongBanId);
    }
    const [nvList] = await db.execute(sql, params);

    if (nvList.length === 0) {
      return { ok: false, loi: 'Không có nhân viên nào thỏa mãn điều kiện để tính lương.' };
    }

    let thanhCong = 0;
    let thatBai = 0;
    const danhSachLoi = [];

    for (const nv of nvList) {
      const kq = await tinhLuong(nv.id, thangInt, namInt, context, 'Tính lương tự động hàng loạt');
      if (kq.ok) {
        thanhCong++;
      } else {
        thatBai++;
        danhSachLoi.push(`${nv.ho_ten} (${nv.ma_nhan_vien}): ${kq.loi}`);
      }
    }

    await ghiLog(context, 'Tính lương hàng loạt', 'Bảng lương', `Tính lương tháng ${thangInt}/${namInt}: Thành công ${thanhCong}, Thất bại ${thatBai}`);

    return {
      ok: true,
      tongSo: nvList.length,
      thanhCong,
      thatBai,
      danhSachLoi
    };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Lay chi tiet 1 bang luong (kem snapshot lich su neu co)
 */
async function layChiTietBangLuong(id, contextUser = null) {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT bl.*, nv.ho_ten, nv.ma_nhan_vien, nv.so_nguoi_phu_thuoc, nv.so_tai_khoan, nv.ngan_hang,
           pb.ten_phong_ban, pb.id as phong_ban_id, cv.ten_chuc_vu,
           COALESCE(
             NULLIF(bl.so_gio_ot, 0),
             (SELECT SUM(cc.gio_tang_ca) FROM cham_cong cc 
              WHERE cc.nhan_vien_id = bl.nhan_vien_id 
                AND MONTH(cc.ngay) = bl.thang 
                AND YEAR(cc.ngay) = bl.nam),
             0
           ) as so_gio_ot
    FROM bang_luong bl
    JOIN nhan_vien nv ON bl.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE bl.id = ?
  `, [id]);

  if (rows.length === 0) return null;
  const bl = rows[0];

  // Kiem tra quyen truy cap
  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id !== bl.phong_ban_id) {
      return null; // Khong cung phong ban
    }
  } else if ((quyen === 'nhanvien' || quyen === 'thucTap') && myNvId) {
    if (bl.nhan_vien_id !== myNvId) {
      return null; // Khong phai bang luong cua minh
    }
  }

  // Lay lich su cac lan tinh cua bang luong nay
  const [lichSu] = await db.execute(`
    SELECT ls.*
    FROM lich_su_tinh_luong ls
    WHERE ls.bang_luong_id = ?
    ORDER BY ls.lan_tinh DESC
  `, [id]);

  bl.lich_su = lichSu;
  return bl;
}

/**
 * Lay lich su tinh toan cua 1 bang luong
 */
async function layLichSuTinhLuong(bangLuongId) {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT ls.*
    FROM lich_su_tinh_luong ls
    WHERE ls.bang_luong_id = ?
    ORDER BY ls.lan_tinh DESC
  `, [bangLuongId]);
  return rows;
}

/**
 * Chot so / Khoa bang luong ca thang (Thanh toan toan bo)
 * Quy định: Chỉ cho phép khóa sổ lương trong 3 ngày đầu (1-3) hàng tháng.
 */
async function chotLuongHangLoat(thang, nam, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền khóa sổ lương. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }

    const thangInt = parseInt(thang);
    const namInt = parseInt(nam);

    // Ràng buộc thời gian: Chỉ cho phép khóa sổ lương trong 3 ngày đầu (1-3) hàng tháng
    if (!context?.boQuaKiemTraNgay) {
      const now = new Date();
      const ngayHT = now.getDate();
      const thangHT = now.getMonth() + 1;
      const namHT = now.getFullYear();

      if (ngayHT < 1 || ngayHT > 3) {
        const pad2 = n => String(n).padStart(2, '0');
        return {
          ok: false,
          loi: `Quy định: Chỉ cho phép khóa sổ lương / thanh toán lương trong 3 ngày đầu (từ ngày 01 đến ngày 03) hàng tháng. Hôm nay là ngày ${pad2(ngayHT)}/${pad2(thangHT)}/${namHT}, không nằm trong khoảng thời gian cho phép.`
        };
      }
    }

    const db = layDB();

    // 1. Cap nhat trang thai toan bo bang luong thang ve 'daThanhToan'
    const [result] = await db.execute(`
      UPDATE bang_luong SET trang_thai = 'daThanhToan'
      WHERE thang = ? AND nam = ?
    `, [thangInt, namInt]);

    // 2. Danh dau khoa so trong trang_thai_thang
    await db.execute(`
      INSERT INTO trang_thai_thang (thang, nam, chot_luong)
      VALUES (?, ?, 1)
      ON DUPLICATE KEY UPDATE chot_luong = 1
    `, [thangInt, namInt]);

    await ghiLog(context, 'Khóa sổ lương', 'Bảng lương', `Khóa sổ và thanh toán lương tháng ${thangInt}/${namInt} cho ${result.affectedRows} nhân viên`);

    return { ok: true, soBanGhi: result.affectedRows };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Mo khoa so bang luong ca thang (cho phep dieu chinh/tinh lai)
 * Quy định: Chỉ cho phép mở khóa sổ lương trong 3 ngày đầu (1-3) hàng tháng.
 */
async function moKhoaLuongHangLoat(thang, nam, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền mở khóa lương. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }

    const thangInt = parseInt(thang);
    const namInt = parseInt(nam);

    // Ràng buộc thời gian: Chỉ cho phép mở khóa sổ lương trong 3 ngày đầu (1-3) hàng tháng
    if (!context?.boQuaKiemTraNgay) {
      const now = new Date();
      const ngayHT = now.getDate();
      const thangHT = now.getMonth() + 1;
      const namHT = now.getFullYear();

      if (ngayHT < 1 || ngayHT > 3) {
        const pad2 = n => String(n).padStart(2, '0');
        return {
          ok: false,
          loi: `Quy định: Chỉ cho phép mở khóa sổ lương trong 3 ngày đầu (từ ngày 01 đến ngày 03) hàng tháng. Hôm nay là ngày ${pad2(ngayHT)}/${pad2(thangHT)}/${namHT}, không nằm trong khoảng thời gian cho phép.`
        };
      }
    }

    const db = layDB();
    const [result] = await db.execute(`
      UPDATE bang_luong SET trang_thai = 'choThanhToan'
      WHERE thang = ? AND nam = ?
    `, [thangInt, namInt]);

    await db.execute(`
      INSERT INTO trang_thai_thang (thang, nam, chot_luong)
      VALUES (?, ?, 0)
      ON DUPLICATE KEY UPDATE chot_luong = 0
    `, [thangInt, namInt]);

    await ghiLog(context, 'Mở khóa lương', 'Bảng lương', `Mở khóa bảng lương tháng ${thangInt}/${namInt} cho ${result.affectedRows} nhân viên`);

    return { ok: true, soBanGhi: result.affectedRows };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Lay danh sach cac ky du lieu (thang/nam) da co trong he thong
 */
async function layKyDuLieu() {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT DISTINCT thang, nam, 
      (SELECT chot_cong FROM trang_thai_thang ttt WHERE ttt.thang = bl.thang AND ttt.nam = bl.nam) as chot_cong,
      (SELECT chot_luong FROM trang_thai_thang ttt WHERE ttt.thang = bl.thang AND ttt.nam = bl.nam) as chot_luong
    FROM bang_luong bl
    ORDER BY nam DESC, thang DESC
  `);
  return rows;
}

/**
 * Luu / Cap nhat mot dong bang luong
 */
async function luuBangLuong(id, data, context) {
  try {
    // Guard: Chi admin moi duoc sua bang luong
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền chỉnh sửa bảng lương. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }
    const db = layDB();
    // Guard chan luong/thuong/phu cap am
    const luongCB = Math.max(0, parseFloat(data.luong_co_ban) || 0);
    const phuCap = Math.max(0, parseFloat(data.phu_cap) || 0);
    const thuong = Math.max(0, parseFloat(data.thuong) || 0);
    const thuongCC = Math.max(0, parseFloat(data.thuong_chuyen_can) || 0);
    const luongOT = Math.max(0, parseFloat(data.luong_ot) || 0);
    const khauTru = Math.max(0, parseFloat(data.khau_tru) || 0);

    const [rows] = await db.execute('SELECT * FROM bang_luong WHERE id = ?', [id]);
    if (rows.length === 0) return { ok: false, loi: 'Không tìm thấy bản ghi lương' };

    const bl = rows[0];

    // Ràng buộc: Khi tháng đã chốt sổ lương thì không được phép chỉnh sửa
    const [sttRows] = await db.execute(
      `SELECT chot_luong FROM trang_thai_thang WHERE thang = ? AND nam = ?`,
      [bl.thang, bl.nam]
    );
    if (sttRows[0]?.chot_luong === 1) {
      return { ok: false, loi: `Bảng lương tháng ${bl.thang}/${bl.nam} đã bị khóa sổ. Không thể điều chỉnh dữ liệu lương khi đã chốt sổ!` };
    }

    const tongThuNhap = luongCB + phuCap + thuong + thuongCC + luongOT;
    const tongKhauTru = (parseFloat(bl.bhxh_nv) || 0) + (parseFloat(bl.bhyt_nv) || 0) + (parseFloat(bl.bhtn_nv) || 0) + (parseFloat(bl.thue_tncn) || 0) + khauTru;
    const tongLuong = Math.max(0, tongThuNhap - tongKhauTru);

    await db.execute(`
      UPDATE bang_luong SET
        luong_co_ban = ?, phu_cap = ?, thuong = ?, thuong_chuyen_can = ?,
        luong_ot = ?, khau_tru = ?, tong_thu_nhap = ?, tong_khau_tru = ?,
        tong_luong = ?
      WHERE id = ?
    `, [luongCB, phuCap, thuong, thuongCC, luongOT, khauTru, tongThuNhap, tongKhauTru, tongLuong, id]);

    await ghiLog(context, 'Cập nhật bảng lương', 'Bảng lương', `Điều chỉnh bảng lương ID: ${id}`, id);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Cap nhat trang thai thanh toan cua 1 ban ghi luong
 */
async function capNhatTrangThaiLuong(id, trangThai, context) {
  try {
    // Guard: Chi admin moi duoc cap nhat trang thai thanh toan
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền thay đổi trạng thái lương. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }
    const db = layDB();
    const [rows] = await db.execute('SELECT thang, nam FROM bang_luong WHERE id = ?', [id]);
    if (rows.length === 0) return { ok: false, loi: 'Không tìm thấy bản ghi lương' };
    const bl = rows[0];

    // Ràng buộc: Nếu bảng lương tháng đã bị khóa sổ thì không thể thay đổi trạng thái chi trả riêng lẻ
    const [sttRows] = await db.execute(
      `SELECT chot_luong FROM trang_thai_thang WHERE thang = ? AND nam = ?`,
      [bl.thang, bl.nam]
    );
    if (sttRows[0]?.chot_luong === 1 && trangThai !== 'daThanhToan') {
      return { ok: false, loi: `Bảng lương tháng ${bl.thang}/${bl.nam} đã bị khóa sổ. Không thể thay đổi trạng thái chi trả khi đang khóa sổ! Vui lòng mở khóa sổ bảng lương trước.` };
    }

    await db.execute('UPDATE bang_luong SET trang_thai = ? WHERE id = ?', [trangThai, id]);
    const tenHanhDong = trangThai === 'daThanhToan' ? 'Thanh toán lương' : 'Cập nhật trạng thái lương';
    const moTa = trangThai === 'daThanhToan' 
      ? `Xác nhận thanh toán lương cho bản ghi ID: ${id}` 
      : `Thay đổi trạng thái lương ID: ${id} thành ${trangThai}`;
    await ghiLog(context, tenHanhDong, 'Bảng lương', moTa, id);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Xoa bảng lương
 */
async function xoaBangLuong(id, context) {
  try {
    // Guard: Chi admin moi duoc xoa ban ghi luong
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Bạn không có quyền xóa bản ghi lương. Chỉ Quản trị viên mới được phép thực hiện thao tác này.' };
    }
    const db = layDB();
    const [rows] = await db.execute('SELECT thang, nam FROM bang_luong WHERE id = ?', [id]);
    if (rows.length === 0) return { ok: false, loi: 'Không tìm thấy bản ghi lương' };
    const bl = rows[0];

    // Ràng buộc: Nếu bảng lương tháng đã bị khóa sổ thì không thể xóa bản ghi
    const [sttRows] = await db.execute(
      `SELECT chot_luong FROM trang_thai_thang WHERE thang = ? AND nam = ?`,
      [bl.thang, bl.nam]
    );
    if (sttRows[0]?.chot_luong === 1) {
      return { ok: false, loi: `Bảng lương tháng ${bl.thang}/${bl.nam} đã bị khóa sổ. Không thể xóa bản ghi lương khi đã chốt sổ!` };
    }

    await db.execute('DELETE FROM bang_luong WHERE id = ?', [id]);
    await ghiLog(context, 'Xóa bản ghi lương', 'Bảng lương', `Xóa bản ghi lương ID: ${id}`, id);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Bao cao tong hop
 */
async function baoCaoLuongTheoThang(thangOrFilter, namOrContext, contextUser = null) {
  const db = layDB();
  let thang, nam, ctx;
  if (thangOrFilter && typeof thangOrFilter === 'object') {
    thang = thangOrFilter.thang;
    nam = thangOrFilter.nam;
    ctx = namOrContext || contextUser;
  } else {
    thang = thangOrFilter;
    nam = namOrContext;
    ctx = contextUser;
  }

  const quyen = ctx?.quyen || 'nhanvien';
  const myNvId = ctx?.nhan_vien_id;

  let sql = `
    SELECT
      COUNT(bl.id) as tong_nhan_vien,
      SUM(bl.luong_co_ban) as tong_lcb,
      SUM(bl.phu_cap) as tong_pc,
      SUM(bl.thuong) as tong_thuong,
      SUM(bl.thuong_chuyen_can) as tong_thuong_chuyen_can,
      SUM(bl.luong_ot) as tong_luong_ot,
      SUM(bl.tong_thu_nhap) as tong_thu_nhap,
      SUM(bl.bhxh_nv + bl.bhyt_nv + bl.bhtn_nv) as tong_bao_hiem,
      SUM(bl.thue_tncn) as tong_thue_tncn,
      SUM(bl.khau_tru) as tong_khau_tru,
      SUM(bl.tong_luong) as tong_chi_luong,
      AVG(bl.tong_luong) as luong_trung_binh,
      MAX(bl.tong_luong) as luong_cao_nhat,
      MIN(bl.tong_luong) as luong_thap_nhat
    FROM bang_luong bl
    JOIN nhan_vien nv ON bl.nhan_vien_id = nv.id
    WHERE bl.thang = ? AND bl.nam = ?
  `;
  const params = [parseInt(thang), parseInt(nam)];

  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT phong_ban_id FROM nhan_vien WHERE id = ?', [myNvId]);
    if (me[0]?.phong_ban_id) {
      sql += ` AND nv.phong_ban_id = ?`;
      params.push(me[0].phong_ban_id);
    }
  } else if ((quyen === 'nhanvien' || quyen === 'thucTap') && myNvId) {
    sql += ` AND bl.nhan_vien_id = ?`;
    params.push(myNvId);
  }

  const [rows] = await db.execute(sql, params);
  return rows[0];
}

/**
 * Tự động tính lại các bảng lương đang ở trạng thái 'choThanhToan' theo chính sách mới
 */
async function tinhLaiBangLuongChoThanhToan(context) {
  try {
    const db = layDB();
    const [rows] = await db.execute(`
      SELECT bl.id, bl.nhan_vien_id, bl.thang, bl.nam
      FROM bang_luong bl
      LEFT JOIN trang_thai_thang ttt ON bl.thang = ttt.thang AND bl.nam = ttt.nam
      WHERE bl.trang_thai = 'choThanhToan'
        AND (ttt.chot_luong IS NULL OR ttt.chot_luong = 0)
    `);
    let count = 0;
    const ctx = context || { quyen: 'admin', ho_ten: 'Hệ thống tự động' };
    for (const r of rows) {
      const kq = await tinhLuong(r.nhan_vien_id, r.thang, r.nam, ctx, 'Tự động tính lại theo chính sách công ty mới');
      if (kq.ok) count++;
    }
    return count;
  } catch (err) {
    console.error('[BangLuong] Loi tinh lai bang luong cho thanh toan:', err.message || err);
    return 0;
  }
}

module.exports = {
  layDanhSachBangLuong,
  layChiTietBangLuong,
  layLichSuTinhLuong,
  baoCaoLuongTheoThang,
  tinhLuong,
  tinhLuongHangLoat,
  layKyDuLieu,
  chotLuongHangLoat,
  moKhoaLuongHangLoat,
  luuBangLuong,
  capNhatTrangThaiLuong,
  xoaBangLuong,
  tinhThueTNCN,
  tinhLichThang,
  tinhLaiBangLuongChoThanhToan
};
