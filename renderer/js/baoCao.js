/**
 * baoCao.js - Hệ thống Báo cáo Toàn diện (V6)
 * 4 Tabs: Nhân sự | Lương | Chấm công | Xuất báo cáo
 */

const thangHT = new Date().getMonth() + 1;
const namHT   = new Date().getFullYear();

// ============================================================
// KHỞI TẠO TRANG BÁO CÁO
// ============================================================
async function taiTrangBaoCao() {
  const container = document.getElementById('bao-cao-page');
  const user = window.trangThai?.nguoiDung;
  const isTP = user?.quyen === 'truongphong';
  const tenPB = user?.ten_phong_ban || '';

  container.innerHTML = `
    <!-- ===== TOOLBAR HEADER ===== -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04); background:#ffffff; padding:18px 22px; margin-bottom:16px">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:14px">
        <div style="display:flex; align-items:center; gap:12px">
          <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7; width:38px; height:38px; border-radius:10px; font-size:19px">📊</div>
          <div>
            <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
              Trung tâm Báo cáo & Phân tích ${isTP && tenPB ? `· <span style="color:#0284c7; font-weight:800">${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}</span>` : ''}
            </div>
            <div style="font-size:12px; color:var(--n-500); margin-top:2px">
              ${isTP && tenPB ? `Báo cáo phân tích chuyên sâu nội bộ ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : 'Phân tích tổng hợp nhân sự • Thu nhập tiền lương • Chấm công & Xuất dữ liệu'}
            </div>
          </div>
        </div>
        ${isTP && tenPB ? `
          <div>
            <div class="badge badge-purple" style="font-size:12px; padding:6px 12px; font-weight:700; display:inline-flex; align-items:center; gap:6px; border-radius:8px">
              <span>🔒</span>
              <span>Phạm vi: ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}</span>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- ===== TABS NAV ===== -->
      <div class="bc-tabs" style="margin-bottom:0">
        <button class="bc-tab active" data-tab="nhansu" id="tab-nhansu">
          <span>👥</span> <span>Nhân sự</span>
        </button>
        <button class="bc-tab" data-tab="luong" id="tab-luong">
          <span>💰</span> <span>Tiền lương</span>
        </button>
        <button class="bc-tab" data-tab="chamcong" id="tab-chamcong">
          <span>📅</span> <span>Chấm công</span>
        </button>
        <button class="bc-tab" data-tab="xuat" id="tab-xuat">
          <span>⬇️</span> <span>Xuất báo cáo</span>
        </button>
      </div>
    </div>

    <!-- ===== TAB PANELS ===== -->
    <div id="bc-panel-nhansu" class="bc-panel active"></div>
    <div id="bc-panel-luong"   class="bc-panel hidden"></div>
    <div id="bc-panel-chamcong" class="bc-panel hidden"></div>
    <div id="bc-panel-xuat"   class="bc-panel hidden"></div>
  `;

  // Sự kiện chuyển tab
  container.querySelectorAll('.bc-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.bc-tab').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.bc-panel').forEach(p => p.classList.add('hidden'));
      btn.classList.add('active');
      const panel = document.getElementById(`bc-panel-${btn.dataset.tab}`);
      panel.classList.remove('hidden');
      // Tab nhân sự luôn reload để cập nhật tỉ lệ nghỉ việc mới nhất
      if (btn.dataset.tab === 'nhansu') { renderTabNhanSu(); }
      // Các tab còn lại lazy load (chỉ tải lần đầu)
      if (btn.dataset.tab === 'luong'    && !panel._loaded) { panel._loaded = true; renderTabLuong(); }
      if (btn.dataset.tab === 'chamcong' && !panel._loaded) { panel._loaded = true; renderTabChamCong(); }
      if (btn.dataset.tab === 'xuat'     && !panel._loaded) { panel._loaded = true; renderTabXuat(); }
    });
  });

  // Load tab đầu tiên
  const p = document.getElementById('bc-panel-nhansu');
  p._loaded = true;
  await renderTabNhanSu();
}

// ============================================================
// TAB 1: NHÂN SỰ
// ============================================================
async function renderTabNhanSu() {
  const body = document.getElementById('bc-panel-nhansu');
  body.innerHTML = `
    <div class="bc-section-toolbar">
      <div class="toolbar-filter-grid" style="margin-bottom:0; padding:0">
        <select class="toolbar-select" id="ns-f-thang" style="min-width:120px"></select>
        <select class="toolbar-select" id="ns-f-nam" style="min-width:110px"></select>
      </div>
      <button class="toolbar-btn-refresh" id="btn-ns-refresh" title="Làm mới dữ liệu">↺ Làm mới</button>
    </div>
    <div id="ns-body"><div class="bc-loading-state"><div class="bc-spinner"></div><p>Đang tải...</p></div></div>
  `;
  document.getElementById('btn-ns-refresh').onclick = _loadNhanSuData;
  document.getElementById('ns-f-thang').onchange = _loadNhanSuData;
  document.getElementById('ns-f-nam').onchange = _loadNhanSuData;

  const dataKy = await window.api.chamCong.layKyDuLieu();
  window.initKyDuLieuSelects(dataKy, 'ns-f-nam', 'ns-f-thang');

  await _loadNhanSuData();
}

