/**
 * chamCong.js - Trang cham cong
 */

let ccPagination = { page: 1, pageSize: 20 };
let dsChamCongHienTai = [];

async function taiTrangChamCong(params = {}) {
  const container  = document.getElementById('cham-cong-page');
  const bayGio     = new Date();
  const thangHT    = bayGio.getMonth() + 1;
  const namHT      = bayGio.getFullYear();
  const dateLocal  = window.toInputDate(bayGio);
  const quyen        = window.trangThai.nguoiDung?.quyen || 'nhanvien';
  const isAdmin      = quyen === 'admin';
  const canLockMonth = isAdmin;
  const canViewList  = ['admin', 'truongphong', 'giamdoc'].includes(quyen);
  const canEditCC    = isAdmin;
  const canSelfCheckIn = ['nhanvien', 'thucTap', 'truongphong', 'giamdoc'].includes(quyen);

  // Nạp đồng thời các tài nguyên bằng Promise.all giúp mở trang tức thì và mượt mà
  const [dsNV, cs, dataKy] = await Promise.all([
    canViewList ? window.api.nhanVien.layDanhSach() : Promise.resolve([]),
    window.api.chinhSach.layHienTai(),
    window.api.chamCong.layKyDuLieu(),
    window.api.chamCong.kiemTraChamCongQuen().catch(() => {})
  ]);

  container.innerHTML = `
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">📅</div>
            Quản lý Công nhật & Thời gian làm việc
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px" id="cc-policy-subtitle">
            Ca chuẩn ${(cs.gio_vao_chuan||'08:00:00').substring(0,5)} - ${(cs.gio_ra_chuan||'17:00:00').substring(0,5)} (Nghỉ trưa ${(cs.nghi_trua_bat_dau||'12:00:00').substring(0,5)} - ${(cs.nghi_trua_ket_thuc||'13:00:00').substring(0,5)}, ${parseFloat(cs.so_gio_chuan_ngay||8).toFixed(1)}h/ngày) • Lịch ${cs.che_do_lam_viec === '5_NGAY' ? '5 ngày/tuần (Nghỉ T7, CN)' : '6 ngày/tuần (Nghỉ CN)'}
          </div>
        </div>
        <div class="flex gap-8" id="cc-header-actions">
           ${isAdmin ? `<button class="btn btn-secondary" id="btn-cc-chinh-sach" style="border-radius:10px; font-weight:700; height:38px" title="Cấu hình chính sách làm việc và ngày lễ">⚙️ Chính sách ca làm</button>` : ''}
           ${canViewList ? `
               <button class="btn btn-secondary" id="btn-tu-dong-cong" style="border-radius:10px; font-weight:700; height:38px" title="Tự động đồng bộ và tạo công đến ngày hôm nay khi sang ngày mới">⚡ Đồng bộ công hôm nay</button>
           ` : ''}
           ${canLockMonth ? `<button class="btn btn-warning" id="btn-chot-cong-thang" style="border-radius:10px; font-weight:700; height:38px">🔒 Khóa biểu công tháng</button>` : ''}
           ${canSelfCheckIn ? `
               <button class="btn btn-success" id="btn-vao-lam" style="border-radius:10px; font-weight:700; height:38px">☀️ Check-in (Vào ca)</button>
               <button class="btn btn-warning" id="btn-ra-ve" style="border-radius:10px; font-weight:700; height:38px">🌙 Check-out (Tan ca)</button>
           ` : ''}
        </div>
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid" style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:16px">
        <select class="toolbar-select" id="cc-filter-mode" style="min-width:135px">
          <option value="thang">📅 Theo tháng</option>
          <option value="tuan">📆 Theo tuần</option>
          <option value="ngay">⏱️ Theo ngày</option>
        </select>

        <div id="cc-group-thang" style="display:flex; gap:8px">
          <select class="toolbar-select" id="cc-filter-thang" style="min-width:110px"></select>
          <select class="toolbar-select" id="cc-filter-nam" style="min-width:105px"></select>
        </div>

        <div id="cc-group-ngay" style="display:none">
          <input type="date" class="toolbar-select" id="cc-filter-date" value="${dateLocal}" style="min-width:145px">
        </div>

        ${canViewList ? `
        <select class="toolbar-select" id="cc-filter-nv" style="min-width:190px">
          <option value="">👤 ${quyen === 'truongphong' ? 'Tất cả nhân sự phòng ban' : 'Tất cả nhân sự'}</option>
          ${dsNV.map(nv => `<option value="${nv.id}" ${parseInt(params.nhanVienId)===nv.id?'selected':''}>${window.escapeHTML(nv.ho_ten)} (${nv.ma_nhan_vien})</option>`).join('')}
        </select>

        <div class="toolbar-search-wrap" style="flex:1; min-width:200px">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="cc-search" placeholder="Tìm kiếm theo họ tên hoặc mã nhân viên..." style="width:100%">
        </div>
        ` : ''}

        <button class="toolbar-btn-refresh" id="btn-loc-cc" title="Tra cứu dữ liệu chấm công">
          <span>🔍</span> Tra cứu
        </button>
      </div>

      <!-- Thong ke nhanh KPI -->
      <div id="cc-stats" style="margin-bottom:16px"></div>

      <!-- Bang du lieu -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:hidden">
        <table class="data-table" style="width:100%; table-layout:fixed">
          <thead><tr>
            <th style="width:11%; text-align:left">Ngày</th>
            ${canViewList ? '<th style="width:18%; text-align:left">Nhân sự</th>' : ''}
            <th style="width:13%; text-align:left">Trạng thái</th>
            <th style="width:14%; text-align:center">Giờ vào → Ra</th>
            <th style="width:9%; text-align:center">Tổng giờ</th>
            <th style="width:9%; text-align:center" title="Số giờ làm thêm / tăng ca ghi nhận">Tăng ca</th>
            <th style="width:${canViewList ? '18%' : '34%'}; text-align:left">Ghi chú</th>
            ${canViewList ? '<th style="width:85px; text-align:center">Thao tác</th>' : ''}
          </tr></thead>
          <tbody id="cc-table-body">
            <tr><td colspan="${canViewList ? 8 : 6}" style="text-align:center;padding:24px">
              <p class="text-muted">Đang tải dữ liệu chấm công...</p>
            </td></tr>
          </tbody>
          <tfoot id="cc-table-foot" style="background:#f8fafc; border-top:2px solid var(--n-200); font-weight:700">
          </tfoot>
        </table>
      </div>
      <div id="cc-pagination"></div>
    </div>
  `;

  // Su kien
  // Su kien thay doi che do xem
  const modeSel = document.getElementById('cc-filter-mode');
  const groupThang = document.getElementById('cc-group-thang');
  const groupNgay = document.getElementById('cc-group-ngay');

  modeSel.addEventListener('change', (e) => {
    const mode = e.target.value;
    if (mode === 'thang') {
      groupThang.style.display = 'flex';
      groupNgay.style.display = 'none';
    } else {
      groupThang.style.display = 'none';
      groupNgay.style.display = 'flex';
    }
    ccPagination.page = 1;
    taiDanhSachCC();
  });

  document.getElementById('cc-filter-thang').addEventListener('change', () => { ccPagination.page = 1; taiDanhSachCC(); });
  document.getElementById('cc-filter-nam').addEventListener('change', taiDanhSachCC);

  // Khoi tao ky du lieu roi tai data
  window.initKyDuLieuSelects(dataKy, 'cc-filter-nam', 'cc-filter-thang');
  
  await taiDanhSachCC();

  document.getElementById('cc-filter-date').addEventListener('change', () => { ccPagination.page = 1; taiDanhSachCC(); });
  document.getElementById('cc-search')?.addEventListener('input', window.debounce(() => { ccPagination.page = 1; taiDanhSachCC(); }, 500));
  
  document.getElementById('btn-loc-cc').addEventListener('click', () => { ccPagination.page = 1; taiDanhSachCC(); });
  if (canViewList) {
    document.getElementById('cc-filter-nv')?.addEventListener('change', () => { ccPagination.page = 1; taiDanhSachCC(); });

    document.getElementById('btn-tu-dong-cong')?.addEventListener('click', async () => {
      const thang = parseInt(document.getElementById('cc-filter-thang')?.value) || (new Date().getMonth() + 1);
      const nam = parseInt(document.getElementById('cc-filter-nam')?.value) || new Date().getFullYear();
      window.hienToast('Đang đồng bộ công nhật đến ngày hôm nay và chuẩn bị ngày tiếp theo...', 'info');
      const kq = await window.api.chamCong.chamCongDenHomNay({ thang, nam });
      if (kq.ok) {
        window.hienToast(kq.thongBao || 'Đã đồng bộ công đến ngày hôm nay thành công!', 'success');
        taiDanhSachCC();
      } else {
        window.hienToast(kq.loi, 'error');
      }
    });
  }
  if (isAdmin) {
    document.getElementById('btn-cc-chinh-sach')?.addEventListener('click', () => {
      if (typeof window.hienModalChinhSach === 'function') {
        window.hienModalChinhSach('cs');
      }
    });
  }
  if (canLockMonth) {
    document.getElementById('btn-chot-cong-thang')?.addEventListener('click', thucHienChotCong);
  }
  if (canSelfCheckIn) {
    document.getElementById('btn-vao-lam')?.addEventListener('click', () => tuChamCong('vao'));
    document.getElementById('btn-ra-ve')?.addEventListener('click', () => tuChamCong('ra'));
  }
}

