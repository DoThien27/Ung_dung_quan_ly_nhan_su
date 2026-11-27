/**
 * src/modules/thongKe.js
 * Module xử lý thống kê chuyên sâu cho Dashboard & Báo cáo
 * Tích hợp RBAC, truy vấn dữ liệu thật từ MySQL 100%
 */

const { layDB } = require('../database/db');

/**
 * Lấy dữ liệu Tổng hợp toàn diện cho Dashboard
 */
async function layDashboardTongHop(thang, nam, contextUser = null) {
  const db = layDB();
  const now = new Date();
  const m = parseInt(thang) || (now.getMonth() + 1);
  const y = parseInt(nam) || now.getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const homNay = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const quyen = contextUser?.quyen || 'nhanvien';
  const myNvId = contextUser?.nhan_vien_id;

  // Xử lý phạm vi phân quyền theo phòng ban
  let myPbId = null;
  let tenPhongBan = null;
  let maPhongBan = null;
  if (quyen === 'truongphong' && myNvId) {
    const [me] = await db.execute('SELECT nv.phong_ban_id, pb.ten_phong_ban, pb.ma_phong_ban FROM nhan_vien nv LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id WHERE nv.id = ?', [myNvId]);
    myPbId = me[0]?.phong_ban_id || null;
    tenPhongBan = me[0]?.ten_phong_ban || null;
    maPhongBan = me[0]?.ma_phong_ban || null;
  }

  // Điều kiện lọc theo phòng ban nếu là Trưởng phòng
  let nvWhere = "1=1";
  const nvParams = [];
  if (quyen === 'truongphong' && myPbId) {
    nvWhere += " AND nv.phong_ban_id = ?";
    nvParams.push(myPbId);
  } else if ((quyen === 'nhanvien' || quyen === 'thucTap') && myNvId) {
    nvWhere += " AND nv.id = ?";
    nvParams.push(myNvId);
  }

  // 1. Chỉ số nhân sự tổng quát
  const [staffRows] = await db.execute(`
    SELECT 
      COUNT(*) as total, 
      SUM(CASE WHEN nv.trang_thai='dangLam' THEN 1 ELSE 0 END) as active 
    FROM nhan_vien nv
    WHERE ${nvWhere}
  `, nvParams);
  const totalStaff = parseInt(staffRows[0]?.total) || 0;
  const activeStaff = parseInt(staffRows[0]?.active) || 0;

  // 2. Tình hình chấm công hôm nay
  const [ccRows] = await db.execute(`
    SELECT 
      nv.id, nv.ho_ten, nv.ma_nhan_vien, pb.ten_phong_ban,
      cc.trang_thai, cc.gio_vao, cc.gio_ra, cc.so_phut_muon
    FROM nhan_vien nv
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN cham_cong cc ON nv.id = cc.nhan_vien_id AND cc.ngay = ?
    WHERE nv.trang_thai = 'dangLam' AND ${nvWhere}
  `, [homNay, ...nvParams]);

  let diDungGio = 0;
  let diMuonHom = 0;
  let nghiPhepHom = 0;
  let vangHom = 0;
  let thieuGioHom = 0;
  const chamCongBatThuong = [];

  ccRows.forEach(r => {
    if (r.trang_thai === 'diMuon') {
      diMuonHom++;
      chamCongBatThuong.push({
        id: r.id,
        ho_ten: r.ho_ten,
        ma_nhan_vien: r.ma_nhan_vien,
        ten_phong_ban: r.ten_phong_ban,
        van_de: `Đi muộn ${r.so_phut_muon || 0} phút (Vào: ${r.gio_vao || '—'})`,
        loai: 'diMuon'
      });
    } else if (['diLam', 'congTac', 'tangCa', 'veSom'].includes(r.trang_thai)) {
      diDungGio++;
    } else if (r.trang_thai === 'nghiPhep') {
      nghiPhepHom++;
    } else if (r.trang_thai === 'nghi') {
      vangHom++;
    } else if (['thieuCheckIn', 'thieuCheckOut'].includes(r.trang_thai)) {
      thieuGioHom++;
      chamCongBatThuong.push({
        id: r.id,
        ho_ten: r.ho_ten,
        ma_nhan_vien: r.ma_nhan_vien,
        ten_phong_ban: r.ten_phong_ban,
        van_de: r.trang_thai === 'thieuCheckIn' ? 'Chưa quét vân tay giờ vào' : 'Chưa quét vân tay giờ ra',
        loai: 'thieuGio'
      });
    }
  });

  const diLamHom = diDungGio + diMuonHom;
  const chuaChamCongHom = Math.max(0, activeStaff - (diLamHom + nghiPhepHom + vangHom + thieuGioHom));

  // 3. Đơn nghỉ phép chờ duyệt
  let donNghiWhere = "np.trang_thai = 'choDuyet'";
  const donNghiParams = [];
  if (quyen === 'truongphong' && myPbId) {
    donNghiWhere += " AND nv.phong_ban_id = ?";
    donNghiParams.push(myPbId);
  } else if (quyen === 'nhanvien' && myNvId) {
    donNghiWhere += " AND np.nhan_vien_id = ?";
    donNghiParams.push(myNvId);
  }

  const [countDonNghi] = await db.execute(`
    SELECT COUNT(*) as count 
    FROM nghi_phep np 
    JOIN nhan_vien nv ON np.nhan_vien_id = nv.id 
    WHERE ${donNghiWhere}
  `, donNghiParams);
  const donChoDuyet = countDonNghi[0]?.count || 0;

  const [donNghiList] = await db.execute(`
    SELECT np.*, nv.ho_ten, nv.ma_nhan_vien, pb.ten_phong_ban
    FROM nghi_phep np
    JOIN nhan_vien nv ON np.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    WHERE ${donNghiWhere}
    ORDER BY np.ngay_tao DESC
    LIMIT 5
  `, donNghiParams);

  // 4. Hợp đồng sắp hết hạn trong 30 ngày
  let hdWhere = "hd.trang_thai != 'daChamDut' AND hd.ngay_het_han IS NOT NULL AND hd.ngay_het_han BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)";
  const hdParams = [];
  if (quyen === 'truongphong' && myPbId) {
    hdWhere += " AND nv.phong_ban_id = ?";
    hdParams.push(myPbId);
  } else if (quyen === 'nhanvien' && myNvId) {
    hdWhere += " AND hd.nhan_vien_id = ?";
    hdParams.push(myNvId);
  }

  const [countHD] = await db.execute(`
    SELECT COUNT(*) as count
    FROM hop_dong hd
    JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
    WHERE ${hdWhere}
  `, hdParams);
  const hdSapHetHan = countHD[0]?.count || 0;

  const [hdList] = await db.execute(`
    SELECT hd.*, nv.ho_ten, nv.ma_nhan_vien, pb.ten_phong_ban,
           DATEDIFF(hd.ngay_het_han, CURDATE()) as so_ngay_con_lai
    FROM hop_dong hd
    JOIN nhan_vien nv ON hd.nhan_vien_id = nv.id
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    WHERE ${hdWhere}
    ORDER BY hd.ngay_het_han ASC
    LIMIT 5
  `, hdParams);

  // 5. Phân bổ nhân sự theo phòng ban (hoặc chức danh trong phòng đối với Trưởng phòng)
  let departmentDistribution = [];
  let chucVuDistribution = [];
  if (quyen === 'truongphong' && myPbId) {
    const [pbDist] = await db.execute(`
      SELECT pb.id, pb.ten_phong_ban as label, COUNT(nv.id) as value 
      FROM phong_ban pb 
      LEFT JOIN nhan_vien nv ON pb.id = nv.phong_ban_id AND nv.trang_thai = 'dangLam' 
      WHERE pb.id = ?
      GROUP BY pb.id
    `, [myPbId]);
    departmentDistribution = pbDist;

    const [cvDist] = await db.execute(`
      SELECT cv.id, cv.ten_chuc_vu as label, COUNT(nv.id) as value
      FROM nhan_vien nv
      JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
      WHERE nv.phong_ban_id = ? AND nv.trang_thai = 'dangLam'
      GROUP BY cv.id, cv.ten_chuc_vu
      ORDER BY value DESC
    `, [myPbId]);
    chucVuDistribution = cvDist.map(cv => ({
      ...cv,
      pct: activeStaff > 0 ? ((cv.value / activeStaff) * 100).toFixed(1) : 0
    }));
  } else {
    const [pbDist] = await db.execute(`
      SELECT pb.id, pb.ten_phong_ban as label, COUNT(nv.id) as value 
      FROM phong_ban pb 
      LEFT JOIN nhan_vien nv ON pb.id = nv.phong_ban_id AND nv.trang_thai = 'dangLam' 
      GROUP BY pb.id
      ORDER BY value DESC
    `);
    departmentDistribution = pbDist;
  }

  const deptWithPct = departmentDistribution.map(pb => ({
    ...pb,
    pct: activeStaff > 0 ? ((pb.value / activeStaff) * 100).toFixed(1) : 0
  }));

  // 6. Xu hướng chấm công 7 ngày gần nhất (tính từ homNay lùi về 6 ngày)
  const xuHuong7Ngay = [];
  const thuNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const thu = thuNames[d.getDay()];

    const [dayStats] = await db.execute(`
      SELECT 
        SUM(CASE WHEN cc.trang_thai IN ('diLam', 'tangCa', 'congTac', 'veSom') THEN 1 ELSE 0 END) as di_dung_gio,
        SUM(CASE WHEN cc.trang_thai = 'diMuon' THEN 1 ELSE 0 END) as di_muon,
        SUM(CASE WHEN cc.trang_thai = 'nghiPhep' THEN 1 ELSE 0 END) as nghi_phep,
        SUM(CASE WHEN cc.trang_thai = 'nghi' THEN 1 ELSE 0 END) as vang
      FROM cham_cong cc
      JOIN nhan_vien nv ON cc.nhan_vien_id = nv.id
      WHERE cc.ngay = ? AND ${nvWhere}
    `, [dateStr, ...nvParams]);

    const stat = dayStats[0] || {};
    const dungGio = parseInt(stat.di_dung_gio) || 0;
    const muon = parseInt(stat.di_muon) || 0;

    xuHuong7Ngay.push({
      ngay: dateStr,
      label: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`,
      thu,
      diLam: dungGio + muon,
      diMuon: muon,
      nghiPhep: parseInt(stat.nghi_phep) || 0,
      vang: parseInt(stat.vang) || 0
    });
  }

  // 7. Biến động nhân sự 12 tháng gần nhất (FR44)
  const bienDong12Thang = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    const mm = d.getMonth() + 1;
    const yy = d.getFullYear();

    const [hired] = await db.execute(`
      SELECT COUNT(*) as count FROM nhan_vien nv
      WHERE MONTH(nv.ngay_vao_lam) = ? AND YEAR(nv.ngay_vao_lam) = ? AND ${nvWhere}
    `, [mm, yy, ...nvParams]);

    const [resigned] = await db.execute(`
      SELECT COUNT(*) as count FROM nhan_vien nv
      WHERE MONTH(nv.ngay_nghi_viec) = ? AND YEAR(nv.ngay_nghi_viec) = ? AND ${nvWhere}
    `, [mm, yy, ...nvParams]);

    const countMoi = parseInt(hired[0]?.count) || 0;
    const countNghi = parseInt(resigned[0]?.count) || 0;

    bienDong12Thang.push({
      label: `T${mm}/${yy}`,
      thang_label: `T${mm}/${yy}`,
      thang: mm,
      nam: yy,
      moi: countMoi,
      nghi: countNghi,
      vao_lam: countMoi,
      nghi_viec: countNghi
    });
  }

  // Tuyển dụng & Tỉ lệ nghỉ việc tháng này vs tháng trước (FR46)
  const prevDate = new Date(y, m - 2, 1);
  const prevM = prevDate.getMonth() + 1;
  const prevY = prevDate.getFullYear();

  const [hiredCurr] = await db.execute(`
    SELECT COUNT(*) as count FROM nhan_vien nv
    WHERE MONTH(nv.ngay_vao_lam) = ? AND YEAR(nv.ngay_vao_lam) = ? AND ${nvWhere}
  `, [m, y, ...nvParams]);

  const [hiredPrev] = await db.execute(`
    SELECT COUNT(*) as count FROM nhan_vien nv
    WHERE MONTH(nv.ngay_vao_lam) = ? AND YEAR(nv.ngay_vao_lam) = ? AND ${nvWhere}
  `, [prevM, prevY, ...nvParams]);

  const hiringCount = parseInt(hiredCurr[0]?.count) || 0;
  const prevHiringCount = parseInt(hiredPrev[0]?.count) || 0;
  const hiringTrend = hiringCount - prevHiringCount;

  const [resignedCurr] = await db.execute(`
    SELECT COUNT(*) as count FROM nhan_vien nv
    WHERE MONTH(nv.ngay_nghi_viec) = ? AND YEAR(nv.ngay_nghi_viec) = ? AND ${nvWhere}
  `, [m, y, ...nvParams]);

  const [resignedPrev] = await db.execute(`
    SELECT COUNT(*) as count FROM nhan_vien nv
    WHERE MONTH(nv.ngay_nghi_viec) = ? AND YEAR(nv.ngay_nghi_viec) = ? AND ${nvWhere}
  `, [prevM, prevY, ...nvParams]);

  const currentResigned = parseInt(resignedCurr[0]?.count) || 0;
  const prevResigned = parseInt(resignedPrev[0]?.count) || 0;
  const turnoverRate = totalStaff > 0 ? parseFloat(((currentResigned / totalStaff) * 100).toFixed(1)) : 0;
  const prevTurnoverRate = totalStaff > 0 ? parseFloat(((prevResigned / totalStaff) * 100).toFixed(1)) : 0;
  const turnoverTrend = parseFloat((turnoverRate - prevTurnoverRate).toFixed(1));

  // KPI Chuyên cần theo phòng ban (FR45)
  const daysInMonth = new Date(y, m, 0).getDate();
  let sundays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(y, m - 1, d).getDay() === 0) sundays++;
  }
  const ngayCongChuan = Math.max(1, daysInMonth - sundays);

  let kpiSql = `
    SELECT 
      pb.id, pb.ten_phong_ban,
      COUNT(DISTINCT nv.id) as so_nhan_vien,
      COUNT(cc.id) as tong_ngay_cong
    FROM phong_ban pb
    LEFT JOIN nhan_vien nv ON pb.id = nv.phong_ban_id AND nv.trang_thai = 'dangLam'
    LEFT JOIN cham_cong cc ON nv.id = cc.nhan_vien_id 
      AND MONTH(cc.ngay) = ? AND YEAR(cc.ngay) = ? 
      AND cc.trang_thai IN ('diLam', 'diMuon', 'congTac', 'tangCa', 'veSom', 'nghiPhep')
  `;
  const kpiSqlParams = [m, y];
  if (quyen === 'truongphong' && myPbId) {
    kpiSql += ` WHERE pb.id = ?`;
    kpiSqlParams.push(myPbId);
  }
  kpiSql += ` GROUP BY pb.id, pb.ten_phong_ban ORDER BY pb.id ASC`;
  const [kpiRows] = await db.execute(kpiSql, kpiSqlParams);

  const deptKpis = kpiRows.map(r => {
    const soNV = parseInt(r.so_nhan_vien) || 0;
    const tongCong = parseInt(r.tong_ngay_cong) || 0;
    const kpiVal = soNV > 0 ? Math.min(100, Math.round((tongCong / (soNV * ngayCongChuan)) * 100)) : 0;
    return {
      id: r.id,
      ten_phong_ban: r.ten_phong_ban,
      label: r.ten_phong_ban,
      so_nhan_vien: soNV,
      kpi: kpiVal
    };
  });

  // 8. Top 5 nhân sự mới gia nhập
  const [topStaff] = await db.execute(`
    SELECT nv.id, nv.ho_ten, nv.ma_nhan_vien, nv.ngay_vao_lam, pb.ten_phong_ban, cv.ten_chuc_vu
    FROM nhan_vien nv
    LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
    LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
    WHERE nv.trang_thai = 'dangLam' AND ${nvWhere}
    ORDER BY nv.ngay_vao_lam DESC 
    LIMIT 5
  `, nvParams);

  // 9. Hoạt động gần đây (Audit log)
  const [recentActs] = await db.execute(`
    SELECT ls.*
    FROM lich_su_he_thong ls
    ORDER BY ls.ngay_tao DESC
    LIMIT 6
  `);

  // 10. Tóm tắt tình hình lương tháng
  let payroll = null;
  const [pRows] = await db.execute(`
    SELECT 
      COUNT(bl.id) as so_nhan_vien,
      COALESCE(SUM(bl.tong_luong), 0) as tong_chi_luong,
      COALESCE(AVG(bl.tong_luong), 0) as luong_trung_binh,
      COALESCE(SUM(bl.phu_cap), 0) as tong_phu_cap,
      COALESCE(SUM(bl.thuong), 0) as tong_thuong
    FROM bang_luong bl
    JOIN nhan_vien nv ON bl.nhan_vien_id = nv.id
    WHERE bl.thang = ? AND bl.nam = ? AND ${nvWhere}
  `, [m, y, ...nvParams]);

  const [lockRow] = await db.execute(`
    SELECT chot_luong FROM trang_thai_thang WHERE thang = ? AND nam = ?
  `, [m, y]);

  payroll = {
    thang: m,
    nam: y,
    so_nhan_vien: parseInt(pRows[0]?.so_nhan_vien) || 0,
    tong_chi_luong: parseFloat(pRows[0]?.tong_chi_luong) || 0,
    luong_trung_binh: parseFloat(pRows[0]?.luong_trung_binh) || 0,
    tong_phu_cap: parseFloat(pRows[0]?.tong_phu_cap) || 0,
    tong_thuong: parseFloat(pRows[0]?.tong_thuong) || 0,
    da_chot: !!lockRow[0]?.chot_luong
  };

  // 11. Thông tin cá nhân nhân viên nếu role là nhanvien
  let myInfo = null;
  if (quyen === 'nhanvien' && myNvId) {
    const [myStaff] = await db.execute(`
      SELECT nv.*, pb.ten_phong_ban, cv.ten_chuc_vu
      FROM nhan_vien nv
      LEFT JOIN phong_ban pb ON nv.phong_ban_id = pb.id
      LEFT JOIN chuc_vu cv ON nv.chuc_vu_id = cv.id
      WHERE nv.id = ?
    `, [myNvId]);

    const [myPay] = await db.execute(`
      SELECT * FROM bang_luong 
      WHERE nhan_vien_id = ? 
      ORDER BY nam DESC, thang DESC 
      LIMIT 1
    `, [myNvId]);

    myInfo = {
      nhanVien: myStaff[0] || null,
      bangLuongGanNhat: myPay[0] || null
    };
  }

  const payload = {
    // Thông tin phục vụ Báo cáo nhân sự & Phân tích chuyên sâu
    metrics: {
      totalStaff,
      activeStaff,
      hiring: {
        count: hiringCount,
        trend: hiringTrend
      },
      turnover: {
        rate: turnoverRate,
        trend: turnoverTrend
      }
    },
    payroll,
    charts: {
      history: bienDong12Thang,
      departmentDistribution: deptWithPct,
      chucVuDistribution: chucVuDistribution || [],
      kpis: deptKpis
    },
    recentStaff: topStaff,
    isTruongPhong: quyen === 'truongphong',
    tenPhongBan,
    maPhongBan,
    phongBanId: myPbId,

    // Thông tin phục vụ Dashboard
    ngayHienTai: homNay,
    thang: m,
    nam: y,
    quyen,
    kpi: {
      tongNhanVien: totalStaff,
      dangLamViec: activeStaff,
      coMatHomNay: diLamHom,
      diMuonHomNay: diMuonHom,
      nghiPhepHomNay: nghiPhepHom,
      vangMatHomNay: vangHom,
      donChoDuyet,
      hdSapHetHan
    },
    tiLeChamCong: {
      diLamDungGio: diDungGio,
      diMuon: diMuonHom,
      nghiPhep: nghiPhepHom,
      vangKhongPhep: vangHom,
      thieuGio: thieuGioHom,
      chuaChamCong: chuaChamCongHom,
      tongQuanso: activeStaff
    },
    theoPhongBan: deptWithPct.map(p => ({
      id: p.id,
      label: p.label || p.ten_phong_ban,
      ten_phong_ban: p.ten_phong_ban || p.label,
      value: p.value,
      so_nhan_vien: p.so_nhan_vien || p.value || 0,
      ti_le: p.pct,
      pct: p.pct
    })),
    xuHuongChamCong: xuHuong7Ngay.map(x => ({
      ngay: x.ngay,
      thu: x.thu,
      di_lam: x.diLam,
      di_muon: x.diMuon,
      nghi_vang: x.nghiPhep + x.vang
    })),
    bienDongNhanSu: bienDong12Thang.map(b => ({
      thang_label: b.label,
      label: b.label,
      thang: b.thang,
      nam: b.nam,
      vao_lam: b.moi,
      nghi_viec: b.nghi,
      moi: b.moi,
      nghi: b.nghi
    })),
    canXuLy: {
      donNghiPhep: donNghiList,
      hopDongSapHetHan: hdList,
      chamCongBatThuong: chamCongBatThuong,
      tongSoViec: donNghiList.length + hdList.length + chamCongBatThuong.length
    },
    nhanVienMoi: topStaff,
    hoatDongGanDay: recentActs.map(a => ({
      id: a.id,
      hanh_dong: a.hanh_dong,
      doi_tuong: a.doi_tuong,
      thoi_gian: a.ngay_tao,
      nguoi_dung: a.nguoi_thuc_hien
    })),
    tongQuanLuong: {
      coQuyen: ['admin', 'giamdoc', 'truongphong'].includes(quyen),
      thang: m,
      nam: y,
      tongThucLinh: payroll?.tong_chi_luong || 0,
      tongPhuCap: payroll?.tong_phu_cap || 0,
      tongNhanVienCoLuong: payroll?.so_nhan_vien || 0,
      chuaChot: payroll?.da_chot ? 0 : (payroll?.so_nhan_vien || 0)
    },
    myInfo
  };

  return {
    ok: true,
    data: payload,
    ...payload
  };
}

/**
 * Lấy dữ liệu biến động nhân sự 12 tháng (FR44)
 */
async function layThongKeBienDong12Thang(contextUser = null) {
  const res = await layDashboardTongHop(null, null, contextUser);
  return res.charts?.history || res.data?.charts?.history || [];
}

/**
 * Lấy KPI chuyên cần theo phòng ban (FR45)
 */
async function layThongKeKPIPhongBan(thang, nam, contextUser = null) {
  const res = await layDashboardTongHop(thang, nam, contextUser);
  return res.charts?.kpis || res.data?.charts?.kpis || [];
}

/**
 * Lấy tỉ lệ nghỉ việc và xu hướng (FR46)
 */
async function layTiLeNghiViec(thang, nam, contextUser = null) {
  const res = await layDashboardTongHop(thang, nam, contextUser);
  return res.metrics?.turnover || res.data?.metrics?.turnover || { rate: 0, trend: 0 };
}

module.exports = {
  layDashboardTongHop,
  layThongKeBienDong12Thang,
  layThongKeKPIPhongBan,
  layTiLeNghiViec
};
