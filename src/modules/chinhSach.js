/**
 * src/modules/chinhSach.js
 * Quản lý Chính sách làm việc, ngày lễ, phụ cấp, bảo hiểm và thuế TNCN
 */

const { layDB } = require('../database/db');
const { ghiLog } = require('./lichSu');

/**
 * Lấy chính sách làm việc & tiền lương hiện tại đang có hiệu lực
 */
async function layChinhSachHienTai() {
  const db = layDB();
  const [rows] = await db.execute(`
    SELECT * FROM chinh_sach_cong_ty 
    WHERE trang_thai = 1 
    ORDER BY ngay_hieu_luc DESC, id DESC 
    LIMIT 1
  `);
  if (rows[0]) return rows[0];

  // Giá trị dự phòng nếu chưa có trong DB
  return {
    id: 1,
    ma_chinh_sach: 'CHINH_SACH_CHUAN',
    ten_chinh_sach: 'Chính sách làm việc 6 ngày/tuần & Tiền lương tiêu chuẩn',
    che_do_lam_viec: '6_NGAY', // Thứ 2 đến Thứ 7, nghỉ Chủ Nhật
    gio_vao_chuan: '08:00:00',
    gio_ra_chuan: '17:00:00',
    nghi_trua_bat_dau: '12:00:00',
    nghi_trua_ket_thuc: '13:00:00',
    so_gio_chuan_ngay: 8.00,
    he_so_ot_ngay_thuong: 1.50,
    he_so_ot_ngay_nghi: 2.00,
    he_so_ot_ngay_le: 3.00,
    phu_cap_mac_dinh: 1000000.00,
    thuong_chuyen_can: 2000000.00,
    thuong_co_ban: 500000.00,
    so_cong_chuyen_can: 22,
    phat_nghi_khong_phep: 300000.00,
    ty_le_bhxh_nv: 8.00,
    ty_le_bhyt_nv: 1.50,
    ty_le_bhtn_nv: 1.00,
    giam_tru_ban_than: 11000000.00,
    giam_tru_phu_thuoc: 4400000.00,
    ngay_hieu_luc: '2024-01-01',
    trang_thai: 1
  };
}

/**
 * Tự động đồng bộ các thay đổi chính sách sang Chấm công và Bảng lương toàn hệ thống
 */