async function _loadNhanSuData() {
  const body = document.getElementById('ns-body');
  if (!body) return;
  setLoading(body);

  const thangEl = document.getElementById('ns-f-thang');
  const namEl = document.getElementById('ns-f-nam');
  const now = new Date();
  const thang = parseInt(thangEl ? thangEl.value : 0) || (now.getMonth() + 1);
  const nam   = parseInt(namEl ? namEl.value : 0) || now.getFullYear();

  try {
    const res = await window.api.thongKe.layTongHop(thang, nam);
    if (!res || res.ok === false) {
      throw new Error(res?.loi || 'Không thể tải dữ liệu thống kê từ hệ thống.');
    }
    const data = res.data || res;
    const metrics = data.metrics || {
      totalStaff: data.kpi?.tongNhanVien || 0,
      activeStaff: data.kpi?.dangLamViec || 0,
      hiring: { count: 0, trend: 0 },
      turnover: { rate: 0, trend: 0 }
    };
    const {
      totalStaff = 0,
      activeStaff = 0,
      hiring = { count: 0, trend: 0 },
      turnover = { rate: 0, trend: 0 }
    } = metrics;

    const payroll = data.payroll || data.tongQuanLuong || {};
    const payrollCost = payroll.tong_chi_luong || payroll.tongThucLinh || 0;

    const charts = data.charts || {
      history: data.bienDongNhanSu || [],
      departmentDistribution: data.theoPhongBan || [],
      kpis: []
    };
    const recentStaff = data.recentStaff || data.nhanVienMoi || [];

    const turnoverRate = turnover?.rate ?? 0;
    const turnoverTrend = parseFloat(turnover?.trend ?? 0);
    const hiringCount = hiring?.count ?? 0;
    const hiringTrend = hiring?.trend ?? 0;

    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || data.tenPhongBan || '';

    const pieData = (isTP && charts.chucVuDistribution && charts.chucVuDistribution.length > 0)
      ? charts.chucVuDistribution
      : charts.departmentDistribution;
    const pieTitle = isTP && tenPB ? `Cơ cấu chức danh (${tenPB})` : 'Cơ cấu phòng ban';
    const kpiTitle = isTP && tenPB ? `Chuyên cần nội bộ (${tenPB})` : 'Chuyên cần theo phòng ban';
    const recentTitle = isTP && tenPB ? `Nhân sự gia nhập gần đây (${tenPB})` : 'Nhân sự gia nhập gần đây';

    const tbLuongNV = activeStaff > 0 ? Math.round(payrollCost / activeStaff) : 0;
    const pctDangLam = totalStaff > 0 ? ((activeStaff / totalStaff) * 100).toFixed(1) : '0.0';

    body.innerHTML = `
      <!-- KPI cards -->
      <div class="bc-kpi-grid">
        ${bcMetricCard({
          icon: '👥',
          iconBg: '#eff6ff',
          iconColor: '#2563eb',
          label: isTP ? `Nhân sự (${tenPB})` : 'Tổng nhân sự',
          value: totalStaff,
          tag: `Phòng ban: ${charts.departmentDistribution?.length || 0}`,
          tagType: 'neutral',
          accent: '#2563eb'
        })}
        ${bcMetricCard({
          icon: '✅',
          iconBg: '#f0fdf4',
          iconColor: '#16a34a',
          label: 'Đang làm việc',
          value: activeStaff,
          tag: `${activeStaff}/${totalStaff} NV (${pctDangLam}%)`,
          tagType: 'success',
          accent: '#16a34a'
        })}
        ${bcMetricCard({
          icon: '🚪',
          iconBg: '#fff7ed',
          iconColor: '#ea580c',
          label: 'Tỉ lệ nghỉ việc',
          value: `${turnoverRate}%`,
          tag: `${turnoverTrend >= 0 ? '↑' : '↓'} ${Math.abs(turnoverTrend)}% so tháng trước`,
          tagType: turnoverTrend > 0 ? 'warning' : 'success',
          accent: '#ea580c'
        })}
        ${bcMetricCard({
          icon: '💰',
          iconBg: '#f0fdf4',
          iconColor: '#059669',
          label: isTP ? 'Quỹ lương phòng' : 'Chi phí nhân sự',
          value: window.dinhDangTien(Math.round(payrollCost)),
          tag: `TB: ${window.dinhDangTien(tbLuongNV)}/NV`,
          tagType: 'neutral',
          accent: '#059669',
          smallVal: true
        })}
        ${bcMetricCard({
          icon: '🌟',
          iconBg: '#fdf4ff',
          iconColor: '#9333ea',
          label: 'Tuyển dụng mới',
          value: hiringCount,
          tag: `Tháng ${thang}/${nam} (${hiringTrend >= 0 ? '+' : '-'}${Math.abs(hiringTrend)})`,
          tagType: hiringTrend >= 0 ? 'success' : 'warning',
          accent: '#9333ea'
        })}
      </div>

      <!-- Charts row -->
      <div class="bc-charts-row">
        <div class="bc-card bc-chart-main">
          <div class="bc-card-header">
            <div class="bc-card-title"><span class="bc-card-icon" style="background:#eff6ff">📈</span> Biến động nhân sự 12 tháng ${isTP && tenPB ? `· ${tenPB}` : ''}</div>
            <div class="bc-legend">
              <span class="bc-legend-item"><i style="background:#10b981"></i>Tuyển mới</span>
              <span class="bc-legend-item"><i style="background:#f97316"></i>Nghỉ việc</span>
            </div>
          </div>
          <div class="bc-chart-area">${renderDualLineChart(charts.history)}</div>
        </div>
        <div class="bc-card bc-chart-side">
          <div class="bc-card-header">
            <div class="bc-card-title"><span class="bc-card-icon" style="background:#fdf4ff">🏢</span> ${pieTitle}</div>
          </div>
          <div class="bc-pie-area">${renderPieChart(pieData, activeStaff)}</div>
          <div class="bc-pie-legend">${renderPieLegend(pieData, activeStaff)}</div>
        </div>
      </div>

      <!-- Bottom row -->
      <div class="bc-bottom-row">
        <div class="bc-card bc-kpi-section">
          <div class="bc-card-header">
            <div class="bc-card-title"><span class="bc-card-icon" style="background:#fff7ed">⚡</span> ${kpiTitle}</div>
          </div>
          <div class="bc-kpi-bars">${renderKpiBars(charts.kpis)}</div>
        </div>
        <div class="bc-card bc-recruit-section">
          <div class="bc-card-header">
            <div class="bc-card-title"><span class="bc-card-icon" style="background:#f0fdf4">🆕</span> ${recentTitle}</div>
            <span class="bc-badge-count">${recentStaff.length} người</span>
          </div>
          <div class="bc-recruit-list">
            ${recentStaff.map((nv, idx) => {
              const hoTen = nv.ho_ten || 'Nhân viên';
              const parts = hoTen.trim().split(/\s+/);
              const initial = parts[parts.length - 1]?.charAt(0)?.toUpperCase() || 'N';
              return `
                <div class="bc-recruit-item">
                  <div class="bc-recruit-rank">${idx + 1}</div>
                  <div class="bc-recruit-avatar" style="background:${getAvatarColor(hoTen)}">${initial}</div>
                  <div class="bc-recruit-info">
                    <div class="bc-recruit-name">${hoTen}</div>
                    <div class="bc-recruit-dept">${nv.ten_phong_ban || 'Chưa phân phòng'}</div>
                  </div>
                  <div class="bc-recruit-meta">
                    <div class="bc-recruit-id">${nv.ma_nhan_vien || '-'}</div>
                    <div class="bc-recruit-date">${window.dinhDangNgay ? window.dinhDangNgay(nv.ngay_vao_lam) : (nv.ngay_vao_lam || '-')}</div>
                  </div>
                </div>
              `;
            }).join('')}
            ${recentStaff.length === 0 ? '<div class="bc-empty">Không có nhân sự mới gia nhập</div>' : ''}
          </div>
        </div>
      </div>
    `;
  } catch(err) {
    console.error('[BaoCao NhanSu Error]:', err);
    body.innerHTML = `<div class="bc-error-state"><div class="bc-error-icon">⚠️</div><h3>Lỗi tải dữ liệu</h3><p>${err.message}</p></div>`;
  }
}

// ============================================================
// TAB 2: LƯƠNG
// ============================================================
async function renderTabLuong() {
  const panel = document.getElementById('bc-panel-luong');
  panel.innerHTML = `
    <div class="bc-section-toolbar">
      <div class="toolbar-filter-grid" style="margin-bottom:0; padding:0">
        <select class="toolbar-select" id="luong-f-thang" style="min-width:120px"></select>
        <select class="toolbar-select" id="luong-f-nam" style="min-width:110px"></select>
      </div>
      <button class="toolbar-btn-refresh" id="btn-luong-refresh" title="Làm mới dữ liệu">↺ Làm mới</button>
    </div>
    <div id="luong-body"><div class="bc-loading-state"><div class="bc-spinner"></div><p>Đang tải...</p></div></div>
  `;
  document.getElementById('btn-luong-refresh').onclick  = _loadLuongData;
  document.getElementById('luong-f-thang').onchange     = _loadLuongData;
  document.getElementById('luong-f-nam').onchange       = _loadLuongData;
  
  const dataKy = await window.api.bangLuong.layKyDuLieu();
  window.initKyDuLieuSelects(dataKy, 'luong-f-nam', 'luong-f-thang');

  await _loadLuongData();
}

