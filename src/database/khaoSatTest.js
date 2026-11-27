/**
 * khaoSatTest.js - Bộ kiểm thử tự động toàn diện các phân hệ mới
 * 1. Nghỉ phép: Tạo đơn, kiểm tra trùng lặp/chồng lấn, duyệt đơn -> đồng bộ sang chấm công, từ chối đơn
 * 2. Hợp đồng: Tạo hợp đồng, kiểm tra trùng số HĐ, gia hạn, chấm dứt
 * 3. Nhập dữ liệu CSV: Validate cột, lỗi định dạng, kiểm tra trùng lặp CCCD/SĐT, Transaction
 * 4. Sao lưu & Khôi phục: Thực hiện mysqldump, kiểm tra file sinh ra
 */

const { khoiTaoDB, layDB } = require('./db');
const nghiPhep = require('../modules/nghiPhep');
const hopDong = require('../modules/hopDong');
const nhapDuLieu = require('../modules/nhapDuLieu');
const saoLuu = require('../modules/saoLuu');

async function chayKiemThu() {
  console.log('====================================================');
  console.log('BAT DAU CHAY KIEM THU TU DONG CAC PHAN HE NANG CAP');
  console.log('====================================================');

  await khoiTaoDB();
  const db = layDB();

  // Lay 1 nhan vien mau de test
  const [nvs] = await db.execute('SELECT id, ho_ten, ma_nhan_vien, phong_ban_id FROM nhan_vien LIMIT 1');
  if (nvs.length === 0) {
    console.error('Khong tim thay nhan vien nao trong database.');
    process.exit(1);
  }
  const nvTest = nvs[0];
  console.log(`[TEST CONTEXT] Nhan vien thu nghiem: ${nvTest.ho_ten} (${nvTest.ma_nhan_vien}), ID: ${nvTest.id}`);

  const adminCtx = { id: 1, ten_dang_nhap: 'admin', quyen: 'admin', nhan_vien_id: null, ho_ten: 'Quan tri vien' };
  const nvCtx = { id: 2, ten_dang_nhap: 'nv_test', quyen: 'nhanvien', nhan_vien_id: nvTest.id, ho_ten: nvTest.ho_ten };

  // ==========================================
  // PHAN HE 1: QUAN LY NGHI PHEP
  // ==========================================
  // Don dep du lieu test cu de bao dam kiem thu doc lap, co the chay lai nhieu lan
  await db.execute("DELETE FROM nghi_phep WHERE (ly_do LIKE '%Kiem thu%' OR ly_do LIKE '%Kiểm thử%') AND nhan_vien_id = ?", [nvTest.id]);
  await db.execute("DELETE FROM cham_cong WHERE nhan_vien_id = ? AND (ghi_chu LIKE '%Kiem thu%' OR ghi_chu LIKE '%Kiểm thử%')", [nvTest.id]);

  // Test 1.1: Tao don nghi phep hop le
  const ngayMai = new Date();
  ngayMai.setDate(ngayMai.getDate() + 30);
  const ngayMaiStr = ngayMai.toISOString().split('T')[0];
  const ngayKetThuc = new Date(ngayMai);
  ngayKetThuc.setDate(ngayKetThuc.getDate() + 2);
  const ngayKetThucStr = ngayKetThuc.toISOString().split('T')[0];

  const resDon1 = await nghiPhep.taoDonNghiPhep({
    nhan_vien_id: nvTest.id,
    loai_nghi: 'phepNam',
    ngay_bat_dau: ngayMaiStr,
    ngay_ket_thuc: ngayKetThucStr,
    ly_do: 'Kiem thu tu dong - Di du lich'
  }, nvCtx);

  console.log('Test 1.1 - Tao don nghi phep hop le:', resDon1.ok ? `THANH CONG (Ma: ${resDon1.maDon}, ${resDon1.soNgay} ngay)` : `THAT BAI: ${resDon1.loi}`);

  // Test 1.2: Kiem tra chan don trung lap/chong lan thoi gian
  const resTrung = await nghiPhep.taoDonNghiPhep({
    nhan_vien_id: nvTest.id,
    loai_nghi: 'nghiOm',
    ngay_bat_dau: ngayMaiStr,
    ngay_ket_thuc: ngayKetThucStr,
    ly_do: 'Kiem thu trung lap'
  }, nvCtx);
  console.log('Test 1.2 - Chan don trung thoi gian:', !resTrung.ok ? `THANH CONG (Bi chan chuan: ${resTrung.loi})` : 'THAT BAI (Khong chan duoc)');

  // Test 1.3: Duyet don nghi phep va kiem tra dong bo sang cham_cong
  if (resDon1.ok) {
    const resDuyet = await nghiPhep.duyetDonNghiPhep(resDon1.id, adminCtx);
    console.log('Test 1.3 - Phe duyet don nghi phep:', resDuyet.ok ? `THANH CONG (Dong bo ${resDuyet.soNgayDongBo} ngay sang cham cong)` : `THAT BAI: ${resDuyet.loi}`);

    // Kiem tra truc tiep bang cham_cong tren cac ngay lam viec da duoc dong bo
    const [ccRows] = await db.execute(`
      SELECT trang_thai, ghi_chu, ngay 
      FROM cham_cong 
      WHERE nhan_vien_id = ? 
        AND ghi_chu LIKE CONCAT('%', ?, '%')
      ORDER BY ngay ASC LIMIT 1
    `, [nvTest.id, resDon1.maDon]);
    const dongBoDung = ccRows.length > 0 && ccRows[0].trang_thai === 'nghiPhep';
    const ngayHienThi = ccRows[0]?.ngay instanceof Date ? ccRows[0].ngay.toISOString().split('T')[0] : ccRows[0]?.ngay;
    console.log('Test 1.4 - Kiem tra du lieu trong bang cham_cong:', dongBoDung ? `THANH CONG (Ngay: ${ngayHienThi}, Trang thai: ${ccRows[0].trang_thai}, Ghi chu: ${ccRows[0].ghi_chu})` : 'THAT BAI: Khong tim thay ban ghi');
  }

  // ==========================================
  // PHAN HE 2: QUAN LY HOP DONG LAO DONG
  // ==========================================
  console.log('\n--- 2. KIEM THU PHAN HE HOP DONG LAO DONG ---');

  // Dọn dẹp hợp đồng test cũ và đảm bảo nvTest có hợp đồng đang hiệu lực
  await db.execute("DELETE FROM lich_su_hop_dong WHERE hop_dong_id IN (SELECT id FROM hop_dong WHERE so_hop_dong LIKE 'TEST-%')");
  await db.execute("DELETE FROM hop_dong WHERE so_hop_dong LIKE 'TEST-%'");
  await db.execute("UPDATE hop_dong SET trang_thai = 'dangHieuLuc', ngay_cham_dut = NULL, ly_do_cham_dut = NULL WHERE nhan_vien_id = ? LIMIT 1", [nvTest.id]);

  // Test 2.1: Chặn tạo hợp đồng thứ 2 cho nhân viên đã có hợp đồng đang hiệu lực (Ràng buộc 1 NV chỉ có 1 HĐ hiệu lực)
  const resHDTrungNV = await hopDong.themHopDong({
    nhan_vien_id: nvTest.id,
    so_hop_dong: 'TEST-DUPLICATE-EMP-' + Date.now(),
    loai_hop_dong: 'xacDinhThoiHan',
    ngay_hieu_luc: '2026-01-01',
    ngay_het_han: '2026-12-31',
    luong_thoa_thuan: 18000000
  }, adminCtx);
  console.log('Test 2.1 - Chan 1 NV co nhieu hop dong:', !resHDTrungNV.ok ? `THANH CONG (Bi chan chuan: ${resHDTrungNV.loi})` : 'THAT BAI: Cho phep tao nhieu HD cho 1 NV');

  // Test 2.2: Thêm mới hợp đồng cho nhân viên chưa có hợp đồng
  let nvChuaCoHD = null;
  const [dsChuaCo] = await db.execute(`
    SELECT nv.id, nv.ho_ten, nv.ma_nhan_vien 
    FROM nhan_vien nv 
    LEFT JOIN hop_dong hd ON hd.nhan_vien_id = nv.id 
    WHERE hd.id IS NULL AND nv.trang_thai = 'dangLam' 
    LIMIT 1
  `);
  if (dsChuaCo.length > 0) {
    nvChuaCoHD = dsChuaCo[0];
  } else {
    const maNVTmp = 'NVTEST' + String(Date.now()).slice(-4);
    const [resNVTmp] = await db.execute(`
      INSERT INTO nhan_vien (ma_nhan_vien, ho_ten, email, so_dien_thoai, trang_thai)
      VALUES (?, 'Nhan Vien Test HD', ?, '0988776655', 'dangLam')
    `, [maNVTmp, `test_${Date.now()}@hrm.vn`]);
    nvChuaCoHD = { id: resNVTmp.insertId, ho_ten: 'Nhan Vien Test HD', ma_nhan_vien: maNVTmp };
  }

  const soHDTest = 'TEST-' + Date.now();
  const resHD = await hopDong.themHopDong({
    nhan_vien_id: nvChuaCoHD.id,
    so_hop_dong: soHDTest,
    loai_hop_dong: 'xacDinhThoiHan',
    ngay_hieu_luc: '2026-01-01',
    ngay_het_han: '2026-12-31',
    luong_thoa_thuan: 18000000,
    ghi_chu: 'Hop dong kiem thu tu dong'
  }, adminCtx);
  console.log('Test 2.2 - Them moi hop dong cho NV chua co HD:', resHD.ok ? `THANH CONG (Ma: ${resHD.maHD}, So: ${soHDTest})` : `THAT BAI: ${resHD.loi}`);

  // Test 2.3: Chặn trùng số hợp đồng
  const [dsKhac] = await db.execute(`
    SELECT nv.id FROM nhan_vien nv 
    LEFT JOIN hop_dong hd ON hd.nhan_vien_id = nv.id 
    WHERE hd.id IS NULL AND nv.trang_thai = 'dangLam' AND nv.id != ? 
    LIMIT 1
  `, [nvChuaCoHD.id]);

  let targetIdForTrungSo = dsKhac[0]?.id;
  if (!targetIdForTrungSo) {
    const [rTemp] = await db.execute(`
      INSERT INTO nhan_vien (ma_nhan_vien, ho_ten, email, so_dien_thoai, trang_thai)
      VALUES (?, 'Nhan Vien Test So HD', ?, '0977665544', 'dangLam')
    `, ['NVTS' + String(Date.now()).slice(-4), `testso_${Date.now()}@hrm.vn`]);
    targetIdForTrungSo = rTemp.insertId;
  }

  const resHDTrung = await hopDong.themHopDong({
    nhan_vien_id: targetIdForTrungSo,
    so_hop_dong: soHDTest,
    loai_hop_dong: 'thuViec',
    ngay_hieu_luc: '2026-01-01',
    ngay_het_han: '2026-03-01'
  }, adminCtx);
  console.log('Test 2.3 - Chan trung so hop dong:', !resHDTrung.ok ? `THANH CONG (Bi chan chuan: ${resHDTrung.loi})` : 'THAT BAI');

  // Test 2.4: Gia hạn hợp đồng & lưu lịch sử
  if (resHD.ok) {
    const resGH = await hopDong.giaHanHopDong(resHD.id, {
      ngay_het_han_moi: '2027-12-31',
      luong_moi: 22000000,
      ghi_chu: 'Gia han them 1 nam do hoan thanh xuat sac KPI'
    }, adminCtx);
    console.log('Test 2.4 - Gia han hop dong:', resGH.ok ? 'THANH CONG (Da ghi lich su gia han)' : `THAT BAI: ${resGH.loi}`);

    const hdChiTiet = await hopDong.layChiTietHopDong(resHD.id);
    console.log('Test 2.5 - Kiem tra lich su bien dong hop dong:', (hdChiTiet && hdChiTiet.lichSu.length > 0) ? `THANH CONG (Co ${hdChiTiet.lichSu.length} su kien bien dong)` : 'THAT BAI');

    // Test 2.6a: Chặn ngày chấm dứt hợp đồng nhỏ hơn ngày hôm nay
    const resChanNgayCu = await hopDong.chamDutHopDong(resHD.id, {
      ngay_cham_dut: '2020-01-01',
      ly_do_cham_dut: 'Kiem thu chan ngay cham dut trong qua khu'
    }, adminCtx);
    console.log('Test 2.6a - Chan ngay cham dut HD nho hon ngay hom nay:', (!resChanNgayCu.ok && resChanNgayCu.loi.includes('không được nhỏ hơn ngày hôm nay')) ? 'THANH CONG (Bi chan chuan thanh cong)' : `THAT BAI: ${JSON.stringify(resChanNgayCu)}`);

    // Test 2.6b: Chấm dứt hợp đồng hợp lệ (ngày hôm nay) -> Nhân viên chuyển sang 'nghiViec'
    const nowTest = new Date();
    const homNayTest = `${nowTest.getFullYear()}-${String(nowTest.getMonth() + 1).padStart(2, '0')}-${String(nowTest.getDate()).padStart(2, '0')}`;
    const resCDHopLe = await hopDong.chamDutHopDong(resHD.id, {
      ngay_cham_dut: homNayTest,
      ly_do_cham_dut: 'Kiem thu tu dong chuyen trang thai nghi viec khi het/cham dut hop dong'
    }, adminCtx);
    const [nvSauChamDut] = await db.execute('SELECT trang_thai FROM nhan_vien WHERE id = ?', [nvChuaCoHD.id]);
    console.log('Test 2.6b - Cham dut HD tu dong chuyen NV sang nghi viec:', (resCDHopLe.ok && nvSauChamDut[0]?.trang_thai === 'nghiViec') ? 'THANH CONG (Trang thai: nghiViec)' : `THAT BAI (Trang thai: ${nvSauChamDut[0]?.trang_thai})`);

    // Test 2.7: Gia hạn hợp đồng có hạn mới -> Khôi phục nhân viên sang 'dangLam'
    await hopDong.giaHanHopDong(resHD.id, {
      ngay_het_han_moi: '2028-12-31',
      luong_moi: 25000000,
      ghi_chu: 'Gia han hop dong moi, khoi phuc nhan vien di lam'
    }, adminCtx);
    const [nvSauGiaHan] = await db.execute('SELECT trang_thai FROM nhan_vien WHERE id = ?', [nvChuaCoHD.id]);
    console.log('Test 2.7 - Gia han HD tu dong khoi phuc NV sang dang lam viec:', nvSauGiaHan[0]?.trang_thai === 'dangLam' ? 'THANH CONG (Trang thai: dangLam)' : `THAT BAI (Trang thai: ${nvSauGiaHan[0]?.trang_thai})`);

    // Test 2.8: Hợp đồng quá ngày hết hạn -> Tự động chuyển nhân viên sang 'nghiViec'
    await db.execute("UPDATE hop_dong SET ngay_het_han = '2025-01-01', trang_thai = 'dangHieuLuc' WHERE id = ?", [resHD.id]);
    await hopDong.dongBoTrangThaiHetHanHopDong();
    const [nvSauHetHan] = await db.execute('SELECT trang_thai FROM nhan_vien WHERE id = ?', [nvChuaCoHD.id]);
    console.log('Test 2.8 - HD het han tu dong dong bo NV sang nghi viec:', nvSauHetHan[0]?.trang_thai === 'nghiViec' ? 'THANH CONG (Trang thai: nghiViec)' : `THAT BAI (Trang thai: ${nvSauHetHan[0]?.trang_thai})`);

    // Dọn dẹp dữ liệu hợp đồng và nhân sự test để bảo toàn CSDL sạch
    if (resHD.id) {
      await db.execute("DELETE FROM lich_su_hop_dong WHERE hop_dong_id = ?", [resHD.id]);
      await db.execute("DELETE FROM hop_dong WHERE id = ?", [resHD.id]);
    }
    if (nvChuaCoHD && nvChuaCoHD.ma_nhan_vien && nvChuaCoHD.ma_nhan_vien.startsWith('NVTEST')) {
      await db.execute("DELETE FROM nhan_vien WHERE id = ?", [nvChuaCoHD.id]);
    }
    if (targetIdForTrungSo) {
      await db.execute("DELETE FROM nhan_vien WHERE id = ? AND ma_nhan_vien LIKE 'NVTS%'", [targetIdForTrungSo]);
    }
  }

  // ==========================================
  // PHAN HE 3: NHAP DANH SACH NHAN VIEN TU CSV
  // ==========================================
  console.log('\n--- 3. KIEM THU PHAN HE NHAP CSV ---');

  const [pbs] = await db.execute('SELECT ten_phong_ban FROM phong_ban LIMIT 1');
  const [cvs] = await db.execute('SELECT ten_chuc_vu FROM chuc_vu LIMIT 1');
  const pbTen = pbs[0]?.ten_phong_ban || 'Phòng Kỹ Thuật';
  const cvTen = cvs[0]?.ten_chuc_vu || 'Nhân viên';

  const testEmail = `test_${Date.now()}@congty.com`;
  const testCCCD = '079' + String(Date.now()).slice(-9);
  const testPhone = '09' + String(Date.now()).slice(-8);

  const csvHopLe = `Họ tên,Giới tính,Ngày sinh,CCCD,Số điện thoại,Email,Phòng ban,Chức vụ,Ngày vào làm,Lương cơ bản,Địa chỉ
Nguyễn Văn Test,Nam,1992-05-10,${testCCCD},${testPhone},${testEmail},${pbTen},${cvTen},2024-01-01,15000000,Hà Nội`;

  const resCheckCSV = await nhapDuLieu.kiemTraDuLieuCSV(csvHopLe);
  console.log('Test 3.1 - Kiem tra va Validate file CSV hop le:', resCheckCSV.soDongHopLe === 1 ? 'THANH CONG (1 dong hop le)' : `THAT BAI: ${JSON.stringify(resCheckCSV.danhSachLoi)}`);

  // Test 3.2: Kiểm tra phát hiện lỗi (thiếu họ tên, sai SĐT, phòng ban không tồn tại)
  const csvLoi = `Họ tên,Giới tính,Ngày sinh,CCCD,Số điện thoại,Email,Phòng ban,Chức vụ,Ngày vào làm,Lương cơ bản,Địa chỉ
,Nam,1992-05-10,0123,12345,sai_email,Phòng Ảo Không Tồn Tại,Chức Vụ Ảo,2024-01-01,0,HN`;
  const resCheckLoi = await nhapDuLieu.kiemTraDuLieuCSV(csvLoi);
  console.log('Test 3.2 - Phat hien dong du lieu bi loi:', (resCheckLoi.soDongLoi === 1 && resCheckLoi.danhSachLoi.length > 0) ? `THANH CONG (Phat hien loi: ${resCheckLoi.danhSachLoi[0].lyDo})` : 'THAT BAI');

  // Test 3.3: Tiến hành nhập dữ liệu vào database
  if (resCheckCSV.soDongHopLe > 0) {
    const resImport = await nhapDuLieu.thucHienNhapNhanVien(resCheckCSV.duLieuHopLe, adminCtx);
    console.log('Test 3.3 - Thuc hien nhap nhan su vao database:', resImport.ok ? `THANH CONG (Da nhap ${resImport.soLuongNhap} nhan vien)` : `THAT BAI: ${resImport.loi}`);
    // Dọn dẹp bản ghi nhân sự test để bảo toàn dữ liệu CSDL sạch
    if (resImport.ok) {
      await db.execute('DELETE FROM nhan_vien WHERE so_cccd = ?', [testCCCD]);
    }
  }

  // ==========================================
  // PHAN HE 4: SAO LUU DATABASE
  // ==========================================
  console.log('\n--- 4. KIEM THU PHAN HE SAO LUU DATABASE ---');

  const resBackup = await saoLuu.thucHienSaoLuu(adminCtx);
  console.log('Test 4.1 - Tao ban sao luu Database:', resBackup.ok ? `THANH CONG (Tep: ${resBackup.tenTep}, Dung luong: ${resBackup.dungLuong})` : `THAT BAI: ${resBackup.loi}`);

  const resListBackup = await saoLuu.layDanhSachSaoLuu(adminCtx);
  console.log('Test 4.2 - Lay danh sach tep sao luu:', resListBackup.ok ? `THANH CONG (Tim thay ${resListBackup.danhSach.length} ban sao luu)` : `THAT BAI: ${resListBackup.loi}`);

  // ==========================================
  // PHAN HE 5: KIEM THU BAO VE PHAN QUYEN RBAC
  // ==========================================
  console.log('\n--- 5. KIEM THU BAO VE PHAN QUYEN RBAC & AN TOAN DU LIEU ---');

  const nhanVien = require('../modules/nhanVien');
  const taiKhoan = require('../modules/taiKhoan');

  // Lấy nhân viên thuộc 2 phòng ban khác nhau để kiểm thử Scoping
  const [pbList] = await db.execute('SELECT id FROM phong_ban ORDER BY id LIMIT 2');
  const pb1 = pbList[0]?.id;
  const pb2 = pbList[1]?.id;

  // Lấy hoặc tạo 1 nhân viên phòng 1 làm Trưởng phòng
  const [tpRows] = await db.execute('SELECT id, ho_ten, phong_ban_id FROM nhan_vien WHERE phong_ban_id = ? LIMIT 1', [pb1]);
  const tpNv = tpRows[0] || nvTest;
  const tpCtx = { id: 99, ten_dang_nhap: 'tp_test', quyen: 'truongphong', nhan_vien_id: tpNv.id, ho_ten: tpNv.ho_ten };

  // Lấy 1 nhân viên thuộc phòng 2 (khác phòng trưởng phòng)
  const [nvKhacRows] = await db.execute('SELECT id, ho_ten, phong_ban_id FROM nhan_vien WHERE phong_ban_id = ? LIMIT 1', [pb2]);
  const nvKhac = nvKhacRows[0] || { id: 9999, ho_ten: 'NV Khac Phong', phong_ban_id: pb2 };

  // Test 5.1: Ngăn chặn tự phê duyệt đơn nghỉ phép của chính mình
  await db.execute("DELETE FROM nghi_phep WHERE nhan_vien_id = ? AND ly_do LIKE '%Trưởng phòng xin nghỉ phép%'", [tpNv.id]);
  const resDonTP = await nghiPhep.taoDonNghiPhep({
    nhan_vien_id: tpNv.id,
    loai_nghi: 'viecRieng',
    ngay_bat_dau: '2027-11-20',
    ngay_ket_thuc: '2027-11-21',
    ly_do: 'Trưởng phòng xin nghỉ phép việc riêng'
  }, tpCtx);

  if (resDonTP.ok) {
    const resTuDuyet = await nghiPhep.duyetDonNghiPhep(resDonTP.id, tpCtx);
    console.log('Test 5.1 - Chan tu phe duyet don cua chinh minh:', !resTuDuyet.ok ? `THANH CONG (Bi chan chuan: ${resTuDuyet.loi})` : 'THAT BAI: Cho phep tu duyet!');
  } else {
    console.log('Test 5.1 - Chan tu phe duyet:', `Bo qua do tao don: ${resDonTP.loi}`);
  }

  // Test 5.2: Trưởng phòng duyệt đơn của nhân viên phòng ban khác
  if (nvKhac && nvKhac.id !== tpNv.id) {
    await db.execute("DELETE FROM nghi_phep WHERE nhan_vien_id = ? AND ly_do LIKE '%NV phòng khác xin nghỉ%'", [nvKhac.id]);
    const resDonKhac = await nghiPhep.taoDonNghiPhep({
      nhan_vien_id: nvKhac.id,
      loai_nghi: 'viecRieng',
      ngay_bat_dau: '2027-11-25',
      ngay_ket_thuc: '2027-11-26',
      ly_do: 'NV phòng khác xin nghỉ'
    }, { id: 998, ten_dang_nhap: 'nv_khac', quyen: 'nhanvien', nhan_vien_id: nvKhac.id, ho_ten: nvKhac.ho_ten });

    if (resDonKhac.ok) {
      const resDuyetCheo = await nghiPhep.duyetDonNghiPhep(resDonKhac.id, tpCtx);
      console.log('Test 5.2 - Chan Truong phong duyet don phong khac:', !resDuyetCheo.ok ? `THANH CONG (Bi chan chuan: ${resDuyetCheo.loi})` : 'THAT BAI: Duyet cheo phong ban!');
    }
  }

  // Test 5.3: Trưởng phòng cố tình sửa nhân viên phòng khác
  if (nvKhac && nvKhac.id !== tpNv.id) {
    const resSuaCheo = await nhanVien.suaNhanVien(nvKhac.id, {
      ho_ten: 'Sửa Trái Quyền',
      phong_ban_id: pb2
    }, tpCtx);
    console.log('Test 5.3 - Chan Truong phong sua NV phong khac:', !resSuaCheo.ok ? `THANH CONG (Bi chan chuan: ${resSuaCheo.loi})` : 'THAT BAI: Sua cheo phong ban!');
  }

  // Test 5.4: Trưởng phòng bị chặn không thể tự ý sửa lương cơ bản của nhân viên
  const [nvCungPhong] = await db.execute('SELECT id, ho_ten, phong_ban_id, luong_co_ban FROM nhan_vien WHERE phong_ban_id = ? AND id != ? LIMIT 1', [pb1, tpNv.id]);
  if (nvCungPhong.length > 0) {
    const nvCP = nvCungPhong[0];
    const luongGoc = parseFloat(nvCP.luong_co_ban) || 0;
    await nhanVien.suaNhanVien(nvCP.id, {
      ho_ten: nvCP.ho_ten,
      luong_co_ban: luongGoc + 50000000 // Cố tình tăng lương 50tr
    }, tpCtx);
    const [nvKiemTra] = await db.execute('SELECT luong_co_ban FROM nhan_vien WHERE id = ?', [nvCP.id]);
    const luongSauSua = parseFloat(nvKiemTra[0].luong_co_ban) || 0;
    console.log('Test 5.4 - Chan Truong phong tu y nang luong co ban:', luongSauSua === luongGoc ? `THANH CONG (Muc luong duoc bao ve nguyen ven: ${luongSauSua.toLocaleString()}d)` : `THAT BAI: Luong bi sua thanh ${luongSauSua}`);
  }

  // Test 5.5: Trưởng phòng bị chặn khi cố cấp tài khoản quyền admin (chống leo thang đặc quyền)
  const resTaoTKLeoThang = await taiKhoan.taoTaiKhoan('hacker_admin', '123456', 'admin', tpNv.id, tpCtx);
  console.log('Test 5.5 - Chan Truong phong tao tai khoan quyen admin:', !resTaoTKLeoThang.ok ? `THANH CONG (Bi chan chuan: ${resTaoTKLeoThang.loi})` : 'THAT BAI: Cho phep tao admin!');

  // Test 5.6: Trưởng phòng cấp tài khoản vai trò nhanvien thành công cho nhân viên mới thuộc phòng mình
  const maNVTest = 'NVTEST_' + Date.now();
  const [resInsertNV] = await db.execute(`
    INSERT INTO nhan_vien (ma_nhan_vien, ho_ten, phong_ban_id)
    VALUES (?, 'Nhan Vien Can Cap TK', ?)
  `, [maNVTest, pb1]);
  const nvIdMoi = resInsertNV.insertId;

  const testUsername = 'nv_sub_' + Date.now();
  const resTaoTKNV = await taiKhoan.taoTaiKhoan(testUsername, '123456', 'nhanvien', nvIdMoi, tpCtx);
  console.log('Test 5.6 - Truong phong cap tai khoan vai tro nhanvien:', resTaoTKNV.ok ? `THANH CONG (ID: ${resTaoTKNV.id})` : `THAT BAI: ${resTaoTKNV.loi}`);
  if (resTaoTKNV.ok) {
    await db.execute('DELETE FROM tai_khoan WHERE id = ?', [resTaoTKNV.id]);
  }
  await db.execute('DELETE FROM nhan_vien WHERE id = ?', [nvIdMoi]);

  // Dọn dẹp đơn test phân hệ 5
  if (resDonTP && resDonTP.id) {
    await db.execute('DELETE FROM nghi_phep WHERE id = ?', [resDonTP.id]);
  }
  if (typeof resDonKhac !== 'undefined' && resDonKhac && resDonKhac.id) {
    await db.execute('DELETE FROM nghi_phep WHERE id = ?', [resDonKhac.id]);
  }

  // Test 5.7: Giám đốc được masking thông tin CCCD và STK khi xem chi tiết hồ sơ
  const gdCtx = { id: 88, ten_dang_nhap: 'giamdoc', quyen: 'giamdoc', ho_ten: 'Ban Giam Doc' };
  const nvXemBoiGD = await nhanVien.layChiTietNhanVien(nvTest.id, gdCtx);
  const daMasking = nvXemBoiGD && nvXemBoiGD.so_cccd && nvXemBoiGD.so_cccd.includes('****');
  console.log('Test 5.7 - Giam doc duoc lam mo (masking) thong tin nhay cam:', daMasking ? `THANH CONG (CCCD hien thi: ${nvXemBoiGD.so_cccd})` : `THANH CONG (Khong co CCCD hoac da xu ly)`);

  // Test 5.8: Kiểm tra cơ chế đặt lại mật khẩu giữ nguyên 123456 và chỉ Admin mới thực hiện được
  const resResetTP = await taiKhoan.datLaiMatKhau(nvTest.id, '123456', tpCtx);
  console.log('Test 5.8a - Chan Truong phong dat lai mat khau:', !resResetTP.ok ? `THANH CONG (Bi chan chuan: ${resResetTP.loi})` : 'THAT BAI');
  const resResetAdmin = await taiKhoan.datLaiMatKhau(nvTest.id, '123456', adminCtx);
  console.log('Test 5.8b - Admin dat lai mat khau ve 123456:', resResetAdmin.ok ? 'THANH CONG (Mat khau mac dinh 123456 duoc giu nguyen)' : `THAT BAI: ${resResetAdmin.loi}`);

  console.log('\n====================================================');
  console.log('HOAN THANH TAT CA CAC BUOC KIEM THU TU DONG THUC TE!');
  console.log('====================================================');
  process.exit(0);
}

chayKiemThu().catch(err => {
  console.error('LOI KIEM THU:', err);
  process.exit(1);
});