async function dongBoChinhSachMoiVaoHeThong(chinhSachMoi, context) {
  const db = layDB();
  const homNay = new Date();
  const namHT = homNay.getFullYear();
  const thangHT = homNay.getMonth() + 1;
  const homNayStr = `${namHT}-${String(thangHT).padStart(2, '0')}-${String(homNay.getDate()).padStart(2, '0')}`;

  let soChamCongDongBo = 0;
  let soBangLuongCapNhat = 0;

  // 1. Đồng bộ Chấm công theo chế độ làm việc mới (cho các kỳ chưa chốt công)
  const cheDo = chinhSachMoi.che_do_lam_viec || '6_NGAY';

  if (cheDo === '5_NGAY') {
    // Chuyển sang 5 ngày/tuần: Thứ 7 (DAYOFWEEK = 7) chưa quét vân tay thành 'nghiTuan'
    const [resCC] = await db.execute(`
      UPDATE cham_cong cc
      LEFT JOIN trang_thai_thang ttt ON MONTH(cc.ngay) = ttt.thang AND YEAR(cc.ngay) = ttt.nam
      SET cc.trang_thai = 'nghiTuan', cc.ghi_chu = 'Nghỉ hàng tuần (Thứ 7)'
      WHERE (ttt.chot_cong IS NULL OR ttt.chot_cong = 0)
        AND DAYOFWEEK(cc.ngay) = 7
        AND cc.gio_vao IS NULL AND cc.gio_ra IS NULL
        AND cc.trang_thai IN ('chuaChamCong', 'nghi')
    `);
    soChamCongDongBo = resCC.affectedRows || 0;
  } else {
    // Chuyển sang 6 ngày/tuần: Thứ 7 chưa quét vân tay đang là 'nghiTuan' khôi phục về ngày làm việc
    const [resCC1] = await db.execute(`
      UPDATE cham_cong cc
      LEFT JOIN trang_thai_thang ttt ON MONTH(cc.ngay) = ttt.thang AND YEAR(cc.ngay) = ttt.nam
      SET cc.trang_thai = 'chuaChamCong', cc.ghi_chu = 'Chờ vào ca'
      WHERE (ttt.chot_cong IS NULL OR ttt.chot_cong = 0)
        AND DAYOFWEEK(cc.ngay) = 7
        AND cc.ngay >= ?
        AND cc.gio_vao IS NULL AND cc.gio_ra IS NULL
        AND cc.trang_thai = 'nghiTuan'
        AND (cc.ghi_chu LIKE '%Thứ 7%' OR cc.ghi_chu LIKE '%nghỉ tuần%' OR cc.ghi_chu LIKE '%Nghỉ tuần%')
    `, [homNayStr]);

    const [resCC2] = await db.execute(`
      UPDATE cham_cong cc
      LEFT JOIN trang_thai_thang ttt ON MONTH(cc.ngay) = ttt.thang AND YEAR(cc.ngay) = ttt.nam
      SET cc.trang_thai = 'nghi', cc.ghi_chu = 'Vắng mặt không phép (Chưa chấm công)'
      WHERE (ttt.chot_cong IS NULL OR ttt.chot_cong = 0)
        AND DAYOFWEEK(cc.ngay) = 7
        AND cc.ngay < ?
        AND cc.gio_vao IS NULL AND cc.gio_ra IS NULL
        AND cc.trang_thai = 'nghiTuan'
        AND (cc.ghi_chu LIKE '%Thứ 7%' OR cc.ghi_chu LIKE '%nghỉ tuần%' OR cc.ghi_chu LIKE '%Nghỉ tuần%')
    `, [homNayStr]);

    soChamCongDongBo = (resCC1.affectedRows || 0) + (resCC2.affectedRows || 0);
  }

  // 2. Tu dong tinh lai cac bang luong dang o trang thai 'choThanhToan' trong cac thang chua chot luong
  try {
    const bangLuongModule = require('./bangLuong');
    if (typeof bangLuongModule.tinhLaiBangLuongChoThanhToan === 'function') {
      soBangLuongCapNhat = await bangLuongModule.tinhLaiBangLuongChoThanhToan(context);
    }
  } catch (errBL) {
    console.error('Loi tinh lai bang luong cho thanh toan sau khi doi chinh sach:', errBL.message);
  }

  return { soChamCongDongBo, soBangLuongCapNhat };
}

/**
 * Cập nhật chính sách công ty (Chỉ Admin)
 * Có đầy đủ các ràng buộc logic, nghiệp vụ BLLĐ 2019, và tự động đồng bộ trên toàn hệ thống
 */