async function _loadLuongData() {
  const body = document.getElementById('luong-body');
  if (!body) return;
  setLoading(body);
  const thangEl = document.getElementById('luong-f-thang');
  const namEl   = document.getElementById('luong-f-nam');
  const now = new Date();
  const thang = parseInt(thangEl ? thangEl.value : 0) || (now.getMonth() + 1);
  const nam   = parseInt(namEl ? namEl.value : 0) || now.getFullYear();
  try {
    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || '';

    const [tongHop, danhSach] = await Promise.all([
      window.api.bangLuong.baoCao(thang, nam),
      window.api.bangLuong.layDanhSach({ thang, nam })
    ]);

    const T = tongHop || {};
    const soDaTT = danhSach.filter(r => r.trang_thai === 'daThanhToan').length;
    const tongPhuCapThuong = danhSach.reduce((s, r) => s + Number(r.phu_cap || 0) + Number(r.thuong || 0), 0);
    const tongKhauTru = danhSach.reduce((s, r) => s + Number(r.khau_tru || 0), 0);
    const nvCaoNhat = danhSach.length > 0 ? [...danhSach].sort((a, b) => Number(b.tong_luong || 0) - Number(a.tong_luong || 0))[0] : null;

    body.innerHTML = `
      <!-- Tổng hợp lương -->
      <div class="bc-kpi-grid" style="grid-template-columns: repeat(4,1fr)">
        ${bcMetricCard({ icon:'💸', iconBg:'#eff6ff', iconColor:'#2563eb', label: isTP ? `Quỹ lương (${tenPB})` : 'Tổng chi lương', value: window.dinhDangTien(Math.round(T.tong_chi_luong||0)), tag:`${T.tong_nhan_vien||danhSach.length} NV · Đã TT: ${soDaTT}/${danhSach.length}`, tagType:'neutral', accent:'#2563eb', smallVal:true })}
        ${bcMetricCard({ icon:'📊', iconBg:'#f0fdf4', iconColor:'#16a34a', label:'Lương trung bình', value: window.dinhDangTien(Math.round(T.luong_trung_binh||0)), tag:`PC & Thưởng: ${window.dinhDangTien(Math.round(tongPhuCapThuong))}`, tagType:'neutral', accent:'#16a34a', smallVal:true })}
        ${bcMetricCard({ icon:'⬆', iconBg:'#f0fdf4', iconColor:'#059669', label:'Lương cao nhất', value: window.dinhDangTien(Math.round(T.luong_cao_nhat||0)), tag: nvCaoNhat ? `${nvCaoNhat.ho_ten} (${nvCaoNhat.ma_nhan_vien})` : 'Cao nhất tháng', tagType:'success', accent:'#059669', smallVal:true })}
        ${bcMetricCard({ icon:'⬇', iconBg:'#fff7ed', iconColor:'#ea580c', label:'Tổng khấu trừ (BH/Thuế)', value: window.dinhDangTien(Math.round(tongKhauTru)), tag:`Thấp nhất: ${window.dinhDangTien(Math.round(T.luong_thap_nhat||0))}`, tagType:'neutral', accent:'#ea580c', smallVal:true })}
      </div>

      <!-- Bảng chi tiết lương -->
      <div class="bc-card" style="padding:0; overflow:hidden">
        <div class="bc-card-header" style="padding:16px 20px 12px; margin-bottom:0">
          <div class="bc-card-title">
            <span class="bc-card-icon" style="background:#eff6ff; color:#0284c7">📋</span>
            Chi tiết bảng lương tháng ${thang}/${nam} ${isTP && tenPB ? `· ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : ''}
          </div>
          <span class="bc-badge-count">${danhSach.length} bản ghi · Đã TT ${soDaTT}/${danhSach.length}</span>
        </div>
        <div class="table-wrap" style="border:none; border-radius:0; border-top:1px solid var(--n-200); width:100%; overflow-x:auto">
          <table class="data-table" style="width:100%; table-layout:fixed">
            <thead><tr>
              <th style="width:7.5%; text-align:left">Mã NV</th>
              <th style="width:15.5%; text-align:left">Họ tên</th>
              <th style="width:13%; text-align:left">Phòng ban</th>
              <th style="width:6%; text-align:center">Công</th>
              <th style="width:11%; text-align:right">Lương CB</th>
              <th style="width:10%; text-align:right">Phụ cấp</th>
              <th style="width:8.5%; text-align:right">Thưởng</th>
              <th style="width:9%; text-align:right">Khấu trừ</th>
              <th style="width:11%; text-align:right">Thực lĩnh</th>
              <th style="width:8.5%; text-align:center">Trạng thái</th>
            </tr></thead>
            <tbody>
              ${danhSach.length === 0
                ? `<tr><td colspan="10" class="text-center" style="padding:40px;color:#94a3b8">Chưa có dữ liệu lương tháng ${thang}/${nam}</td></tr>`
                : danhSach.map(r => `
                  <tr>
                    <td><span class="badge badge-gray no-dot">${r.ma_nhan_vien}</span></td>
                    <td class="font-bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${r.ho_ten}">${r.ho_ten}</td>
                    <td style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${r.ten_phong_ban||'-'}">${(r.ten_phong_ban||'-').replace(/^Phòng\s+/i, '')}</td>
                    <td class="text-center text-sm font-bold" style="color:var(--n-700)">${r.so_ngay_lam ?? 0}</td>
                    <td class="text-right text-sm" style="white-space:nowrap">${window.dinhDangTien(r.luong_co_ban)}</td>
                    <td class="text-right text-sm" style="white-space:nowrap">${window.dinhDangTien(r.phu_cap)}</td>
                    <td class="text-right text-sm" style="white-space:nowrap">${window.dinhDangTien(r.thuong)}</td>
                    <td class="text-right text-sm" style="color:#f97316;white-space:nowrap">${r.khau_tru>0?'-':''}${window.dinhDangTien(r.khau_tru)}</td>
                    <td class="text-right font-bold" style="color:#0369a1;white-space:nowrap">${window.dinhDangTien(r.tong_luong)}</td>
                    <td style="text-align:center">${r.trang_thai==='daThanhToan'
                      ? '<span class="badge badge-success no-dot" title="Đã thanh toán" style="padding:3px 7px; font-size:11px">✓ Đã TT</span>'
                      : '<span class="badge badge-warning no-dot" title="Chờ thanh toán" style="padding:3px 7px; font-size:11px">⏳ Chờ TT</span>'}</td>
                  </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Biểu đồ phân bổ lương theo phòng ban / chức vụ -->
      ${danhSach.length > 0 ? renderLuongByDept(danhSach, isTP, tenPB) : ''}
    `;
  } catch(err) {
    body.innerHTML = `<div class="bc-error-state"><div class="bc-error-icon">⚠️</div><h3>Lỗi tải dữ liệu lương</h3><p>${err.message}</p></div>`;
  }
}

function renderLuongByDept(danhSach, isTP = false, tenPB = '') {
  const byGroup = {};
  danhSach.forEach(r => {
    const k = isTP ? (r.ten_chuc_vu || 'Khác') : (r.ten_phong_ban || 'Khác');
    if (!byGroup[k]) byGroup[k] = { total: 0, count: 0 };
    byGroup[k].total += r.tong_luong || 0;
    byGroup[k].count++;
  });
  const entries = Object.entries(byGroup).sort((a,b) => b[1].total - a[1].total);
  const grandTotal = entries.reduce((s, e) => s + e[1].total, 0) || 1;
  const maxVal = Math.max(...entries.map(e => e[1].total), 1);
  const colors = ['#3b82f6','#10b981','#f59e0b','#8b5cf6','#0ea5e9','#06b6d4'];
  const title = isTP && tenPB ? `Chi phí lương theo chức danh trong ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : 'Chi phí lương theo phòng ban';

  return `
    <div class="bc-card" style="margin-top:18px">
      <div class="bc-card-header">
        <div class="bc-card-title"><span class="bc-card-icon" style="background:#eff6ff">📊</span> ${title}</div>
      </div>
      <div class="bc-dept-bars">
        ${entries.map(([name, d], i) => {
          const pct = ((d.total / grandTotal) * 100).toFixed(1);
          return `
          <div class="bc-dept-row" style="grid-template-columns: 140px 1fr 125px 85px">
            <div class="bc-dept-name">${name.replace(/^Phòng\s+/i,'')}</div>
            <div class="bc-dept-bar-wrap">
              <div class="bc-dept-bar-fill" style="width:${Math.round(d.total/maxVal*100)}%; background:${colors[i%colors.length]}"></div>
            </div>
            <div class="bc-dept-amount">${window.dinhDangTien(Math.round(d.total))}</div>
            <div class="bc-dept-count">${d.count} NV (${pct}%)</div>
          </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

// ============================================================
// TAB 3: CHẤM CÔNG
// ============================================================
async function renderTabChamCong() {
  const panel = document.getElementById('bc-panel-chamcong');
  panel.innerHTML = `
    <div class="bc-section-toolbar">
      <div class="toolbar-filter-grid" style="margin-bottom:0; padding:0">
        <select class="toolbar-select" id="cc-f-thang" style="min-width:120px"></select>
        <select class="toolbar-select" id="cc-f-nam" style="min-width:110px"></select>
      </div>
      <button class="toolbar-btn-refresh" id="btn-cc-refresh" title="Làm mới dữ liệu">↺ Làm mới</button>
    </div>
    <div id="cc-body"><div class="bc-loading-state"><div class="bc-spinner"></div><p>Đang tải...</p></div></div>
  `;
  document.getElementById('btn-cc-refresh').onclick = _loadChamCongData;
  document.getElementById('cc-f-thang').onchange    = _loadChamCongData;
  document.getElementById('cc-f-nam').onchange      = _loadChamCongData;

  const dataKy = await window.api.chamCong.layKyDuLieu();
  window.initKyDuLieuSelects(dataKy, 'cc-f-nam', 'cc-f-thang');

  await _loadChamCongData();
}

async function _loadChamCongData() {
  const body = document.getElementById('cc-body');
  if (!body) return;
  setLoading(body);
  const thangEl = document.getElementById('cc-f-thang');
  const namEl   = document.getElementById('cc-f-nam');
  const now = new Date();
  const thang = parseInt(thangEl ? thangEl.value : 0) || (now.getMonth() + 1);
  const nam   = parseInt(namEl ? namEl.value : 0) || now.getFullYear();
  try {
    const result = await window.api.chamCong.layLichSu({ thang, nam, pageSize: 2000 });
    const rows   = result.rows || [];
    const stats  = result.stats || {};

    // Tổng hợp theo từng trạng thái
    const tongDiLam   = (stats.diLam||0)+(stats.diMuon||0)+(stats.congTac||0)+(stats.veSom||0)+(stats.tangCa||0);
    const tongNghi    = (stats.nghi||0)+(stats.nghiPhep||0);
    const tongDiMuon  = (stats.diMuon||0);
    const tongTangCa  = (stats.tangCa||0);
    const tongLuotCC  = result.total || 0;

    // Tổng hợp theo từng nhân viên
    let tongGioOT = 0;
    const byNV = {};
    rows.forEach(r => {
      if (!byNV[r.nhan_vien_id]) {
        byNV[r.nhan_vien_id] = {
          ma: r.ma_nhan_vien, ten: r.ho_ten, pb: r.ten_phong_ban||'-',
          diLam:0, nghi:0, diMuon:0, nghiPhep:0, congTac:0, veSom:0, tangCa:0,
          thieuCheckIn:0, thieuCheckOut:0, tongGio:0, tongOT:0
        };
      }
      const nv = byNV[r.nhan_vien_id];
      const ts = r.trang_thai;
      if (nv[ts] !== undefined) nv[ts]++;
      nv.tongGio += parseFloat(r.so_gio_lam || 0);
      const ot = parseFloat(r.gio_tang_ca || 0);
      nv.tongOT += ot;
      tongGioOT += ot;
    });
    const nvList = Object.values(byNV);
    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || '';
    const tongLuotLamViec = tongDiLam + tongNghi;
    const pctDiLam = tongLuotLamViec > 0 ? ((tongDiLam / tongLuotLamViec) * 100).toFixed(1) : '0.0';

    body.innerHTML = `
      <!-- Thống kê tổng quan -->
      <div class="bc-kpi-grid" style="grid-template-columns: repeat(5,1fr)">
        ${bcMetricCard({ icon:'✅', iconBg:'#f0fdf4', iconColor:'#16a34a', label:'Lượt đi làm', value: tongDiLam, tag:`${pctDiLam}% ngày làm việc`, tagType:'success', accent:'#16a34a' })}
        ${bcMetricCard({ icon:'📭', iconBg:'#fff7ed', iconColor:'#f97316', label:'Lượt vắng mặt', value: tongNghi, tag:`Phép: ${stats.nghiPhep||0} · Nghỉ: ${stats.nghi||0}`, tagType:'warning', accent:'#f97316' })}
        ${bcMetricCard({ icon:'⏰', iconBg:'#fefce8', iconColor:'#ca8a04', label:'Lượt đi muộn', value: tongDiMuon, tag:`Về sớm: ${stats.veSom||0} lượt`, tagType: tongDiMuon>0?'warning':'success', accent:'#ca8a04' })}
        ${bcMetricCard({ icon:'🌙', iconBg:'#fdf4ff', iconColor:'#9333ea', label:'Lượt tăng ca', value: tongTangCa, tag:`Tổng ${tongGioOT.toFixed(1)}h OT`, tagType:'neutral', accent:'#9333ea' })}
        ${bcMetricCard({ icon:'📋', iconBg:'#eff6ff', iconColor:'#2563eb', label: isTP ? `Lượt CC (${tenPB})` : 'Tổng lượt CC', value: tongLuotCC, tag:`Làm: ${tongLuotLamViec} · CN: ${stats.nghiTuan||0}`, tagType:'neutral', accent:'#2563eb' })}
      </div>

      <!-- Biểu đồ tỉ lệ chấm công -->
      <div class="bc-charts-row" style="grid-template-columns:320px 1fr">
        <div class="bc-card">
          <div class="bc-card-header">
            <div class="bc-card-title"><span class="bc-card-icon" style="background:#f0fdf4">📊</span> Phân bổ chấm công ${isTP && tenPB ? `(${tenPB})` : ''}</div>
          </div>
          <div class="bc-cc-donut-wrap">
            ${renderCCDonut(stats)}
          </div>
          <div class="bc-cc-legend">
            ${renderCCLegend(stats)}
          </div>
        </div>
        <div class="bc-card">
          <div class="bc-card-header">
            <div class="bc-card-title"><span class="bc-card-icon" style="background:#fff7ed">🏅</span> Chuyên cần nhân viên ${isTP && tenPB ? `(${tenPB})` : '(Top đầy đủ)'}</div>
          </div>
          <div class="bc-cc-nv-bars">
            ${renderCCNVBars(nvList, thang, nam)}
          </div>
        </div>
      </div>

      <!-- Bảng tổng hợp theo nhân viên -->
      <div class="bc-card" style="padding:0; overflow:hidden">
        <div class="bc-card-header" style="padding:16px 20px 12px; margin-bottom:0">
          <div class="bc-card-title"><span class="bc-card-icon" style="background:#eff6ff; color:#0284c7">📋</span> Bảng tổng hợp chấm công theo nhân viên ${isTP && tenPB ? `· ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : ''}</div>
          <span class="bc-badge-count">${nvList.length} nhân viên · ${tongGioOT.toFixed(1)}h OT</span>
        </div>
        <div class="table-wrap" style="border:none; border-radius:0; border-top:1px solid var(--n-200); width:100%; overflow-x:auto">
          <table class="data-table" style="width:100%; table-layout:fixed">
            <thead><tr>
              <th style="width:8%; text-align:left">Mã NV</th>
              <th style="width:17%; text-align:left">Họ tên</th>
              <th style="width:14%; text-align:left">Phòng ban</th>
              <th style="width:8%; text-align:center; color:#16a34a">Đi làm</th>
              <th style="width:7%; text-align:center; color:#ea580c">Muộn</th>
              <th style="width:9%; text-align:center; color:#9333ea">Tăng ca</th>
              <th style="width:8%; text-align:center; color:#3b82f6">Phép</th>
              <th style="width:7%; text-align:center; color:#f97316">Vắng</th>
              <th style="width:10%; text-align:right">Tổng giờ</th>
              <th style="width:12%; text-align:center">Chuyên cần</th>
            </tr></thead>
            <tbody>
              ${nvList.length === 0
                ? `<tr><td colspan="10" class="text-center" style="padding:40px;color:#94a3b8">Không có dữ liệu chấm công tháng ${thang}/${nam}</td></tr>`
                : nvList.sort((a,b)=> b.diLam - a.diLam).map(nv => {
                    const tongNgayLam = nv.diLam + nv.diMuon + nv.congTac + nv.veSom + nv.tangCa + nv.nghiPhep;
                    const daysInMonth = new Date(nam, thang, 0).getDate();
                    let sundays = 0;
                    for (let d = 1; d <= daysInMonth; d++) {
                      if (new Date(nam, thang - 1, d).getDay() === 0) sundays++;
                    }
                    const ngayCongChuan = daysInMonth - sundays;
                    
                    const kpi = tongNgayLam > 0 ? Math.min(100, Math.round(tongNgayLam / ngayCongChuan * 100)) : 0;
                    const kpiColor = kpi >= 85 ? '#16a34a' : kpi >= 60 ? '#3b82f6' : '#f97316';
                    return `
                    <tr>
                      <td><span class="badge badge-gray no-dot">${nv.ma}</span></td>
                      <td class="font-bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${nv.ten}">${nv.ten}</td>
                      <td style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${nv.pb}">${(nv.pb||'-').replace(/^Phòng\s+/i, '')}</td>
                      <td class="text-center font-bold" style="color:#16a34a">${tongNgayLam}</td>
                      <td class="text-center" style="color:#ea580c">${nv.diMuon||0}</td>
                      <td class="text-center" style="color:#9333ea" title="${nv.tongOT.toFixed(1)} giờ OT">${nv.tangCa||0}${nv.tongOT>0 ? ` <small style="color:var(--n-400)">(${nv.tongOT.toFixed(0)}h)</small>` : ''}</td>
                      <td class="text-center" style="color:#3b82f6">${nv.nghiPhep||0}</td>
                      <td class="text-center" style="color:#f97316">${nv.nghi||0}</td>
                      <td class="text-right text-sm font-bold">${nv.tongGio.toFixed(1)}h</td>
                      <td class="text-center">
                        <div style="display:flex;align-items:center;gap:6px;justify-content:center">
                          <div style="width:44px;height:6px;background:#f1f5f9;border-radius:3px;overflow:hidden">
                            <div style="width:${kpi}%;height:100%;background:${kpiColor};border-radius:3px"></div>
                          </div>
                          <span style="font-size:11px;font-weight:800;color:${kpiColor}">${kpi}%</span>
                        </div>
                      </td>
                    </tr>`;
                  }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch(err) {
    body.innerHTML = `<div class="bc-error-state"><div class="bc-error-icon">⚠️</div><h3>Lỗi tải dữ liệu chấm công</h3><p>${err.message}</p></div>`;
  }
}

function renderCCDonut(stats) {
  const items = [
    { label:'Đi làm',    val: (stats.diLam||0)+(stats.veSom||0), color:'#10b981' },
    { label:'Tăng ca',   val: stats.tangCa||0,                   color:'#8b5cf6' },
    { label:'Đi muộn',  val: stats.diMuon||0,                   color:'#f59e0b' },
    { label:'Nghỉ phép', val: stats.nghiPhep||0,                 color:'#3b82f6' },
    { label:'Vắng',      val: stats.nghi||0,                     color:'#f97316' },
    { label:'Công tác',  val: stats.congTac||0,                  color:'#0ea5e9' },
    { label:'Thiếu CC',  val: (stats.thieuCheckIn||0)+(stats.thieuCheckOut||0), color:'#94a3b8' },
  ].filter(i => i.val > 0);

  const total = items.reduce((s, i) => s + i.val, 0) || 1;
  const r = 70, cx = 100, cy = 100, circ = 2 * Math.PI * r;
  let offset = 0;
  const segs = items.map(item => {
    const len = item.val / total * circ;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${item.color}" stroke-width="32" stroke-dasharray="${len} ${circ-len}" stroke-dashoffset="${-offset}"/>`;
    offset += len;
    return seg;
  }).join('');

  return `
    <svg width="200" height="200" viewBox="0 0 200 200" style="transform:rotate(-90deg);display:block;margin:0 auto">
      <circle cx="100" cy="100" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="32"/>
      ${segs}
    </svg>
    <div style="text-align:center;margin-top:-112px;margin-bottom:16px;position:relative">
      <div style="font-size:24px;font-weight:800;color:#0f172a">${total}</div>
      <div style="font-size:10px;color:#94a3b8;font-weight:700;text-transform:uppercase">Lượt chấm</div>
    </div>
  `;
}

function renderCCLegend(stats) {
  const items = [
    { label:'Đi làm',    val: stats.diLam||0,                    color:'#10b981' },
    { label:'Tăng ca',   val: stats.tangCa||0,                   color:'#8b5cf6' },
    { label:'Đi muộn',   val: stats.diMuon||0,                   color:'#f59e0b' },
    { label:'Về sớm',    val: stats.veSom||0,                    color:'#fb923c' },
    { label:'Nghỉ phép', val: stats.nghiPhep||0,                 color:'#3b82f6' },
    { label:'Vắng',      val: stats.nghi||0,                     color:'#f97316' },
    { label:'Công tác',  val: stats.congTac||0,                  color:'#0ea5e9' },
  ].filter(i => i.val > 0);

  const total = items.reduce((s, i) => s + i.val, 0) || 1;
  return items.map(item => {
    const pct = ((item.val / total) * 100).toFixed(1);
    return `
    <div class="bc-pie-legend-item">
      <span class="bc-pie-dot" style="background:${item.color}"></span>
      <span class="bc-pie-dept">${item.label}</span>
      <span class="bc-pie-count">${item.val} <small style="color:var(--n-400);font-weight:600">(${pct}%)</small></span>
    </div>
  `;
  }).join('');
}

function renderCCNVBars(nvList, thang, nam) {
  if (!nvList || nvList.length === 0) return '<div class="bc-no-data">Không có dữ liệu</div>';
  
  const daysInMonth = new Date(nam, thang, 0).getDate();
  let sundays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(nam, thang - 1, d).getDay() === 0) sundays++;
  }
  const ngayCongChuan = daysInMonth - sundays;

  const sorted = [...nvList].map(nv => ({
    ...nv,
    tongNgay: nv.diLam + nv.diMuon + nv.congTac + nv.veSom + nv.tangCa + (nv.nghiPhep || 0)
  })).sort((a,b) => b.tongNgay - a.tongNgay).slice(0, 8);

  const maxNgay = Math.max(...sorted.map(n => n.tongNgay), 1);
  return `<div class="bc-cc-nv-list">` + sorted.map(nv => {
    const kpi = Math.min(100, Math.round(nv.tongNgay / ngayCongChuan * 100));
    const color = kpi >= 85 ? '#10b981' : kpi >= 60 ? '#3b82f6' : '#f97316';
    return `
      <div class="bc-kpi-row">
        <div class="bc-kpi-header">
          <span class="bc-kpi-name">${nv.ten}</span>
          <span class="bc-kpi-pct" style="color:${color}">${nv.tongNgay}/${ngayCongChuan} ngày</span>
        </div>
        <div class="bc-kpi-track">
          <div class="bc-kpi-fill" style="width:${Math.round(nv.tongNgay/maxNgay*100)}%;background:${color}"></div>
        </div>
        <div class="bc-kpi-meta">${nv.pb} · ${kpi}% chuyên cần</div>
      </div>
    `;
  }).join('') + `</div>`;
}

// ============================================================
// TAB 4: XUẤT BÁO CÁO
// ============================================================
async function renderTabXuat() {
  const panel = document.getElementById('bc-panel-xuat');
  const user = window.trangThai?.nguoiDung;
  const isTP = user?.quyen === 'truongphong';
  const tenPB = user?.ten_phong_ban || '';

  panel.innerHTML = `
    <div class="bc-export-page">
      <!-- Báo cáo theo loại -->
      <div class="bc-export-cards">

        <!-- Xuất lương -->
        <div class="bc-export-card" id="xuat-luong-card">
          <div class="bc-export-header">
            <div class="bc-export-icon-box" style="background:#e0f2fe; color:#0284c7">💰</div>
            <div class="bc-export-title-wrap">
              <h4>Báo cáo bảng lương ${isTP && tenPB ? `· ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : ''}</h4>
              <p>${isTP && tenPB ? `Chi tiết lương nhân viên thuộc ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : 'Chi tiết thu nhập từng nhân sự, phụ cấp, thưởng, BH và thuế TNCN'}</p>
            </div>
          </div>
          <div class="bc-export-pill">
            <span>📊 Định dạng: Microsoft Excel (.csv UTF-8)</span>
          </div>
          <div class="bc-export-filters">
            <div class="bc-export-filter-item">
              <label class="bc-export-filter-label">Tháng</label>
              <select class="toolbar-select" id="xuat-luong-thang" style="width:100%"></select>
            </div>
            <div class="bc-export-filter-item">
              <label class="bc-export-filter-label">Năm</label>
              <select class="toolbar-select" id="xuat-luong-nam" style="width:100%"></select>
            </div>
          </div>
          <div class="bc-export-actions">
            <button class="btn btn-primary" id="btn-xuat-luong-csv" style="width:100%; height:40px; border-radius:10px; font-weight:700; justify-content:center">
              <span>📥</span> <span>Tải xuống file CSV lương</span>
            </button>
          </div>
        </div>

        <!-- Xuất chấm công -->
        <div class="bc-export-card" id="xuat-cc-card">
          <div class="bc-export-header">
            <div class="bc-export-icon-box" style="background:#dcfce7; color:#16a34a">📅</div>
            <div class="bc-export-title-wrap">
              <h4>Báo cáo chấm công ${isTP && tenPB ? `· ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : ''}</h4>
              <p>${isTP && tenPB ? `Tổng hợp ngày công, nghỉ phép, OT nhân viên ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : 'Tổng hợp ngày công, đi muộn, nghỉ phép và giờ làm thêm OT'}</p>
            </div>
          </div>
          <div class="bc-export-pill">
            <span>📊 Định dạng: Microsoft Excel (.csv UTF-8)</span>
          </div>
          <div class="bc-export-filters">
            <div class="bc-export-filter-item">
              <label class="bc-export-filter-label">Tháng</label>
              <select class="toolbar-select" id="xuat-cc-thang" style="width:100%"></select>
            </div>
            <div class="bc-export-filter-item">
              <label class="bc-export-filter-label">Năm</label>
              <select class="toolbar-select" id="xuat-cc-nam" style="width:100%"></select>
            </div>
          </div>
          <div class="bc-export-actions">
            <button class="btn btn-success" id="btn-xuat-cc-csv" style="width:100%; height:40px; border-radius:10px; font-weight:700; justify-content:center">
              <span>📥</span> <span>Tải xuống file CSV chấm công</span>
            </button>
          </div>
        </div>

        <!-- Xuất nhân sự -->
        <div class="bc-export-card" id="xuat-ns-card">
          <div class="bc-export-header">
            <div class="bc-export-icon-box" style="background:#fef3c7; color:#d97706">👥</div>
            <div class="bc-export-title-wrap">
              <h4>Danh sách nhân sự ${isTP && tenPB ? `· ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : ''}</h4>
              <p>${isTP && tenPB ? `Toàn bộ hồ sơ nhân sự trực thuộc ${window.escapeHTML ? window.escapeHTML(tenPB) : tenPB}` : 'Hồ sơ lý lịch, thông tin CCCD, liên lạc, chức danh và phòng ban'}</p>
            </div>
          </div>
          <div class="bc-export-pill">
            <span>⚡ Cập nhật tự động theo thời gian thực</span>
          </div>
          <div class="bc-export-filters">
            <div class="bc-export-filter-item bc-export-filter-full">
              <label class="bc-export-filter-label">Phạm vi xuất dữ liệu</label>
              <div class="bc-export-badge-pill">
                <span>🟢 Toàn bộ nhân sự đang hoạt động & hồ sơ hệ thống</span>
              </div>
            </div>
          </div>
          <div class="bc-export-actions">
            <button class="btn btn-warning" id="btn-xuat-ns-csv" style="width:100%; height:40px; border-radius:10px; font-weight:700; justify-content:center">
              <span>📥</span> <span>Tải xuống file CSV nhân sự</span>
            </button>
          </div>
        </div>

      </div>

      <!-- Vùng preview kết quả xuất -->
      <div id="xuat-preview" class="bc-export-preview hidden">
        <div class="bc-export-preview-header">
          <span id="xuat-preview-title" style="font-weight:800; font-size:14px">Kết quả xuất</span>
          <button class="toolbar-btn-refresh" id="btn-dong-preview" style="height:32px; padding:0 12px">✕ Đóng</button>
        </div>
        <div id="xuat-preview-body"></div>
      </div>
    </div>
  `;

  // Sự kiện xuất lương
  document.getElementById('btn-xuat-luong-csv').onclick = async () => {
    const t = +document.getElementById('xuat-luong-thang').value;
    const n = +document.getElementById('xuat-luong-nam').value;
    await xuatCSV_Luong(t, n);
  };

  // Sự kiện xuất chấm công
  document.getElementById('btn-xuat-cc-csv').onclick = async () => {
    const t = +document.getElementById('xuat-cc-thang').value;
    const n = +document.getElementById('xuat-cc-nam').value;
    await xuatCSV_ChamCong(t, n);
  };

  // Xuất nhân sự
  document.getElementById('btn-xuat-ns-csv').onclick = async () => {
    await xuatCSV_NhanSu();
  };

  const dataLuongKy = await window.api.bangLuong.layKyDuLieu();
  window.initKyDuLieuSelects(dataLuongKy, 'xuat-luong-nam', 'xuat-luong-thang');

  const dataCcKy = await window.api.chamCong.layKyDuLieu();
  window.initKyDuLieuSelects(dataCcKy, 'xuat-cc-nam', 'xuat-cc-thang');

  document.getElementById('btn-dong-preview').onclick = () => {
    document.getElementById('xuat-preview').classList.add('hidden');
  };
}

// --- Hàm xuất CSV: Lương ---
async function xuatCSV_Luong(thang, nam) {
  showExportLoading();
  try {
    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || '';
    const maPB = user?.ma_phong_ban || '';

    const data = await window.api.bangLuong.layDanhSach({ thang, nam });
    if (!data || data.length === 0) {
      showExportEmpty(`Không có dữ liệu lương tháng ${thang}/${nam}`);
      return;
    }
    const header = ['Mã NV','Họ tên','Phòng ban','Chức vụ','Lương CB','Phụ cấp','Thưởng','Khấu trừ','Thực lĩnh','Ngày công','Trạng thái'];
    const rows = data.map(r => [
      r.ma_nhan_vien, r.ho_ten, r.ten_phong_ban||'', r.ten_chuc_vu||'',
      r.luong_co_ban, r.phu_cap, r.thuong, r.khau_tru, r.tong_luong,
      r.so_ngay_lam, r.trang_thai === 'daThanhToan' ? 'Đã thanh toán' : 'Chờ thanh toán'
    ]);
    const filePrefix = isTP && maPB ? `BangLuong_${maPB}` : 'BangLuong';
    downloadCSV(`${filePrefix}_Thang${thang}_${nam}`, header, rows);
    showExportSuccess(`Xuất thành công ${data.length} bản ghi lương tháng ${thang}/${nam} ${isTP && tenPB ? `(thuộc ${tenPB})` : ''}`, header, rows);
  } catch(e) { showExportError(e.message); }
}

// --- Hàm xuất CSV: Chấm công ---
async function xuatCSV_ChamCong(thang, nam) {
  showExportLoading();
  try {
    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || '';
    const maPB = user?.ma_phong_ban || '';

    const result = await window.api.chamCong.layLichSu({ thang, nam, pageSize: 1000 });
    const rows   = result.rows || [];
    const mapTenTrangThaiCC = {
      diLam: 'Đúng giờ',
      diMuon: 'Đi muộn',
      veSom: 'Về sớm',
      nghiPhep: 'Nghỉ phép',
      nghi: 'Vắng mặt',
      nuaNgay: 'Làm nửa ngày',
      tangCa: 'Tăng ca',
      congTac: 'Công tác',
      thieuCheckIn: 'Thiếu vào ca',
      thieuCheckOut: 'Thiếu tan ca'
    };

    if (!rows.length) { showExportEmpty(`Không có dữ liệu chấm công tháng ${thang}/${nam}`); return; }
    const header = ['Mã NV','Họ tên','Phòng ban','Ngày','Giờ vào','Giờ ra','Số giờ','Trạng thái','Ghi chú'];
    const data = rows.map(r => [
      r.ma_nhan_vien, r.ho_ten, r.ten_phong_ban||'',
      window.dinhDangNgay(r.ngay),
      r.gio_vao||'--', r.gio_ra||'--',
      parseFloat(r.so_gio_lam||0).toFixed(1),
      r.ten_trang_thai || mapTenTrangThaiCC[r.trang_thai] || r.trang_thai, r.ghi_chu||''
    ]);
    const filePrefix = isTP && maPB ? `ChamCong_${maPB}` : 'ChamCong';
    downloadCSV(`${filePrefix}_Thang${thang}_${nam}`, header, data);
    showExportSuccess(`Xuất thành công ${rows.length} lượt chấm công tháng ${thang}/${nam} ${isTP && tenPB ? `(thuộc ${tenPB})` : ''}`, header, data);
  } catch(e) { showExportError(e.message); }
}

// --- Hàm in: Chấm công ---
async function inBaoCao_ChamCong(thang, nam) {
  showExportLoading();
  try {
    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || '';

    const mapTenTrangThaiCC = {
      diLam: 'Đúng giờ',
      diMuon: 'Đi muộn',
      veSom: 'Về sớm',
      nghiPhep: 'Nghỉ phép',
      nghi: 'Vắng mặt',
      nuaNgay: 'Làm nửa ngày',
      tangCa: 'Tăng ca',
      congTac: 'Công tác',
      thieuCheckIn: 'Thiếu vào ca',
      thieuCheckOut: 'Thiếu tan ca'
    };
    const result = await window.api.chamCong.layLichSu({ thang, nam, pageSize: 1000 });
    const rows   = result.rows || [];
    const stats  = result.stats || {};
    const html = `
      <div class="bc-print-wrap">
        <div class="bc-print-header">
          <h2>BÁO CÁO CHẤM CÔNG ${isTP && tenPB ? `· ${tenPB}` : ''}</h2>
          <p>Kỳ: Tháng ${thang} / ${nam}</p>
          ${isTP && tenPB ? `<p><strong>Phòng ban:</strong> ${tenPB}</p>` : ''}
          <p>Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}</p>
        </div>
        <div class="bc-print-summary">
          <div><strong>Tổng lượt:</strong> ${rows.length}</div>
          <div><strong>Đi làm:</strong> ${(stats.diLam||0)+(stats.diMuon||0)+(stats.veSom||0)}</div>
          <div><strong>Làm nửa ngày:</strong> ${stats.nuaNgay||0}</div>
          <div><strong>Nghỉ không phép:</strong> ${stats.nghi||0}</div>
          <div><strong>Đi muộn:</strong> ${stats.diMuon||0}</div>
          <div><strong>Tăng ca:</strong> ${stats.tangCa||0}</div>
        </div>
        <table class="bc-print-table">
          <thead><tr><th>Mã NV</th><th>Họ tên</th><th>Phòng ban</th><th>Ngày</th><th>Giờ vào</th><th>Giờ ra</th><th>Số giờ</th><th>Trạng thái</th></tr></thead>
          <tbody>${rows.map(r=>`<tr>
            <td>${r.ma_nhan_vien}</td><td>${r.ho_ten}</td><td>${r.ten_phong_ban||'-'}</td>
            <td>${window.dinhDangNgay(r.ngay)}</td>
            <td>${r.gio_vao||'--'}</td><td>${r.gio_ra||'--'}</td>
            <td>${parseFloat(r.so_gio_lam||0).toFixed(1)}h</td>
            <td>${r.ten_trang_thai || mapTenTrangThaiCC[r.trang_thai] || r.trang_thai}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>`;
    showPrintPreview(`Báo cáo chấm công tháng ${thang}/${nam}`, html);
  } catch(e) { showExportError(e.message); }
}