async function taiDanhSachCC() {
  const body    = document.getElementById('cc-table-body');
  const statsEl = document.getElementById('cc-stats');
  const quyen   = window.trangThai.nguoiDung?.quyen || 'nhanvien';
  const isAdmin = quyen === 'admin';
  const canLockMonth = isAdmin;
  const canViewList  = ['admin', 'truongphong', 'giamdoc'].includes(quyen);
  const canEditCC    = isAdmin;

  if (!body) return;
  body.innerHTML = `<tr><td colspan="${canViewList?7:5}" style="text-align:center;padding:24px"><div class="spinner" style="margin:0 auto"></div></td></tr>`;

  const mode  = document.getElementById('cc-filter-mode')?.value || 'thang';
  const thang = parseInt(document.getElementById('cc-filter-thang')?.value) || (new Date().getMonth()+1);
  const nam   = parseInt(document.getElementById('cc-filter-nam')?.value)   || new Date().getFullYear();
  const date  = document.getElementById('cc-filter-date')?.value;
  const search = document.getElementById('cc-search')?.value.trim();
  const myNvId = window.trangThai.nguoiDung?.nhan_vien_id || '';
  // Trưởng phòng/admin: mặc định xem toàn phòng ban (filter rỗng)
  // Giám đốc: mặc định xem toàn bộ công ty (filter rỗng)
  // Nhân viên: luôn xem của bản thân
  const filterDropdownVal = canViewList ? (document.getElementById('cc-filter-nv')?.value ?? '') : '';
  const nvId = canViewList ? filterDropdownVal : myNvId;

  const filter = { page: ccPagination.page, pageSize: ccPagination.pageSize };
  if (nvId) filter.nhanVienId = parseInt(nvId);
  if (search) filter.tuKhoa = search;

  if (mode === 'thang') {
    filter.thang = thang;
    filter.nam = nam;
  } else if (mode === 'ngay') {
    filter.ngay = date || window.toInputDate(new Date());
  } else if (mode === 'tuan') {
    // Tinh khoang 7 ngay tu ngay chon
    let startDate = date ? new Date(date) : new Date();
    if (isNaN(startDate.getTime())) startDate = new Date();
    
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    
    filter.tuNgay = window.toInputDate(startDate);
    filter.denNgay = window.toInputDate(endDate);
  }

  try {
    const result = await window.api.chamCong.layLichSu(filter);
    const ds = result.rows || [];
    dsChamCongHienTai = ds;
    const stats = result.stats || {};

    // Thong ke nhanh - Su dung du lieu tong hop tu Backend
    const soDoLam   = (stats.diLam || 0) + (stats.diMuon || 0) + (stats.congTac || 0) + (stats.veSom || 0) + (stats.tangCa || 0) + (stats.thieuCheckIn || 0) + (stats.thieuCheckOut || 0);
    const soMuon    = stats.diMuon || 0;
    const soNghi    = stats.nghi || 0;
    const soNghiPhep= stats.nghiPhep || 0;
    const tongGioOT = parseFloat(stats.tongGioTangCa || 0);
    const soLanOT   = parseInt(stats.soLanTangCa || 0);

    if (statsEl) statsEl.innerHTML = `
      <div class="kpi-stats-grid">
        <div class="kpi-stat-card green" title="Số ngày công làm việc thực tế trong kỳ">
          <div class="kpi-stat-info">
            <div class="kpi-stat-label">Công thực tế</div>
            <div class="kpi-stat-num" style="color:#16a34a">${soDoLam}</div>
            <div class="kpi-stat-sub">Ngày làm việc ghi nhận</div>
          </div>
          <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">✅</div>
        </div>

        <div class="kpi-stat-card amber" title="Số lần đi trễ hoặc về sớm">
          <div class="kpi-stat-info">
            <div class="kpi-stat-label">Đi muộn / Về sớm</div>
            <div class="kpi-stat-num" style="color:#d97706">${soMuon}</div>
            <div class="kpi-stat-sub">Số lần phát sinh trễ</div>
          </div>
          <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">⏰</div>
        </div>

        <div class="kpi-stat-card red" title="Số ngày vắng mặt không phép">
          <div class="kpi-stat-info">
            <div class="kpi-stat-label">Vắng mặt</div>
            <div class="kpi-stat-num" style="color:#dc2626">${soNghi}</div>
            <div class="kpi-stat-sub">Không có công nhật</div>
          </div>
          <div class="kpi-stat-icon-wrap" style="background:#fee2e2; color:#dc2626">❌</div>
        </div>

        <div class="kpi-stat-card blue" title="Số ngày nghỉ phép có đăng ký hợp lệ">
          <div class="kpi-stat-info">
            <div class="kpi-stat-label">Nghỉ phép hợp lệ</div>
            <div class="kpi-stat-num" style="color:#0284c7">${soNghiPhep}</div>
            <div class="kpi-stat-sub">Đã được phê duyệt</div>
          </div>
          <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">🏖️</div>
        </div>

        <div class="kpi-stat-card purple" title="Tổng số giờ làm thêm / tăng ca ghi nhận trong kỳ">
          <div class="kpi-stat-info">
            <div class="kpi-stat-label">Giờ tăng ca (OT)</div>
            <div class="kpi-stat-num" style="color:#7c3aed">${tongGioOT.toFixed(1)}h</div>
            <div class="kpi-stat-sub">${soLanOT} lượt làm thêm</div>
          </div>
          <div class="kpi-stat-icon-wrap" style="background:#f3e8ff; color:#7c3aed">⚡</div>
        </div>
      </div>
    `;

    // Lay trang thai chot cong
    const stt = await window.api.chamCong.layTrangThaiThang(thang, nam);
    const isChot = stt && stt.chot_cong;

    // Cap nhat giao dien tuy theo trang thai chot
    if (canLockMonth) {
      const btnChot = document.getElementById('btn-chot-cong-thang');
      if (btnChot) {
        if (isChot) {
          btnChot.innerHTML = '🔓 Mở khóa biểu công';
          btnChot.className = 'btn btn-secondary';
          const now = new Date();
          const ngayHT = now.getDate();
          const thangHT = now.getMonth() + 1;
          const namHT = now.getFullYear();
          const thangSau = (thang === 12) ? 1 : (thang + 1);
          const namSau = (thang === 12) ? (nam + 1) : nam;
          const trongHanMo = (thangHT === thangSau && namHT === namSau && ngayHT >= 1 && ngayHT <= 3);
          if (!trongHanMo) {
            btnChot.title = `Biểu công tháng ${thang}/${nam} chỉ được phép mở từ ngày 01 đến ngày 03 của tháng ${thangSau}/${namSau}.`;
          } else {
            btnChot.title = `Nhấn để mở khóa biểu công tháng ${thang}/${nam}`;
          }
        } else {
          btnChot.innerHTML = '🔒 Khóa biểu công tháng';
          btnChot.className = 'btn btn-warning';
          btnChot.title = `Nhấn để khóa biểu công tháng ${thang}/${nam}`;
        }
      }
    }
    // Cập nhật trạng thái nút check-in/check-out cho tất cả người dùng
    const btnVao = document.getElementById('btn-vao-lam');
    const btnRa = document.getElementById('btn-ra-ve');
    if (btnVao) btnVao.disabled = isChot;
    if (btnRa) btnRa.disabled = isChot;

    if (myNvId && !isChot) {
      const homNayYMD = window.toInputDate(new Date());
      const ccHomNay = ds.find(r => String(r.nhan_vien_id) === String(myNvId) && (r.ngay_chuan === homNayYMD || String(r.ngay).substring(0, 10) === homNayYMD));
      if (ccHomNay) {
        const daCoGioVao = ccHomNay.gio_vao && ccHomNay.gio_vao.substring(0, 5) !== '00:00';
        const daCoGioRa = ccHomNay.gio_ra && ccHomNay.gio_ra.substring(0, 5) !== '00:00';
        if (btnVao) {
          if (daCoGioVao && daCoGioRa) {
            btnVao.innerHTML = '✅ Đã chấm công hôm nay';
            btnVao.className = 'btn btn-secondary';
            btnVao.title = `Hôm nay bạn đã hoàn thành ca làm việc (${ccHomNay.gio_vao.substring(0, 5)} - ${ccHomNay.gio_ra.substring(0, 5)}). Nhấn để xem lại thông báo.`;
          } else if (daCoGioVao) {
            btnVao.innerHTML = `✅ Đã vào ca (${ccHomNay.gio_vao.substring(0, 5)})`;
            btnVao.className = 'btn btn-outline-success';
            btnVao.title = `Bạn đã chấm công vào làm hôm nay lúc ${ccHomNay.gio_vao.substring(0, 5)}. Nhấn để xem lại thông báo.`;
          }
        }
        if (btnRa && daCoGioRa) {
          btnRa.innerHTML = `🌙 Đã tan ca (${ccHomNay.gio_ra.substring(0, 5)})`;
          btnRa.className = 'btn btn-secondary';
          btnRa.title = `Bạn đã kết thúc ca làm việc hôm nay lúc ${ccHomNay.gio_ra.substring(0, 5)}.`;
        }
      }
    }

    const footEl = document.getElementById('cc-table-foot');

    if (ds.length === 0) {
      if (footEl) footEl.innerHTML = '';
      body.innerHTML = `<tr><td colspan="${canViewList?8:6}"><div class="empty-state"><div class="empty-icon">📅</div><h3>Chưa có dữ liệu chấm công</h3></div>${isChot ? '<p class="badge badge-warning">Tháng này đã chốt công</p>' : ''}</td></tr>`;
      return;
    }

    body.innerHTML = ds.map(cc => {
      if (cc.ngay_chuan) cc.ngay = cc.ngay_chuan;
      const rowClass = cc.is_weekend ? 'weekend-row' : '';
      const badgeClass = `badge badge-${cc.badge_type || 'gray'} no-dot`;
      
      // Time display - merged into one column
      const gioVao = cc.gio_vao ? cc.gio_vao.substring(0,5) : null;
      const gioRaRaw = cc.gio_ra ? cc.gio_ra.substring(0,5) : null;
      // "00:00" nghĩa là chưa checkout (dữ liệu lỗi hoặc chưa có) → hiển thị "?"
      const gioRa = (gioRaRaw && gioRaRaw !== '00:00') ? gioRaRaw : null;
      const timeDisplay = gioVao
        ? `<span style="font-weight:600;color:var(--text-primary)">${gioVao}</span>
           <span style="color:var(--text-muted);margin:0 4px">→</span>
           <span style="font-weight:600;color:${!gioRa?'var(--warning)':'var(--text-primary)'}">${gioRa || '?'}</span>`
        : `<span style="color:var(--text-muted)">—</span>`;

      // Hours display
      const soGio = cc.so_gio_lam !== null ? Number(cc.so_gio_lam) : null;
      let gioColor = '#64748b';
      let gioBg = '#f1f5f9';
      if (soGio !== null) {
        if (soGio >= 8) { gioColor = '#16a34a'; gioBg = '#f0fdf4'; }
        else if (soGio >= 4) { gioColor = '#d97706'; gioBg = '#fffbeb'; }
        else if (soGio > 0) { gioColor = '#ef4444'; gioBg = '#fef2f2'; }
      }
      const gioDisplay = soGio !== null
        ? `<span style="display:inline-flex;align-items:center;gap:2px;background:${gioBg};color:${gioColor};font-weight:700;font-size:12px;padding:3px 8px;border-radius:8px">${soGio.toFixed(1)}h</span>`
        : '<span style="color:var(--text-muted)">—</span>';

      // Overtime display (So gio tang ca moi dong)
      const gioTangCa = (cc.gio_tang_ca !== null && cc.gio_tang_ca !== undefined) ? Number(cc.gio_tang_ca) : 0;
      const tangCaDisplay = gioTangCa > 0
        ? `<span style="display:inline-flex;align-items:center;gap:3px;background:#fef3c7;color:#b45309;font-weight:700;font-size:12px;padding:3px 8px;border-radius:8px;border:1px solid #fde68a" title="${gioTangCa.toFixed(1)} giờ làm thêm / tăng ca">⚡ +${gioTangCa.toFixed(1)}h</span>`
        : `<span style="color:var(--text-muted);font-size:12px">—</span>`;

      // Lý do nghỉ / Ghi chú hiển thị trực quan
      let ghiChuHtml = `<div>${window.escapeHTML(cc.ghi_chu || '—')}</div>`;
      if (cc.trang_thai === 'nghiPhep') {
        ghiChuHtml = `<div style="color:#0284c7;font-weight:600">🏖️ ${window.escapeHTML(cc.ghi_chu || 'Nghỉ phép hưởng lương')}</div>`;
      } else if (cc.trang_thai === 'khongLuong') {
        ghiChuHtml = `<div style="color:#d97706;font-weight:600">📝 ${window.escapeHTML(cc.ghi_chu || 'Nghỉ không lương (Đã duyệt)')}</div>`;
      } else if (cc.trang_thai === 'ngayLe') {
        ghiChuHtml = `<div style="color:#16a34a;font-weight:600">🎉 ${window.escapeHTML(cc.ghi_chu || 'Nghỉ lễ hưởng 100% lương')}</div>`;
      } else if (cc.trang_thai === 'nghiTuan') {
        ghiChuHtml = `<div style="color:#64748b;font-weight:500">☕ ${window.escapeHTML(cc.ghi_chu || 'Nghỉ hàng tuần (Chủ Nhật)')}</div>`;
      } else if (cc.trang_thai === 'nghi') {
        ghiChuHtml = `<div style="color:#dc2626;font-weight:600">❌ ${window.escapeHTML(cc.ghi_chu || 'Vắng mặt không phép (Không có dữ liệu check-in)')}</div>`;
      } else if (cc.trang_thai === 'chuaChamCong') {
        ghiChuHtml = `<div style="color:#7c3aed;font-style:italic">⏳ ${window.escapeHTML(cc.ghi_chu || 'Kế hoạch làm việc (Chưa đến ca)')}</div>`;
      }

      const duocPhepSua = isAdmin && !isChot;

      return `
        <tr class="${rowClass} ${duocPhepSua ? 'clickable-row' : ''}" 
            ${duocPhepSua ? `onclick="hienFormSuaCC(${cc.id})"` : ''}>
          <td>
            <div style="font-weight:700;font-size:13px;color:var(--text-primary)">${window.dinhDangNgay(cc.ngay)}</div>
            ${cc.is_weekend ? `<div style="font-size:10px;color:var(--text-muted);margin-top:1px">${cc.day_name}</div>` : ''}
          </td>
          ${canViewList ? `<td>
            <div style="font-weight:700;color:var(--text-primary);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${cc.ho_ten}">${cc.ho_ten}</div>
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;margin-top:1px">${cc.ma_nhan_vien}</div>
          </td>` : ''}
          <td>
            <span class="${badgeClass}">${cc.trang_thai_hien_thi || cc.trang_thai}</span>
            ${(cc.can_xac_minh || cc.trang_thai === 'thieuCheckIn' || cc.trang_thai === 'thieuCheckOut')
              ? `<div style="margin-top:3px"><span class="badge badge-danger no-dot" style="font-size:10px;padding:2px 5px">⚠️ Cần xác minh</span></div>`
              : ''}
          </td>
          <td style="text-align:center">${timeDisplay}</td>
          <td style="text-align:center">${gioDisplay}</td>
          <td style="text-align:center">${tangCaDisplay}</td>
          <td style="font-size:12px;overflow:hidden;text-overflow:ellipsis" title="${window.escapeHTML(cc.ghi_chu || '')}">
            ${ghiChuHtml}
            ${cc.nguoi_dieu_chinh ? `<div style="font-size:10.5px;color:#0284c7;margin-top:2px" title="${window.escapeHTML(cc.ly_do_dieu_chinh || '')}">✍️ ${window.escapeHTML(cc.nguoi_dieu_chinh)}: ${window.escapeHTML(cc.ly_do_dieu_chinh || 'Đã xác minh')}</div>` : ''}
          </td>
          ${canViewList ? `<td onclick="event.stopPropagation()" style="text-align:center; padding:6px 4px">
            ${duocPhepSua ? `<div class="table-actions">
                  <button class="btn-action-table edit" onclick="hienFormSuaCC(${cc.id})" title="Điều chỉnh chấm công & giải trình">
                    ✏️ Sửa
                  </button>
                 </div>`
              : (isAdmin && isChot 
                  ? '<span style="color:var(--n-400); font-size:12px; font-weight:600" title="Biểu công tháng đã chốt khóa, không thể chỉnh sửa">🔒 Đã khóa</span>'
                  : '<span style="color:var(--n-400); font-size:12px">—</span>')
            }
          </td>` : ''}
        </tr>
      `;
    }).join('');

    // Hien thi tong ket tren thanh footer border cua bang
    if (footEl) {
      const tongGioTrang = ds.reduce((sum, r) => sum + (Number(r.so_gio_lam) || 0), 0);
      const tongTangCaTrang = ds.reduce((sum, r) => sum + (Number(r.gio_tang_ca) || 0), 0);
      footEl.innerHTML = `
        <tr>
          <td colspan="${canViewList ? 4 : 3}" style="text-align:right; padding:10px 14px; color:var(--n-600); font-size:12px">
            Tổng cộng trang này (${ds.length} dòng):
          </td>
          <td style="text-align:center; padding:10px 4px; color:var(--n-900); font-size:12.5px">
            ${tongGioTrang.toFixed(1)}h
          </td>
          <td style="text-align:center; padding:10px 4px; color:#b45309; font-size:12.5px">
            ${tongTangCaTrang > 0 ? `⚡ +${tongTangCaTrang.toFixed(1)}h` : '—'}
          </td>
          <td colspan="${canViewList ? 2 : 1}"></td>
        </tr>
      `;
    }

    renderPagination('cc-pagination', result, (newPage) => {
      ccPagination.page = newPage;
      taiDanhSachCC();
    });
  } catch (err) {
    body.innerHTML = `<tr><td colspan="${canViewList?7:5}"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

async function tuChamCong(loai) {
  const nvId = window.trangThai.nguoiDung?.nhan_vien_id;
  if (!nvId) {
    window.hienToast('Tài khoản chưa liên kết với hồ sơ nhân viên. Vui lòng liên hệ Admin.', 'warning');
    return;
  }
  const ngay = window.toInputDate(new Date());
  const gio  = new Date().toTimeString().substring(0, 5);

  // Lay thong tin CC hom nay (neu co)
  const cu = await window.api.chamCong.layNgay(nvId, ngay);

  const daCoGioVao = cu?.gio_vao && cu.gio_vao.substring(0, 5) !== '00:00';
  const daCoGioRa = cu?.gio_ra && cu.gio_ra.substring(0, 5) !== '00:00';

  // Thông báo nếu đã chấm công ngày hôm nay rồi
  if (daCoGioVao && daCoGioRa) {
    window.hienToast(`Bạn đã chấm công ngày hôm nay rồi! Ca làm việc hôm nay đã kết thúc lúc ${cu.gio_ra.substring(0, 5)}.`, 'warning');
    return;
  }

  if (loai === 'vao') {
    if (daCoGioVao) {
      window.hienToast(`Bạn đã chấm công ngày hôm nay rồi! (Đã Check-in vào ca lúc ${cu.gio_vao.substring(0, 5)}).`, 'info');
      return;
    }
    if (cu && ['nghiPhep', 'ngayLe', 'nghiTuan'].includes(cu.trang_thai)) {
      window.hienToast(`Hôm nay là ngày nghỉ (${cu.ghi_chu || 'theo quy chế công ty'}), không cần chấm công vào ca!`, 'info');
      return;
    }
  }

  if (loai === 'ra') {
    if (daCoGioRa) {
      window.hienToast(`Bạn đã chấm công ngày hôm nay rồi! Ca làm việc hôm nay đã kết thúc lúc ${cu.gio_ra.substring(0, 5)}.`, 'warning');
      return;
    }
    if (!daCoGioVao) {
      window.hienToast('Bạn chưa chấm công vào làm ngày hôm nay!', 'warning');
      return;
    }
  }

  const data = {
    nhan_vien_id: nvId,
    ngay: ngay,
    gio_vao: cu?.gio_vao || (loai === 'vao' ? gio : null),
    gio_ra:  loai === 'ra' ? gio : (cu?.gio_ra || null),
    ghi_chu: cu?.ghi_chu || ''
  };

  const kq = await window.api.chamCong.ghiNhan(data);
  if (kq.ok) {
    window.hienToast(`Đã xác nhận ${loai === 'vao' ? 'bắt đầu làm việc' : 'kết thúc ca'} lúc ${gio}`, 'success');
    taiDanhSachCC();
  } else {
    window.hienToast(kq.loi || 'Có lỗi xảy ra', 'error');
  }
}

/**
 * Modal chấm công thủ công / ghi nhận công cho nhân sự (Dành cho Quản trị viên & Trưởng phòng)
 */
function hienModalChamCongNhanSu(dsNV = [], cs = {}) {
  const vaoChuan = (cs.gio_vao_chuan || '08:00:00').substring(0, 5);
  const raChuan  = (cs.gio_ra_chuan || '17:00:00').substring(0, 5);
  const dateLocal = window.toInputDate(new Date());

  window.moModal('➕ Ghi nhận Chấm công Nhân sự', `
    <div class="form-grid" style="grid-template-columns: 1fr 1fr; margin-bottom:12px">
      <div class="form-group">
        <label class="form-label">Chọn nhân sự <span style="color:#ef4444">*</span></label>
        <select class="form-control" id="them-cc-nv" style="font-weight:600">
          ${dsNV.map(nv => `<option value="${nv.id}">${window.escapeHTML(nv.ho_ten)} (${nv.ma_nhan_vien}) - ${window.escapeHTML(nv.ten_phong_ban || 'Ban Giám Đốc')}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Ngày chấm công <span style="color:#ef4444">*</span></label>
        <input type="date" class="form-control" id="them-cc-ngay" value="${dateLocal}" style="font-weight:600">
      </div>
    </div>
    <div class="form-group" style="margin-bottom:12px">
      <label class="form-label">Trạng thái công nhật</label>
      <select class="form-control" id="them-cc-tt" style="font-weight:600">
        <option value="diLam">☀️ Đi làm (1 công chuẩn)</option>
        <option value="diMuon">⏱️ Đi muộn (1 công)</option>
        <option value="veSom">🏃 Về sớm (1 công)</option>
        <option value="tangCa">⚡ Làm thêm / Tăng ca (1 công + OT)</option>
        <option value="nuaNgay">🌓 Làm nửa ngày (0.5 công)</option>
        <option value="congTac">✈️ Đi công tác (1 công)</option>
        <option value="nghiPhep">🏖️ Nghỉ phép hưởng lương (1 công)</option>
        <option value="khongLuong">📝 Nghỉ không lương (0 công)</option>
        <option value="nghi">❌ Nghỉ không phép / Vắng mặt</option>
      </select>
    </div>
    <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr; margin-bottom:12px">
      <div class="form-group">
        <label class="form-label">Giờ vào</label>
        <input type="time" class="form-control" id="them-cc-gio-vao" value="${vaoChuan}">
      </div>
      <div class="form-group">
        <label class="form-label">Giờ ra</label>
        <input type="time" class="form-control" id="them-cc-gio-ra" value="${raChuan}">
      </div>
      <div class="form-group">
        <label class="form-label">Giờ tăng ca (OT)</label>
        <input type="number" step="0.5" min="0" max="24" class="form-control" id="them-cc-ot" value="0">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Ghi chú công việc <span class="text-muted">(Tùy chọn)</span></label>
      <input type="text" class="form-control" id="them-cc-ghi-chu" placeholder="Ví dụ: Chấm công đúng giờ hôm nay, ca làm việc đầy đủ...">
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Hủy bỏ</button>
    <button class="btn btn-primary" id="btn-luu-them-cc">💾 Lưu Chấm công</button>
  `);

  const selTT = document.getElementById('them-cc-tt');
  const inpVao = document.getElementById('them-cc-gio-vao');
  const inpRa = document.getElementById('them-cc-gio-ra');
  const inpOT = document.getElementById('them-cc-ot');

  if (selTT) {
    selTT.addEventListener('change', () => {
      const val = selTT.value;
      if (['nghi', 'nghiPhep', 'khongLuong'].includes(val)) {
        inpVao.value = '';
        inpRa.value = '';
        inpOT.value = '0';
      } else if (val === 'nuaNgay') {
        inpVao.value = vaoChuan;
        inpRa.value = '12:00';
        inpOT.value = '0';
      } else {
        if (!inpVao.value) inpVao.value = vaoChuan;
        if (!inpRa.value) inpRa.value = raChuan;
      }
    });
  }

  document.getElementById('btn-luu-them-cc')?.addEventListener('click', async () => {
    const nvId = parseInt(document.getElementById('them-cc-nv')?.value);
    const ngay = document.getElementById('them-cc-ngay')?.value;
    const trangThai = selTT?.value || 'diLam';
    const gioVao = inpVao?.value || null;
    const gioRa = inpRa?.value || null;
    const gioTangCa = parseFloat(inpOT?.value) || 0;
    const ghiChu = document.getElementById('them-cc-ghi-chu')?.value.trim() || 'Ghi nhận chấm công hôm nay';

    if (!nvId) { window.hienToast('Vui lòng chọn nhân sự!', 'warning'); return; }
    if (!ngay) { window.hienToast('Vui lòng chọn ngày chấm công!', 'warning'); return; }
    if (gioVao && gioRa && gioRa <= gioVao) {
      window.hienToast(`Giờ ra (${gioRa}) phải lớn hơn giờ vào (${gioVao})`, 'error');
      return;
    }

    const btnLuu = document.getElementById('btn-luu-them-cc');
    btnLuu.disabled = true;
    btnLuu.textContent = '⏳ Đang lưu...';

    const res = await window.api.chamCong.ghiNhan({
      nhan_vien_id: nvId,
      ngay: ngay,
      gio_vao: gioVao,
      gio_ra: gioRa,
      gio_tang_ca: gioTangCa,
      trang_thai: trangThai,
      ghi_chu: ghiChu
    });

    if (res.ok) {
      window.hienToast('Ghi nhận chấm công thành công!', 'success');
      window.dongModal();
      taiDanhSachCC();
    } else {
      window.hienToast(res.loi || 'Không thể lưu chấm công', 'error');
      btnLuu.disabled = false;
      btnLuu.textContent = '💾 Lưu Chấm công';
    }
  });
}

async function hienFormSuaCC(param) {
  const quyen = window.trangThai.nguoiDung?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    window.hienToast('Chỉ Quản trị viên mới có quyền điều chỉnh chấm công!', 'error');
    return;
  }
  const cc = typeof param === 'object' ? param : dsChamCongHienTai.find(c => String(c.id) === String(param));
  if (!cc) return;

  // Kiểm tra nếu biểu công tháng đã chốt khóa thì không cho phép sửa
  const ngayStr = cc.ngay_chuan || (cc.ngay instanceof Date 
    ? `${cc.ngay.getFullYear()}-${String(cc.ngay.getMonth() + 1).padStart(2, '0')}-${String(cc.ngay.getDate()).padStart(2, '0')}`
    : String(cc.ngay).substring(0, 10));
  const [namCC, thangCC] = ngayStr.split('-').map(Number);
  const sttThang = await window.api.chamCong.layTrangThaiThang(thangCC, namCC);
  if (sttThang && sttThang.chot_cong) {
    window.hienToast(`Biểu công tháng ${thangCC}/${namCC} đã được khóa (chốt công). Không thể chỉnh sửa khi biểu công đang khóa!`, 'warning');
    return;
  }

  const cs = await window.api.chinhSach.layHienTai();
  const vaoChuan = (cs.gio_vao_chuan || '08:00:00').substring(0,5);
  const raChuan = (cs.gio_ra_chuan || '17:00:00').substring(0,5);

  const lichSuDieuChinhHtml = cc.nguoi_dieu_chinh ? `
    <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px">
      <div style="font-weight:700;color:#0369a1">ℹ️ Lịch sử điều chỉnh trước:</div>
      <div style="color:#0284c7;margin-top:2px">Người điều chỉnh: <b>${window.escapeHTML(cc.nguoi_dieu_chinh)}</b></div>
      <div style="color:#0369a1;margin-top:2px">Lý do: <i>${window.escapeHTML(cc.ly_do_dieu_chinh || 'Không có')}</i></div>
    </div>
  ` : '';

  window.moModal(`✏️ Điều chỉnh công & Xác minh: ${cc.ho_ten || ''} (${window.dinhDangNgay(cc.ngay)})`, `
    ${lichSuDieuChinhHtml}
    <div class="form-grid">
      <div class="form-group">
        <label class="form-label">Nhân sự</label>
        <input type="text" class="form-control" value="${cc.ho_ten || ''} (${cc.ma_nhan_vien || ''})" readonly>
      </div>
      <div class="form-group">
        <label class="form-label">Ngày chấm công</label>
        <input type="date" class="form-control" value="${window.toInputDate(cc.ngay)}" readonly>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Trạng thái công nhật</label>
      <select class="form-control" id="sua-cc-tt">
        <option value="diLam" ${cc.trang_thai==='diLam'?'selected':''}>Đi làm (1 công)</option>
        <option value="diMuon" ${cc.trang_thai==='diMuon'?'selected':''}>Đi muộn (1 công)</option>
        <option value="veSom" ${cc.trang_thai==='veSom'?'selected':''}>Về sớm (1 công)</option>
        <option value="tangCa" ${cc.trang_thai==='tangCa'?'selected':''}>Tăng ca (1 công + OT)</option>
        <option value="nuaNgay" ${cc.trang_thai==='nuaNgay'?'selected':''}>Làm nửa ngày (0.5 công)</option>
        <option value="nghiPhep" ${cc.trang_thai==='nghiPhep'?'selected':''}>Nghỉ phép hưởng lương (1 công)</option>
        <option value="khongLuong" ${cc.trang_thai==='khongLuong'?'selected':''}>Nghỉ không lương (0 công - không phạt)</option>
        <option value="nghi" ${cc.trang_thai==='nghi'?'selected':''}>Nghỉ không phép / Vắng mặt (Phạt trừ tiền)</option>
        <option value="congTac" ${cc.trang_thai==='congTac'?'selected':''}>Công tác (1 công)</option>
        <option value="ngayLe" ${cc.trang_thai==='ngayLe'?'selected':''}>Nghỉ lễ hưởng lương (1 công)</option>
        <option value="nghiTuan" ${cc.trang_thai==='nghiTuan'?'selected':''}>Nghỉ hằng tuần (Chủ nhật / Thứ 7)</option>
        <option value="thieuCheckIn" ${cc.trang_thai==='thieuCheckIn'?'selected':''}>Thiếu giờ vào (Chờ xác minh)</option>
        <option value="thieuCheckOut" ${cc.trang_thai==='thieuCheckOut'?'selected':''}>Thiếu giờ ra (Chờ xác minh)</option>
      </select>
    </div>
    <div class="form-grid" style="grid-template-columns: 1fr 1fr 1fr">
      <div class="form-group">
        <label class="form-label">Giờ vào</label>
        <input type="time" class="form-control" id="sua-cc-gio-vao" value="${cc.gio_vao ? cc.gio_vao.substring(0,5) : (['nghi','nghiPhep','khongLuong','ngayLe','nghiTuan','chuaChamCong'].includes(cc.trang_thai) ? '' : vaoChuan)}">
      </div>
      <div class="form-group">
        <label class="form-label">Giờ ra</label>
        <input type="time" class="form-control" id="sua-cc-gio-ra" value="${(cc.gio_ra && cc.gio_ra.substring(0,5) !== '00:00') ? cc.gio_ra.substring(0,5) : (['nghi','nghiPhep','khongLuong','ngayLe','nghiTuan','chuaChamCong'].includes(cc.trang_thai) ? '' : raChuan)}">
      </div>
      <div class="form-group">
        <label class="form-label">Giờ tăng ca (OT)</label>
        <input type="number" step="0.5" min="0" max="24" class="form-control" id="sua-cc-gio-tang-ca" value="${parseFloat(cc.gio_tang_ca || 0)}">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Lý do điều chỉnh / Ghi chú xác minh <span class="text-muted">(Tùy chọn)</span></label>
      <textarea class="form-control" id="sua-cc-ly-do" rows="2" placeholder="Ví dụ: Ghi nhận công làm việc, xác minh qua camera...">${cc.trang_thai === 'chuaChamCong' ? 'Ghi nhận chấm công ca làm việc hôm nay' : ''}</textarea>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Hủy bỏ</button>
    <button class="btn btn-primary" id="btn-cap-nhat-cc">💾 Lưu & Xác minh công</button>
  `);

  const selTT = document.getElementById('sua-cc-tt');
  const inpVao = document.getElementById('sua-cc-gio-vao');
  const inpRa = document.getElementById('sua-cc-gio-ra');
  const inpOT = document.getElementById('sua-cc-gio-tang-ca');

  if (selTT) {
    selTT.addEventListener('change', () => {
      const val = selTT.value;
      if (['nghi', 'nghiPhep', 'khongLuong', 'ngayLe', 'nghiTuan', 'chuaChamCong'].includes(val)) {
        inpVao.value = '';
        inpRa.value = '';
        inpOT.value = '0';
      } else if (val === 'nuaNgay') {
        inpVao.value = vaoChuan;
        inpRa.value = '12:00';
        inpOT.value = '0';
      } else if (['diLam', 'diMuon', 'veSom', 'tangCa'].includes(val)) {
        if (!inpVao.value) inpVao.value = vaoChuan;
        if (!inpRa.value) inpRa.value = raChuan;
      }
    });
  }

  const btnLuu = document.getElementById('btn-cap-nhat-cc');
  btnLuu.addEventListener('click', async () => {
    const gioVao = inpVao.value;
    const gioRa  = inpRa.value;
    const gioTangCa = parseFloat(inpOT?.value) || 0;
    const trangThai = selTT.value;
    const lyDo = document.getElementById('sua-cc-ly-do').value.trim() || (cc.trang_thai === 'chuaChamCong' ? 'Ghi nhận chấm công ca làm việc hôm nay' : 'Cập nhật chấm công hôm nay');

    if (gioVao && gioRa && gioRa <= gioVao) {
      window.hienToast(`Giờ ra (${gioRa}) phải lớn hơn giờ vào (${gioVao})`, 'error');
      return;
    }

    const data = {
      id:           cc.id,
      nhan_vien_id: cc.nhan_vien_id,
      ngay:         window.toInputDate(cc.ngay),
      trang_thai:   trangThai,
      gio_vao:      gioVao || null,
      gio_ra:       gioRa || null,
      gio_tang_ca:  gioTangCa,
      ly_do_dieu_chinh: lyDo
    };

    btnLuu.disabled = true;
    btnLuu.textContent = '⏳ Đang lưu...';
    try {
      const kq = await window.api.chamCong.dieuChinh(data);
      if (kq.ok) {
        window.hienToast('Điều chỉnh và xác minh chấm công thành công!', 'success');
        window.dongModal();
        taiDanhSachCC();
      } else {
        window.hienToast(kq.loi || 'Không thể điều chỉnh chấm công.', 'error');
        btnLuu.disabled = false;
        btnLuu.textContent = '💾 Lưu & Xác minh công';
      }
    } catch (err) {
      window.hienToast(err.message || 'Lỗi kết nối máy chủ.', 'error');
      btnLuu.disabled = false;
      btnLuu.textContent = '💾 Lưu & Xác minh công';
    }
  });
}

function xoaYeuCauCC(id) {
  window.xacNhan('Xóa bản ghi chấm công?', 'Hành động này không thể hoàn tác.', async () => {
    const kq = await window.api.chamCong.xoa(id);
    if (kq.ok) {
      window.hienToast('Đã xóa!', 'success');
      taiDanhSachCC();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

async function thucHienChotCong() {
  const thang = parseInt(document.getElementById('cc-filter-thang').value);
  const nam   = parseInt(document.getElementById('cc-filter-nam').value);
  const stt   = await window.api.chamCong.layTrangThaiThang(thang, nam);
  const isChot = stt && stt.chot_cong;
  const isChotLuong = stt && stt.chot_luong;

  // Quy định: Chỉ cho phép khóa và mở biểu công trong 3 ngày đầu (1-3) hàng tháng
  const bayGio = new Date();
  const ngayHT = bayGio.getDate();
  const thangHT = bayGio.getMonth() + 1;
  const namHT = bayGio.getFullYear();
  const pad2 = n => String(n).padStart(2, '0');

  if (ngayHT < 1 || ngayHT > 3) {
    window.hienToast(
      `Quy định: Chỉ được phép ${isChot ? 'mở khóa' : 'khóa'} biểu công trong 3 ngày đầu (từ ngày 01 đến ngày 03) hàng tháng. Hôm nay là ngày ${pad2(ngayHT)}/${pad2(thangHT)}/${namHT}, không nằm trong khoảng thời gian cho phép.`,
      'error'
    );
    return;
  }

  // Khi mở biểu công: Kiểm tra nếu bảng lương đang khóa sổ thì không cho mở
  if (isChot && isChotLuong) {
    window.hienToast(`Bảng lương tháng ${thang}/${nam} đã bị khóa sổ. Không thể mở biểu công khi bảng lương đang khóa! Vui lòng mở khóa sổ bảng lương trước.`, 'warning');
    return;
  }

  const tieuDe = isChot ? 'Mở khóa biểu công?' : 'Xác nhận khóa biểu công?';
  const noiDung = isChot 
    ? `Dữ liệu công tháng ${thang}/${nam} sẽ được phép điều chỉnh lại.`
    : `Toàn bộ dữ liệu công nhật tháng ${thang}/${nam} sẽ bị khóa để phục vụ tính lương. Bạn có muốn tiếp tục?`;

  window.xacNhan(tieuDe, noiDung, async () => {
    const kq = await window.api.chamCong.chotCong(thang, nam, !isChot);
    if (kq.ok) {
      window.hienToast(`${isChot ? 'Đã mở khóa' : 'Đã chốt'} công tháng ${thang}/${nam}`, 'success');
      taiDanhSachCC();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  }, isChot ? 'info' : 'danger');
}

window.hienFormSuaCC = hienFormSuaCC;
window.xoaYeuCauCC   = xoaYeuCauCC;
window.thucHienChotCong = thucHienChotCong;