async function capNhatChinhSach(data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền cập nhật chính sách công ty.' };
    }

    if (!data) {
      return { ok: false, loi: 'Dữ liệu cấu hình chính sách không hợp lệ.' };
    }

    // 1. Ràng buộc chế độ làm việc
    const cheDo = data.che_do_lam_viec;
    if (!['6_NGAY', '5_NGAY'].includes(cheDo)) {
      return { ok: false, loi: 'Chế độ làm việc không hợp lệ (chỉ chấp nhận 6 ngày/tuần hoặc 5 ngày/tuần).' };
    }

    // 2. Ràng buộc giờ làm việc tiêu chuẩn & giờ nghỉ trưa
    const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
    const gioVao = data.gio_vao_chuan ? String(data.gio_vao_chuan).trim() : '';
    const gioRa = data.gio_ra_chuan ? String(data.gio_ra_chuan).trim() : '';
    const truaDau = data.nghi_trua_bat_dau ? String(data.nghi_trua_bat_dau).trim() : '';
    const truaCuoi = data.nghi_trua_ket_thuc ? String(data.nghi_trua_ket_thuc).trim() : '';

    if (!timeRegex.test(gioVao) || !timeRegex.test(gioRa)) {
      return { ok: false, loi: 'Giờ vào chuẩn và giờ ra chuẩn phải đúng định dạng giờ (HH:mm).' };
    }
    if (!timeRegex.test(truaDau) || !timeRegex.test(truaCuoi)) {
      return { ok: false, loi: 'Giờ bắt đầu và kết thúc nghỉ trưa phải đúng định dạng giờ (HH:mm).' };
    }

    // Đổi ra phút để so sánh chính xác
    const toPhut = (tStr) => {
      const [h, m] = tStr.split(':').map(Number);
      return h * 60 + m;
    };

    const vaoP = toPhut(gioVao);
    const raP = toPhut(gioRa);
    const truaDauP = toPhut(truaDau);
    const truaCuoiP = toPhut(truaCuoi);

    if (vaoP >= raP) {
      return { ok: false, loi: `Giờ vào làm chuẩn (${gioVao.substring(0,5)}) phải sớm hơn giờ tan ca chuẩn (${gioRa.substring(0,5)}).` };
    }
    if (truaDauP >= truaCuoiP) {
      return { ok: false, loi: `Giờ bắt đầu nghỉ trưa (${truaDau.substring(0,5)}) phải sớm hơn giờ kết thúc nghỉ trưa (${truaCuoi.substring(0,5)}).` };
    }
    if (truaDauP < vaoP || truaCuoiP > raP) {
      return { ok: false, loi: `Khung giờ nghỉ trưa (${truaDau.substring(0,5)} - ${truaCuoi.substring(0,5)}) phải nằm trọn trong khoảng giờ làm việc (${gioVao.substring(0,5)} - ${gioRa.substring(0,5)}).` };
    }

    const phutNghiTrua = truaCuoiP - truaDauP;
    const phutLamChuan = (raP - vaoP) - phutNghiTrua;
    const soGioChuan = Math.round((phutLamChuan / 60) * 100) / 100;

    if (soGioChuan < 1.0 || soGioChuan > 12.0) {
      return { ok: false, loi: `Tổng thời gian làm việc chuẩn phải từ 1.0 đến 12.0 giờ/ngày (hiện tại tính ra ${soGioChuan} giờ).` };
    }

    // 3. Ràng buộc Hệ số OT theo Điều 98 Bộ luật Lao động 2019
    const otThuong = parseFloat(data.he_so_ot_ngay_thuong);
    const otNghi = parseFloat(data.he_so_ot_ngay_nghi);
    const otLe = parseFloat(data.he_so_ot_ngay_le);

    if (isNaN(otThuong) || otThuong < 1.5 || otThuong > 5.0) {
      return { ok: false, loi: 'Hệ số OT ngày thường phải từ 1.50 đến 5.00 (tối thiểu 150% theo Điều 98 Bộ luật Lao động).' };
    }
    if (isNaN(otNghi) || otNghi < 2.0 || otNghi > 5.0) {
      return { ok: false, loi: 'Hệ số OT ngày nghỉ tuần phải từ 2.00 đến 5.00 (tối thiểu 200% theo Điều 98 Bộ luật Lao động).' };
    }
    if (isNaN(otLe) || otLe < 3.0 || otLe > 5.0) {
      return { ok: false, loi: 'Hệ số OT ngày lễ, Tết phải từ 3.00 đến 5.00 (tối thiểu 300% theo Điều 98 Bộ luật Lao động).' };
    }
    if (otThuong > otNghi || otNghi > otLe) {
      return { ok: false, loi: 'Hệ số OT phải tăng dần theo mức độ: Ngày thường <= Ngày nghỉ tuần <= Ngày lễ, Tết.' };
    }

    // 4. Ràng buộc Phụ cấp, Thưởng & Phạt (VNĐ)
    const phuCap = parseFloat(data.phu_cap_mac_dinh);
    const thuongCC = parseFloat(data.thuong_chuyen_can);
    const phatNghi = parseFloat(data.phat_nghi_khong_phep);

    if (isNaN(phuCap) || phuCap < 0 || phuCap > 100000000) {
      return { ok: false, loi: 'Mức phụ cấp mặc định không được âm và không vượt quá 100,000,000 VNĐ.' };
    }
    if (isNaN(thuongCC) || thuongCC < 0 || thuongCC > 100000000) {
      return { ok: false, loi: 'Mức thưởng chuyên cần không được âm và không vượt quá 100,000,000 VNĐ.' };
    }
    if (isNaN(phatNghi) || phatNghi < 0 || phatNghi > 50000000) {
      return { ok: false, loi: 'Mức phạt vắng mặt không phép không được âm và không vượt quá 50,000,000 VNĐ/ngày.' };
    }

    // 5. Ràng buộc Tỷ lệ Bảo hiểm & Giảm trừ thuế TNCN
    const bhxh = parseFloat(data.ty_le_bhxh_nv);
    const bhyt = parseFloat(data.ty_le_bhyt_nv);
    const bhtn = parseFloat(data.ty_le_bhtn_nv);
    const gtBanThan = parseFloat(data.giam_tru_ban_than);
    const gtPhuThuoc = parseFloat(data.giam_tru_phu_thuoc);

    if (isNaN(bhxh) || bhxh < 0 || bhxh > 100) return { ok: false, loi: 'Tỷ lệ BHXH NLĐ đóng phải từ 0% đến 100%.' };
    if (isNaN(bhyt) || bhyt < 0 || bhyt > 100) return { ok: false, loi: 'Tỷ lệ BHYT NLĐ đóng phải từ 0% đến 100%.' };
    if (isNaN(bhtn) || bhtn < 0 || bhtn > 100) return { ok: false, loi: 'Tỷ lệ BHTN NLĐ đóng phải từ 0% đến 100%.' };
    if ((bhxh + bhyt + bhtn) > 100) return { ok: false, loi: 'Tổng tỷ lệ bảo hiểm bắt buộc NLĐ đóng không được vượt quá 100%.' };

    if (isNaN(gtBanThan) || gtBanThan < 0) return { ok: false, loi: 'Mức giảm trừ gia cảnh cho bản thân không được âm.' };
    if (isNaN(gtPhuThuoc) || gtPhuThuoc < 0) return { ok: false, loi: 'Mức giảm trừ gia cảnh cho người phụ thuộc không được âm.' };

    // Chuẩn hóa định dạng HH:mm:ss
    const formatTime = (t) => (t.length === 5 ? t + ':00' : t);
    const gioVaoChuan = formatTime(gioVao);
    const gioRaChuan = formatTime(gioRa);
    const truaDauChuan = formatTime(truaDau);
    const truaCuoiChuan = formatTime(truaCuoi);

    const db = layDB();
    const nguoiCapNhat = context.ho_ten || context.ten_dang_nhap || 'Admin';
    const maCS = data.ma_chinh_sach || 'CHINH_SACH_CHUAN';

    await db.execute(`
      INSERT INTO chinh_sach_cong_ty (
        ma_chinh_sach, ten_chinh_sach, che_do_lam_viec,
        gio_vao_chuan, gio_ra_chuan, nghi_trua_bat_dau, nghi_trua_ket_thuc,
        so_gio_chuan_ngay, he_so_ot_ngay_thuong, he_so_ot_ngay_nghi, he_so_ot_ngay_le,
        phu_cap_mac_dinh, thuong_chuyen_can, thuong_co_ban, so_cong_chuyen_can,
        phat_nghi_khong_phep, ty_le_bhxh_nv, ty_le_bhyt_nv, ty_le_bhtn_nv,
        giam_tru_ban_than, giam_tru_phu_thuoc, ngay_hieu_luc, trang_thai, nguoi_cap_nhat
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      ON DUPLICATE KEY UPDATE
        ten_chinh_sach = VALUES(ten_chinh_sach),
        che_do_lam_viec = VALUES(che_do_lam_viec),
        gio_vao_chuan = VALUES(gio_vao_chuan),
        gio_ra_chuan = VALUES(gio_ra_chuan),
        nghi_trua_bat_dau = VALUES(nghi_trua_bat_dau),
        nghi_trua_ket_thuc = VALUES(nghi_trua_ket_thuc),
        so_gio_chuan_ngay = VALUES(so_gio_chuan_ngay),
        he_so_ot_ngay_thuong = VALUES(he_so_ot_ngay_thuong),
        he_so_ot_ngay_nghi = VALUES(he_so_ot_ngay_nghi),
        he_so_ot_ngay_le = VALUES(he_so_ot_ngay_le),
        phu_cap_mac_dinh = VALUES(phu_cap_mac_dinh),
        thuong_chuyen_can = VALUES(thuong_chuyen_can),
        thuong_co_ban = VALUES(thuong_co_ban),
        so_cong_chuyen_can = VALUES(so_cong_chuyen_can),
        phat_nghi_khong_phep = VALUES(phat_nghi_khong_phep),
        ty_le_bhxh_nv = VALUES(ty_le_bhxh_nv),
        ty_le_bhyt_nv = VALUES(ty_le_bhyt_nv),
        ty_le_bhtn_nv = VALUES(ty_le_bhtn_nv),
        giam_tru_ban_than = VALUES(giam_tru_ban_than),
        giam_tru_phu_thuoc = VALUES(giam_tru_phu_thuoc),
        ngay_hieu_luc = VALUES(ngay_hieu_luc),
        nguoi_cap_nhat = VALUES(nguoi_cap_nhat)
    `, [
      maCS,
      data.ten_chinh_sach || `Chính sách làm việc ${cheDo === '5_NGAY' ? '5 ngày/tuần' : '6 ngày/tuần'} & Tiền lương`,
      cheDo,
      gioVaoChuan,
      gioRaChuan,
      truaDauChuan,
      truaCuoiChuan,
      soGioChuan,
      otThuong,
      otNghi,
      otLe,
      phuCap,
      thuongCC,
      parseFloat(data.thuong_co_ban) || 500000,
      parseInt(data.so_cong_chuyen_can) || (cheDo === '5_NGAY' ? 20 : 22),
      phatNghi,
      bhxh,
      bhyt,
      bhtn,
      gtBanThan,
      gtPhuThuoc,
      data.ngay_hieu_luc || new Date().toISOString().split('T')[0],
      nguoiCapNhat
    ]);

    // 6. Tự động đồng bộ ngay lập tức vào Chấm công và Bảng lương toàn hệ thống
    const kqDongBo = await dongBoChinhSachMoiVaoHeThong({
      che_do_lam_viec: cheDo,
      gio_vao_chuan: gioVaoChuan,
      gio_ra_chuan: gioRaChuan,
      so_gio_chuan_ngay: soGioChuan
    }, context);

    await ghiLog(context, 'CẬP NHẬT CHÍNH SÁCH', 'Chính sách', `Cập nhật chính sách công ty: ${maCS} (${cheDo}, chuẩn ${soGioChuan}h/ngày). Đồng bộ: ${kqDongBo.soChamCongDongBo} công nhật, ${kqDongBo.soBangLuongCapNhat} bảng lương.`);

    let thongBao = `Đã cập nhật chính sách công ty thành công (${cheDo === '5_NGAY' ? '5 ngày/tuần' : '6 ngày/tuần'}, chuẩn ${soGioChuan}h/ngày)!`;
    if (kqDongBo.soChamCongDongBo > 0) {
      thongBao += ` Đã tự động cập nhật ${kqDongBo.soChamCongDongBo} bản ghi công nhật.`;
    }
    if (kqDongBo.soBangLuongCapNhat > 0) {
      thongBao += ` Đã tính lại ${kqDongBo.soBangLuongCapNhat} bảng lương chờ thanh toán theo chính sách mới.`;
    }

    return { 
      ok: true, 
      thongBao,
      soChamCongDongBo: kqDongBo.soChamCongDongBo,
      soBangLuongCapNhat: kqDongBo.soBangLuongCapNhat,
      so_gio_chuan_ngay: soGioChuan
    };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