// --- Hàm xuất CSV: Nhân sự ---
async function xuatCSV_NhanSu() {
  showExportLoading();
  try {
    const user = window.trangThai?.nguoiDung;
    const isTP = user?.quyen === 'truongphong';
    const tenPB = user?.ten_phong_ban || '';
    const maPB = user?.ma_phong_ban || '';

    const data = await window.api.nhanVien.layDanhSach({});
    if (!data || data.length === 0) { showExportEmpty('Không có dữ liệu nhân sự'); return; }
    const header = ['Mã NV','Họ tên','Giới tính','Ngày sinh','Số CCCD','SĐT','Email','Phòng ban','Chức vụ','Ngày vào','Lương CB','Trạng thái'];
    const rows = data.map(nv => [
      nv.ma_nhan_vien, nv.ho_ten, nv.gioi_tinh||'',
      window.dinhDangNgay(nv.ngay_sinh), nv.so_cccd||'',
      nv.so_dien_thoai||'', nv.email||'',
      nv.ten_phong_ban||'', nv.ten_chuc_vu||'',
      window.dinhDangNgay(nv.ngay_vao_lam),
      nv.luong_co_ban||0,
      nv.trang_thai === 'dangLam' ? 'Đang làm' : (nv.trang_thai === 'tamNghi' ? 'Tạm nghỉ' : 'Đã nghỉ')
    ]);
    const filePrefix = isTP && maPB ? `DanhSachNhanSu_${maPB}` : 'DanhSachNhanSu';
    downloadCSV(`${filePrefix}_${namHT}`, header, rows);
    showExportSuccess(`Xuất thành công ${data.length} nhân viên ${isTP && tenPB ? `(thuộc ${tenPB})` : ''}`, header, rows);
  } catch(e) { showExportError(e.message); }
}



// ============================================================
// HELPERS: EXPORT UI
// ============================================================
function setLoading(el) {
  el.innerHTML = `<div class="bc-loading-state"><div class="bc-spinner"></div><p>Đang tải...</p></div>`;
}

function showExportLoading() {
  const preview = document.getElementById('xuat-preview');
  const body    = document.getElementById('xuat-preview-body');
  const title   = document.getElementById('xuat-preview-title');
  preview.classList.remove('hidden');
  title.textContent = 'Đang xử lý...';
  body.innerHTML = `<div class="bc-loading-state"><div class="bc-spinner"></div><p>Đang tổng hợp dữ liệu...</p></div>`;
}

function showExportEmpty(msg) {
  document.getElementById('xuat-preview-title').textContent = 'Kết quả';
  document.getElementById('xuat-preview-body').innerHTML = `<div class="bc-error-state"><div class="bc-error-icon">📭</div><h3>Không có dữ liệu</h3><p>${msg}</p></div>`;
}

function showExportError(msg) {
  document.getElementById('xuat-preview-title').textContent = 'Lỗi';
  document.getElementById('xuat-preview-body').innerHTML = `<div class="bc-error-state"><div class="bc-error-icon">⚠️</div><h3>Lỗi xuất báo cáo</h3><p>${msg}</p></div>`;
}