/**
 * Lấy danh sách ngày lễ trong năm
 */
async function layDanhSachNgayLe(nam = null) {
  const db = layDB();
  let sql = `
    SELECT 
      id, 
      DATE_FORMAT(ngay, '%Y-%m-%d') AS ngay, 
      ten_ngay_le, 
      he_so_luong, 
      ghi_chu, 
      ngay_tao,
      (ngay < CURDATE()) AS da_qua
    FROM ngay_le
  `;
  const params = [];
  if (nam) {
    sql += ` WHERE YEAR(ngay) = ?`;
    params.push(parseInt(nam));
  }
  sql += ` ORDER BY ngay ASC`;
  const [rows] = await db.execute(sql, params);
  return rows;
}

/**
 * Thêm ngày lễ mới (Chỉ Admin)
 */
async function themNgayLe(data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền thêm ngày lễ.' };
    }
    if (!data.ngay || !data.ten_ngay_le || !data.ten_ngay_le.trim()) {
      return { ok: false, loi: 'Vui lòng nhập đầy đủ ngày và tên ngày lễ.' };
    }

    const ngayInput = data.ngay.trim();
    const tenNgayLe = data.ten_ngay_le.trim();
    const ghiChu = data.ghi_chu ? data.ghi_chu.trim() : null;

    const db = layDB();

    // Ràng buộc: Không thêm ngày lễ trong quá khứ
    const [chk] = await db.execute(`SELECT (? < CURDATE()) AS da_qua`, [ngayInput]);
    if (chk[0] && chk[0].da_qua) {
      return { ok: false, loi: 'Không thể thêm ngày lễ trong quá khứ. Vui lòng chọn ngày từ hôm nay trở đi.' };
    }

    await db.execute(`
      INSERT INTO ngay_le (ngay, ten_ngay_le, he_so_luong, ghi_chu)
      VALUES (?, ?, ?, ?)
    `, [
      ngayInput,
      tenNgayLe,
      1.00,
      ghiChu
    ]);

    // Tự động đồng bộ sang chấm công nếu ngày lễ rơi vào tháng chưa chốt công
    try {
      const [namL, thangL] = ngayInput.split('-').map(Number);
      const [resStt] = await db.execute(`SELECT chot_cong FROM trang_thai_thang WHERE thang = ? AND nam = ?`, [thangL, namL]);
      if (!resStt.length || resStt[0].chot_cong === 0) {
        await db.execute(`
          UPDATE cham_cong 
          SET trang_thai = 'ngayLe', ghi_chu = ?
          WHERE ngay = ? 
            AND gio_vao IS NULL AND gio_ra IS NULL
            AND trang_thai NOT IN ('nghiPhep', 'khongLuong')
        `, [`Nghỉ lễ: ${tenNgayLe}`, ngayInput]);

        const bangLuongModule = require('./bangLuong');
        if (typeof bangLuongModule.tinhLaiBangLuongChoThanhToan === 'function') {
          await bangLuongModule.tinhLaiBangLuongChoThanhToan(context);
        }
      }
    } catch (eSync) {
      console.error('[CHINH_SACH] Loi dong bo ngay le moi sang cham cong:', eSync.message);
    }

    await ghiLog(context, 'THÊM NGÀY LỄ', 'Chính sách', `Thêm ngày lễ: ${tenNgayLe} (${ngayInput})`);
    return { ok: true };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return { ok: false, loi: `Ngày ${data.ngay} đã được khai báo trong danh mục ngày lễ.` };
    }
    return { ok: false, loi: err.message };
  }
}