function showExportSuccess(msg, header, rows) {
  document.getElementById('xuat-preview-title').textContent = '✅ Xuất thành công';
  // Hiện 10 dòng đầu preview
  const preview10 = rows.slice(0, 10);
  document.getElementById('xuat-preview-body').innerHTML = `
    <div class="bc-export-success-msg">✅ ${msg}</div>
    <div style="overflow-x:auto; margin-top:12px">
      <table class="data-table" style="font-size:12px">
        <thead><tr>${header.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${preview10.map(r=>`<tr>${r.map(c=>`<td>${c??''}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      ${rows.length > 10 ? `<div style="text-align:center;padding:8px;color:#94a3b8;font-size:12px">... và ${rows.length - 10} dòng khác đã được xuất vào file</div>` : ''}
    </div>
  `;
}



function downloadCSV(filename, header, rows) {
  const escape = v => {
    const s = String(v ?? '').replace(/"/g, '""');
    return s.includes(';') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
  };
  const csvContent = [header, ...rows].map(r => r.map(escape).join(';')).join('\r\n');
  const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
  const blob = new Blob([bom, csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `${filename}.csv`;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

// ============================================================
// HELPERS: SHARED COMPONENTS
// ============================================================
function thangOptions(selected) {
  return Array.from({length:12}, (_,i) => `<option value="${i+1}" ${i+1===selected?'selected':''}>Tháng ${String(i+1).padStart(2,'0')}</option>`).join('');
}

function namOptions(selected) {
  const y = new Date().getFullYear();
  return Array.from({length:5}, (_,i) => {
    const yr = y - i;
    return `<option value="${yr}" ${yr===selected?'selected':''}>${yr}</option>`;
  }).join('');
}

/**
 * Chuyển một <select class="bc-select"> thành custom dropdown đẹp.
 * Phải gọi sau khi HTML đã được inject vào DOM.
 */
function initBcSelect(selectId) {
  const select = document.getElementById(selectId);
  if (!select) return;

  const oldWrapper = document.getElementById(selectId + '-csel');
  if (oldWrapper) oldWrapper.remove();
  
  select._bcCustomized = true;

  const selectedOpt = select.options[select.selectedIndex];
  const selectedText = selectedOpt?.text || '';
  const selectedVal  = selectedOpt?.value || '';

  // Wrapper bọc ngoài native select
  const wrapper = document.createElement('div');
  wrapper.className = 'bc-csel-wrap';
  wrapper.id = selectId + '-csel';

  // Phần hiển thị (trigger)
  wrapper.innerHTML = `
    <div class="bc-csel-trigger" tabindex="0">
      <span class="bc-csel-val">${selectedText}</span>
      <svg class="bc-csel-arrow" width="10" height="6" viewBox="0 0 10 6">
        <path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
    <div class="bc-csel-dropdown">
      ${Array.from(select.options).map(opt => `
        <div class="bc-csel-item ${opt.value == selectedVal ? 'selected' : ''}" data-value="${opt.value}">
          ${opt.text}
        </div>
      `).join('')}
    </div>
  `;

  // Ẩn native select, chèn wrapper vào sau
  select.style.cssText = 'position:absolute;opacity:0;pointer-events:none;width:0;height:0';
  select.parentNode.insertBefore(wrapper, select.nextSibling);

  const trigger  = wrapper.querySelector('.bc-csel-trigger');
  const dropdown = wrapper.querySelector('.bc-csel-dropdown');
  const valEl    = wrapper.querySelector('.bc-csel-val');

  // Toggle mở dropdown (đóng tất cả dropdown khác để chống đè giao diện)
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isCurrentlyOpen = wrapper.classList.contains('open');

    // Đóng toàn bộ các custom select đang mở trên trang
    document.querySelectorAll('.bc-csel-wrap.open').forEach(w => {
      w.classList.remove('open');
      const card = w.closest('.bc-export-card');
      if (card) card.classList.remove('has-open-dropdown');
    });

    if (!isCurrentlyOpen) {
      wrapper.classList.add('open');
      const card = wrapper.closest('.bc-export-card');
      if (card) card.classList.add('has-open-dropdown');

      const active = dropdown.querySelector('.bc-csel-item.selected');
      if (active) active.scrollIntoView({ block: 'nearest' });
    }
  });

  // Chọn item
  dropdown.querySelectorAll('.bc-csel-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = item.dataset.value;
      // Cập nhật native select
      select.value = val;
      select.dispatchEvent(new Event('change'));
      // Cập nhật UI
      valEl.textContent = item.textContent.trim();
      dropdown.querySelectorAll('.bc-csel-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      wrapper.classList.remove('open');
      const card = wrapper.closest('.bc-export-card');
      if (card) card.classList.remove('has-open-dropdown');
    });
  });

  // Gán bộ lắng nghe click bên ngoài toàn cục một lần duy nhất
  if (!window._bcCselGlobalClickBound) {
    window._bcCselGlobalClickBound = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.bc-csel-wrap')) {
        document.querySelectorAll('.bc-csel-wrap.open').forEach(w => {
          w.classList.remove('open');
          const card = w.closest('.bc-export-card');
          if (card) card.classList.remove('has-open-dropdown');
        });
      }
    });
  }
}

/** Khởi tạo tất cả bc-select trong một container */
function initAllBcSelects(containerEl) {
  (containerEl || document).querySelectorAll('select.bc-select').forEach(sel => {
    if (sel.id) initBcSelect(sel.id);
  });
}


function bcMetricCard({ icon, iconBg, iconColor, label, value, tag, tagType, accent, smallVal, variant }) {
  let v = variant;
  if (!v) {
    if (accent === '#16a34a' || accent === '#10b981' || tagType === 'success') v = 'green';
    else if (accent === '#ea580c' || accent === '#f97316' || tagType === 'warning') v = 'amber';
    else if (accent === '#dc2626' || tagType === 'danger') v = 'red';
    else if (accent === '#9333ea' || accent === '#8b5cf6' || accent === '#7c3aed') v = 'purple';
    else if (accent === '#475569') v = 'slate';
    else v = 'blue';
  }
  return `
    <div class="kpi-stat-card ${v}" style="--accent-color:${accent}">
      <div class="kpi-stat-info" style="min-width:0">
        <div class="kpi-stat-label">${label}</div>
        <div class="kpi-stat-num" style="${smallVal ? 'font-size:18px; white-space:nowrap;' : ''}">${value}</div>
        <div class="kpi-stat-sub" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${tag}">${tag}</div>
      </div>
      <div class="kpi-stat-icon-wrap" style="background:${iconBg}; color:${iconColor}">
        ${icon}
      </div>
    </div>`;
}