/**
 * Chỉnh sửa ngày lễ (Chỉ Admin)
 * Ràng buộc: Không cho phép sửa ngày lễ đã qua trong quá khứ
 */
async function suaNgayLe(id, data, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền chỉnh sửa ngày lễ.' };
    }
    if (!id) {
      return { ok: false, loi: 'Thiếu định danh ngày lễ cần chỉnh sửa.' };
    }
    if (!data.ngay || !data.ten_ngay_le || !data.ten_ngay_le.trim()) {
      return { ok: false, loi: 'Vui lòng nhập đầy đủ ngày và tên ngày lễ.' };
    }

    const ngayMoi = data.ngay.trim();
    const tenMoi = data.ten_ngay_le.trim();
    const ghiChuMoi = data.ghi_chu ? data.ghi_chu.trim() : null;

    const db = layDB();

    // 1. Kiểm tra ngày lễ tồn tại và kiểm tra ràng buộc ngày đã qua
    const [rows] = await db.execute(`
      SELECT id, DATE_FORMAT(ngay, '%Y-%m-%d') AS ngay, ten_ngay_le, (ngay < CURDATE()) AS da_qua
      FROM ngay_le WHERE id = ?
    `, [id]);

    if (!rows.length) {
      return { ok: false, loi: 'Không tìm thấy ngày lễ cần sửa.' };
    }

    const nlHienTai = rows[0];
    if (nlHienTai.da_qua) {
      return { 
        ok: false, 
        loi: `Không thể chỉnh sửa ngày lễ "${nlHienTai.ten_ngay_le}" (${nlHienTai.ngay}) vì ngày này đã qua trong quá khứ và đã được áp dụng tính công/tiền lương.` 
      };
    }

    // 2. Kiểm tra nếu dời ngày lễ về một ngày trong quá khứ
    const [chk] = await db.execute(`SELECT (? < CURDATE()) AS da_qua`, [ngayMoi]);
    if (chk[0] && chk[0].da_qua) {
      return { ok: false, loi: 'Không thể dời ngày lễ về một ngày trong quá khứ.' };
    }

    // 3. Cập nhật dữ liệu
    await db.execute(`
      UPDATE ngay_le 
      SET ngay = ?, ten_ngay_le = ?, ghi_chu = ?
      WHERE id = ?
    `, [ngayMoi, tenMoi, ghiChuMoi, id]);

    await ghiLog(
      context, 
      'SỬA NGÀY LỄ', 
      'Chính sách', 
      `Cập nhật ngày lễ ID ${id}: "${tenMoi}" (${ngayMoi})`
    );
    return { ok: true };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return { ok: false, loi: `Ngày ${data.ngay} đã trùng với một ngày lễ khác trong hệ thống.` };
    }
    return { ok: false, loi: err.message };
  }
}