function renderDualLineChart(bienDong) {
  if (!bienDong || bienDong.length === 0) return '<div class="bc-no-data">Không có dữ liệu lịch sử</div>';
  const hiring = bienDong.map(d => Number(d.moi ?? d.vao_lam ?? 0));
  const resigned = bienDong.map(d => Number(d.nghi ?? d.nghi_viec ?? 0));
  const W = 760, H = 260, pL = 36, pR = 20, pT = 20, pB = 44;
  const maxVal = Math.max(...hiring, ...resigned, 3);
  const len = Math.max(1, bienDong.length - 1);
  const getX = i => pL + i * (W - pL - pR) / len;
  const getY = v => pT + (1 - v / maxVal) * (H - pT - pB);
  const gridVals = [0, Math.ceil(maxVal / 4), Math.ceil(maxVal / 2), Math.ceil(maxVal * 3 / 4), maxVal];
  const grid = gridVals.map(v => {
    const y = getY(v);
    return `<line x1="${pL}" y1="${y}" x2="${W - pR}" y2="${y}" stroke="#f1f5f9" stroke-width="1.5"/><text x="${pL - 6}" y="${y + 4}" text-anchor="end" font-size="9" fill="#94a3b8" font-weight="600">${v}</text>`;
  }).join('');
  const hArea = `${getX(0)},${H - pB} ` + hiring.map((v, i) => `${getX(i)},${getY(v)}`).join(' ') + ` ${getX(hiring.length - 1)},${H - pB}`;
  const rArea = `${getX(0)},${H - pB} ` + resigned.map((v, i) => `${getX(i)},${getY(v)}`).join(' ') + ` ${getX(resigned.length - 1)},${H - pB}`;
  const hLine = hiring.map((v, i) => `${i === 0 ? 'M' : 'L'}${getX(i)},${getY(v)}`).join(' ');
  const rLine = resigned.map((v, i) => `${i === 0 ? 'M' : 'L'}${getX(i)},${getY(v)}`).join(' ');
  const hDots = hiring.map((v, i) => {
    const lbl = bienDong[i]?.thang_label || `T${bienDong[i]?.thang || i+1}`;
    return `<g><circle cx="${getX(i)}" cy="${getY(v)}" r="4.5" fill="white" stroke="#10b981" stroke-width="2.5"><title>${lbl}: Tuyển mới ${v} NV</title></circle>${v > 0 ? `<text x="${getX(i)}" y="${getY(v) - 8}" text-anchor="middle" font-size="9" fill="#059669" font-weight="700">${v}</text>` : ''}</g>`;
  }).join('');
  const rDots = resigned.map((v, i) => {
    const lbl = bienDong[i]?.thang_label || `T${bienDong[i]?.thang || i+1}`;
    return `<g><circle cx="${getX(i)}" cy="${getY(v)}" r="4.5" fill="white" stroke="#f97316" stroke-width="2.5"><title>${lbl}: Nghỉ việc ${v} NV</title></circle>${v > 0 ? `<text x="${getX(i)}" y="${getY(v) - 8}" text-anchor="middle" font-size="9" fill="#ea580c" font-weight="700">${v}</text>` : ''}</g>`;
  }).join('');
  const labels = bienDong.map((d, i) => {
    const thang = d.thang || d.thang_label || (i + 1);
    const nam = d.nam ? String(d.nam).slice(-2) : '';
    if (bienDong.length <= 6 || i % 2 === 0) {
      return `<text x="${getX(i)}" y="${H - pB + 16}" text-anchor="middle" font-size="9" fill="#94a3b8" font-weight="600">${thang}${nam ? '/' + nam : ''}</text>`;
    }
    return '';
  }).join('');
  return `<svg width="100%" height="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="gh" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10b981" stop-opacity="0.2"/><stop offset="100%" stop-color="#10b981" stop-opacity="0.01"/></linearGradient>
      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f97316" stop-opacity="0.15"/><stop offset="100%" stop-color="#f97316" stop-opacity="0.01"/></linearGradient>
    </defs>
    ${grid}<polygon points="${hArea}" fill="url(#gh)"/><polygon points="${rArea}" fill="url(#gr)"/>
    <path d="${hLine}" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${rLine}" fill="none" stroke="#f97316" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${hDots}${rDots}${labels}</svg>`;
}

function renderPieChart(dsPB, total) {
  if (!dsPB || dsPB.length === 0 || !total) return '<div class="bc-no-data">Không có dữ liệu</div>';
  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#0ea5e9', '#ec4899', '#06b6d4'];
  const r = 70, cx = 100, cy = 100, circ = 2 * Math.PI * r;
  let offset = 0;
  const segs = dsPB.map((pb, i) => {
    const val = Number(pb.value ?? pb.so_nhan_vien ?? 0);
    const pct = total > 0 ? val / total : 0;
    if (pct <= 0) return '';
    const len = pct * circ;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="34" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-(offset * circ / total)}"/>`;
    offset += val;
    return seg;
  }).join('');
  return `
    <div style="position:relative;width:200px;height:200px;flex-shrink:0;margin:0 auto;">
      <svg width="200" height="200" viewBox="0 0 200 200" style="transform:rotate(-90deg);display:block;">
        <circle cx="100" cy="100" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="34"/>
        ${segs}
      </svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;">
        <div style="font-size:26px;font-weight:800;color:#0f172a;line-height:1">${total}</div>
        <div style="font-size:10px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px">Nhân sự</div>
      </div>
    </div>`;
}

function renderPieLegend(dsPB, total) {
  if (!dsPB || dsPB.length === 0) return '';
  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#0ea5e9', '#ec4899', '#06b6d4'];
  return dsPB.map((pb, i) => {
    const name = pb.label ?? pb.ten_phong_ban ?? 'Phòng ban';
    const count = Number(pb.value ?? pb.so_nhan_vien ?? 0);
    const pct = total > 0 ? ((count / total) * 100).toFixed(1) : '0.0';
    return `<div class="bc-pie-legend-item"><span class="bc-pie-dot" style="background:${colors[i % colors.length]}"></span><span class="bc-pie-dept">${name}</span><span class="bc-pie-count">${count} <small style="color:var(--n-400);font-weight:600">(${pct}%)</small></span></div>`;
  }).join('');
}

function renderKpiBars(dsPB) {
  if (!dsPB || dsPB.length === 0) return '<div class="bc-no-data">Không có dữ liệu chuyên cần</div>';
  return [...dsPB].sort((a, b) => (b.kpi || 0) - (a.kpi || 0)).map(pb => {
    const pct = Math.round(pb.kpi || 0);
    const color = pct >= 85 ? '#10b981' : pct >= 60 ? '#3b82f6' : '#f97316';
    const name = (pb.ten_phong_ban || pb.label || '').replace(/^Phòng\s+/i, '');
    const soNV = pb.so_nhan_vien ?? pb.value ?? 0;
    return `<div class="bc-kpi-row"><div class="bc-kpi-header"><span class="bc-kpi-name">${name}</span><span class="bc-kpi-pct" style="color:${color}">${pct}%</span></div><div class="bc-kpi-track"><div class="bc-kpi-fill" style="width:${pct}%;background:${color}"></div></div><div class="bc-kpi-meta">${soNV} nhân viên</div></div>`;
  }).join('');
}

function getAvatarColor(name) {
  const p=['#3b82f6','#10b981','#f59e0b','#8b5cf6','#ec4899','#0ea5e9','#06b6d4'];
  let h=0; for(let c of (name||'')) h=(h<<5)-h+c.charCodeAt(0);
  return p[Math.abs(h)%p.length];
}