/**
 * Xóa ngày lễ (Chỉ Admin)
 * Ràng buộc: Không cho phép xóa ngày lễ đã qua trong quá khứ
 */
async function xoaNgayLe(id, context) {
  try {
    if (!context || context.quyen !== 'admin') {
      return { ok: false, loi: 'Chỉ Quản trị viên mới có quyền xóa ngày lễ.' };
    }
    if (!id) {
      return { ok: false, loi: 'Thiếu định danh ngày lễ cần xóa.' };
    }

    const db = layDB();

    // 1. Kiểm tra ngày lễ tồn tại và kiểm tra ràng buộc ngày đã qua
    const [rows] = await db.execute(`
      SELECT id, DATE_FORMAT(ngay, '%Y-%m-%d') AS ngay, ten_ngay_le, (ngay < CURDATE()) AS da_qua
      FROM ngay_le WHERE id = ?
    `, [id]);

    if (!rows.length) {
      return { ok: false, loi: 'Không tìm thấy ngày lễ cần xóa.' };
    }

    const nl = rows[0];
    if (nl.da_qua) {
      return { 
        ok: false, 
        loi: `Không thể xóa ngày lễ "${nl.ten_ngay_le}" (${nl.ngay}) vì ngày này đã qua trong quá khứ và đã được áp dụng tính công/tiền lương.` 
      };
    }

    await db.execute(`DELETE FROM ngay_le WHERE id = ?`, [id]);

    // Tự động hoàn trả công nhật về ngày làm việc nếu ngày lễ nằm trong tháng chưa chốt công
    try {
      const [namL, thangL] = nl.ngay.split('-').map(Number);
      const [resStt] = await db.execute(`SELECT chot_cong FROM trang_thai_thang WHERE thang = ? AND nam = ?`, [thangL, namL]);
      if (!resStt.length || resStt[0].chot_cong === 0) {
        await db.execute(`
          UPDATE cham_cong 
          SET trang_thai = 'chuaChamCong', ghi_chu = 'Chờ vào ca'
          WHERE ngay = ? 
            AND trang_thai = 'ngayLe'
            AND gio_vao IS NULL AND gio_ra IS NULL
        `, [nl.ngay]);

        const bangLuongModule = require('./bangLuong');
        if (typeof bangLuongModule.tinhLaiBangLuongChoThanhToan === 'function') {
          await bangLuongModule.tinhLaiBangLuongChoThanhToan(context);
        }
      }
    } catch (eSync) {
      console.error('[CHINH_SACH] Loi hoan tra cham cong sau khi xoa ngay le:', eSync.message);
    }

    await ghiLog(context, 'XÓA NGÀY LỄ', 'Chính sách', `Xóa ngày lễ ID: ${id} - "${nl.ten_ngay_le}" (${nl.ngay})`);
    return { ok: true };
  } catch (err) {
    return { ok: false, loi: err.message };
  }
}

module.exports = {
  layChinhSachHienTai,
  capNhatChinhSach,
  layDanhSachNgayLe,
  themNgayLe,
  suaNgayLe,
  xoaNgayLe
};
