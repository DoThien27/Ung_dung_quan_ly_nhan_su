/**
 * app.js - Controller chinh, navigation, modal, toast, trang chu tich hop
 */

// ======================================
// TRANG THAI TOAN CUC
// ======================================
const trangThai = {
  nguoiDung: null,
  trangHienTai: 'trang-chu',
};

// ======================================
// TOAST
// ======================================
const toastContainer = document.getElementById('toast-container');

function hienToast(thongBao, loai = 'info') {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${loai}`;
  toast.innerHTML = `<span>${icons[loai]}</span> <span>${thongBao}</span>`;
  toastContainer.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  });
}

// ======================================
// MODAL
// ======================================
const modalOverlay = document.getElementById('modal-overlay');
const modal        = document.getElementById('modal');
const modalTieuDe  = document.getElementById('modal-tieu-de');
const modalBody    = document.getElementById('modal-body');
const modalFooter  = document.getElementById('modal-footer');
const btnDongModal = document.getElementById('btn-dong-modal');

function moModal(tieuDe, bodyHTML, footerHTML = '', lg = false) {
  modalTieuDe.innerHTML = tieuDe;
  modalBody.innerHTML   = bodyHTML;
  modalFooter.innerHTML = footerHTML;
  
  if (lg === 'xl' || lg === 'modal-xl') {
    modal.className = 'modal modal-xl';
  } else if (lg === '2xl' || lg === 'modal-2xl') {
    modal.className = 'modal modal-2xl';
  } else if (typeof lg === 'string' && lg.trim()) {
    modal.className = lg.startsWith('modal') ? lg : `modal ${lg}`;
  } else if (lg === true) {
    modal.className = 'modal modal-lg';
  } else {
    modal.className = 'modal';
  }

  modalOverlay.classList.add('active');
  setTimeout(() => {
    const first = modal.querySelector('input:not([readonly]), select, textarea');
    if (first) first.focus();
  }, 10);
}

function dongModal() {
  modalOverlay.classList.remove('active');
  setTimeout(() => { modalBody.innerHTML = ''; modalFooter.innerHTML = ''; }, 150);
}

btnDongModal.addEventListener('click', dongModal);
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) dongModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { dongModal(); } });

// ======================================
// CONFIRM DIALOG
// ======================================
const confirmOverlay = document.getElementById('confirm-overlay');
let _confirmCallback  = null;

function xacNhan(tieuDe, noiDung, callback, loai = 'danger') {
  document.getElementById('confirm-title').textContent   = tieuDe;
  document.getElementById('confirm-message').textContent = noiDung;
  document.getElementById('confirm-icon').textContent    = loai === 'danger' ? '⚠️' : 'ℹ️';
  const btnOk = document.getElementById('btn-confirm-ok');
  btnOk.className = loai === 'danger' ? 'btn btn-danger' : 'btn btn-primary';
  _confirmCallback = callback;
  confirmOverlay.classList.add('active');
}

document.getElementById('btn-confirm-ok').addEventListener('click', () => {
  confirmOverlay.classList.remove('active');
  if (_confirmCallback) { _confirmCallback(); _confirmCallback = null; }
});
document.getElementById('btn-confirm-huy').addEventListener('click', () => {
  confirmOverlay.classList.remove('active');
  _confirmCallback = null;
});

// ======================================
// DINH DANG
// ======================================
function dinhDangTien(so) {
  if (so == null || isNaN(so)) return '0 đ';
  return Number(so).toLocaleString('vi-VN') + ' đ';
}

function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function dinhDangNgay(ngayStr) {
  if (!ngayStr) return '—';
  let d = ngayStr;
  if (!(d instanceof Date)) d = new Date(ngayStr);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
  return escapeHTML(String(ngayStr));
}

function toInputDate(ngayStr) {
  if (!ngayStr) return '';
  let d = ngayStr;
  if (!(d instanceof Date)) d = new Date(ngayStr);
  if (!isNaN(d.getTime())) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return '';
}

function dinhDangNgayGio(ngayStr) {
  if (!ngayStr) return '—';
  let d = ngayStr;
  if (!(d instanceof Date)) d = new Date(ngayStr);
  if (!isNaN(d.getTime())) {
    const min = String(d.getMinutes()).padStart(2, '0');
    const hour = String(d.getHours()).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${hour}:${min} ${day}/${month}/${year}`;
  }
  return escapeHTML(String(ngayStr));
}

function layInitial(hoTen) {
  if (!hoTen) return '?';
  const parts = hoTen.trim().split(' ');
  return parts[parts.length - 1].charAt(0).toUpperCase();
}

const _mauAvatar = ['#4f46e5','#7c3aed','#db2777','#059669','#d97706','#0284c7','#dc2626','#0891b2'];
function layMauAvatar(hoTen) {
  let sum = 0;
  for (const c of (hoTen || '')) sum += c.charCodeAt(0);
  return _mauAvatar[sum % _mauAvatar.length];
}

function taoAvatarHTML(hoTen, size = 'md') {
  return `<div class="avatar avatar-${size}" style="background:${layMauAvatar(hoTen)}">${layInitial(hoTen)}</div>`;
}

function dinhDangSoNgay(so) {
  if (!so && so !== 0) return '—';
  return `${so} ngày`;
}

// ======================================
// NAVIGATION
// ======================================
const _danhSachTrang = {
  'trang-chu': { tieuDe: 'Bàn làm việc', moTa: 'Tổng quan chỉ số nhân sự trong ngày' },
  'nhan-vien': { tieuDe: 'Hồ sơ nhân sự', moTa: 'Thông tin hồ sơ và lý lịch nhân viên' },
  'phong-ban': { tieuDe: 'Phòng ban', moTa: 'Quản lý sơ đồ tổ chức và các phòng ban trực thuộc' },
  'chuc-vu':   { tieuDe: 'Danh mục chức danh', moTa: 'Thiết lập vị trí và khung lương' },
  'cham-cong': { tieuDe: 'Quản lý công nhật', moTa: 'Ghi nhận thời gian và ngày công' },
  'nghi-phep': { tieuDe: 'Quản lý nghỉ phép', moTa: 'Đơn xin nghỉ phép và quy trình xét duyệt' },
  'hop-dong':  { tieuDe: 'Hợp đồng lao động', moTa: 'Quản lý thời hạn và biến động hợp đồng' },
  'bang-luong':{ tieuDe: 'Bảng lương định kỳ', moTa: 'Tổng hợp thu nhập và chi phí nhân sự' },
  'bao-cao':   { tieuDe: 'Phân tích & Báo cáo', moTa: 'Báo cáo quản trị và số liệu tổng hợp' },
  'tai-khoan': { tieuDe: 'Quản trị truy cập', moTa: 'Phân quyền và bảo mật tài khoản' },
  'lich-su':   { tieuDe: 'Nhật ký hệ thống', moTa: 'Truy vết hoạt động và nhật ký vận hành' },
  'sao-luu':   { tieuDe: 'Sao lưu & Phục hồi', moTa: 'Bảo vệ dữ liệu và sao lưu cơ sở dữ liệu' },
};

const _trangAdminOnly = ['phong-ban','chuc-vu','tai-khoan', 'lich-su', 'sao-luu'];
const _trangDirectorOnly = ['trang-chu']; // admin + giamdoc
const _trangManagerOnly = ['nhan-vien','cham-cong','bang-luong','bao-cao']; 

function layTrangMacDinh(quyen) {
  if (quyen === 'admin' || quyen === 'giamdoc') return 'trang-chu';
  if (quyen === 'truongphong') return 'nhan-vien';
  return 'cham-cong'; // nhanvien, thucTap
}

async function chuyenTrang(tenTrang, params = {}) {
  const user = trangThai.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';

  // Phan quyen truy cap trang
  const isAdmin = quyen === 'admin';
  const isGiamdoc = quyen === 'giamdoc';
  const isTruongphong = quyen === 'truongphong';

  if (_trangAdminOnly.includes(tenTrang) && !isAdmin) {
    hienToast('Chức năng này chỉ dành cho Quản trị viên hệ thống', 'error');
    const trangMacDinh = layTrangMacDinh(quyen);
    if (tenTrang !== trangMacDinh) return chuyenTrang(trangMacDinh);
    return;
  }

  if (_trangDirectorOnly.includes(tenTrang) && !isAdmin && !isGiamdoc) {
    hienToast('Chức năng này chỉ dành cho Admin hoặc Ban Giám Đốc', 'warning');
    const trangMacDinh = layTrangMacDinh(quyen);
    if (tenTrang !== trangMacDinh) return chuyenTrang(trangMacDinh);
    return;
  }

  if (tenTrang === 'bao-cao' && !isAdmin && !isGiamdoc && !isTruongphong) {
    hienToast('Chức năng Báo cáo chỉ dành cho Quản trị viên, Ban Giám Đốc và Trưởng phòng', 'warning');
    const trangMacDinh = layTrangMacDinh(quyen);
    if (tenTrang !== trangMacDinh) return chuyenTrang(trangMacDinh);
    return;
  }

  trangThai.trangHienTai = tenTrang;
  trangThai.thamSoTrang  = params;

  // Update nav
  document.querySelectorAll('.nav-item').forEach(item =>
    item.classList.toggle('active', item.dataset.page === tenTrang)
  );

  // Show/hide pages
  document.querySelectorAll('#page-container > [id$="-page"]').forEach(page => {
    const isActive = page.id === `${tenTrang}-page`;
    page.classList.toggle('hidden', !isActive);
  });

  // Header
  const info = _danhSachTrang[tenTrang] || {};
  document.getElementById('header-tieu-de').textContent = info.tieuDe || tenTrang;
  document.getElementById('header-mo-ta').textContent   = info.moTa   || '';
  document.getElementById('header-actions').innerHTML   = '';

  // Load content
  switch (tenTrang) {
    case 'trang-chu': await taiTrangChu(); break;
    case 'nhan-vien': await taiTrangNhanVien(params); break;
    case 'phong-ban': await taiTrangPhongBan(); break;
    case 'chuc-vu':   await taiTrangChucVu();   break;
    case 'cham-cong': await taiTrangChamCong(params);  break;
    case 'nghi-phep': if(typeof taiTrangNghiPhep === 'function') await taiTrangNghiPhep(params); break;
    case 'hop-dong':  if(typeof taiTrangHopDong === 'function') await taiTrangHopDong(params); break;
    case 'bang-luong':await taiTrangBangLuong(params); break;
    case 'bao-cao':   await taiTrangBaoCao();   break;
    case 'tai-khoan': if(typeof taiTrangTaiKhoan === 'function') await taiTrangTaiKhoan(); break;
    case 'lich-su':   if(typeof taiTrangLichSu === 'function') await taiTrangLichSu(); break;
    case 'sao-luu':   if(typeof taiTrangSaoLuu === 'function') await taiTrangSaoLuu(); break;
  }
}

// Nav click events
document.querySelectorAll('.nav-item').forEach(item =>
  item.addEventListener('click', () => chuyenTrang(item.dataset.page))
);

// ======================================
// TRANG CHU — HE THONG DASHBOARD HRM TOAN DIEN
// ======================================

let dashboardState = {
  thang: new Date().getMonth() + 1,
  nam: new Date().getFullYear(),
  tabCanXuLy: 'tatCa',
  dangTai: false,
  data: null
};

async function taiTrangChu() {
  const container = document.getElementById('trang-chu-page');
  if (!container) return;

  container.innerHTML = `
    <div class="flex-center" style="height:320px; flex-direction:column; gap:12px">
      <div class="spinner"></div>
      <div style="font-size:13px; color:var(--n-500); font-weight:600">Đang đồng bộ dữ liệu Dashboard...</div>
    </div>
  `;

  try {
    const user = window.trangThai?.nguoiDung;
    const res = await window.api.thongKe.layTongHop(dashboardState.thang, dashboardState.nam);

    if (!res || !res.ok) {
      const msgLoi = res?.loi || 'Không thể tải dữ liệu thống kê từ hệ thống.';
      container.innerHTML = `
        <div class="db-card" style="margin-top:20px; text-align:center; padding:40px 20px">
          <div style="font-size:42px; margin-bottom:12px">⚠️</div>
          <h3 style="color:var(--danger); font-size:17px; margin-bottom:6px">Lỗi tải dữ liệu Dashboard</h3>
          <p style="color:var(--n-600); font-size:13px; max-width:500px; margin:0 auto 16px">${escapeHTML(msgLoi)}</p>
          <button class="btn btn-primary" onclick="taiTrangChu()">🔄 Thử lại kết nối</button>
        </div>
      `;
      return;
    }

    dashboardState.data = res.data;
    renderDashboardUI(res.data, user);

  } catch (err) {
    console.error('[Dashboard Error]:', err);
    container.innerHTML = `
      <div class="db-card" style="margin-top:20px; text-align:center; padding:40px 20px">
        <div style="font-size:42px; margin-bottom:12px">❌</div>
        <h3 style="color:var(--danger); font-size:17px; margin-bottom:6px">Lỗi không mong muốn</h3>
        <p style="color:var(--n-600); font-size:13px; margin-bottom:16px">${escapeHTML(err.message)}</p>
        <button class="btn btn-primary" onclick="taiTrangChu()">🔄 Tải lại trang</button>
      </div>
    `;
  }
}

function renderDashboardUI(data, user) {
  const container = document.getElementById('trang-chu-page');
  if (!container) return;

  const now = new Date();
  const tenNguoiDung = user?.ho_ten || user?.ten_dang_nhap || 'Quản trị viên';
  const quyen = user?.quyen || 'nhanvien';
  const vaiTroText = {
    admin: 'Quản trị viên cấp cao',
    giamdoc: 'Ban Giám Đốc',
    truongphong: 'Trưởng phòng ban',
    nhanvien: 'Nhân viên chính thức',
    thucTap: 'Thực tập sinh'
  }[quyen] || 'Nhân viên';

  const ngayHeThongStr = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const isAdminOrBoss = ['admin', 'giamdoc'].includes(quyen);
  const isManager = quyen === 'truongphong';

  const kpi = data.kpi || {};
  const tiLeChamCong = data.tiLeChamCong || {};
  const theoPhongBan = Array.isArray(data.theoPhongBan) ? data.theoPhongBan : [];
  const xuHuongChamCong = Array.isArray(data.xuHuongChamCong) ? data.xuHuongChamCong : [];
  const bienDongNhanSu = Array.isArray(data.bienDongNhanSu) ? data.bienDongNhanSu : [];
  const canXuLy = data.canXuLy || { donNghiPhep: [], hopDongSapHetHan: [], chamCongBatThuong: [], tongSoViec: 0 };
  const nhanVienMoi = Array.isArray(data.nhanVienMoi) ? data.nhanVienMoi : [];
  const hoatDongGanDay = Array.isArray(data.hoatDongGanDay) ? data.hoatDongGanDay : [];
  const tongQuanLuong = data.tongQuanLuong || {};

  // Build Options thang/nam
  let thangOpts = '';
  for (let m = 1; m <= 12; m++) {
    thangOpts += `<option value="${m}" ${m === dashboardState.thang ? 'selected' : ''}>Tháng ${m}</option>`;
  }
  let namOpts = '';
  const currentYear = now.getFullYear();
  for (let y = currentYear - 2; y <= currentYear + 1; y++) {
    namOpts += `<option value="${y}" ${y === dashboardState.nam ? 'selected' : ''}>Năm ${y}</option>`;
  }

  container.innerHTML = `
    <div class="db-container">
      
      <!-- KHU VUC 1: BANNER VA LỜI CHÀO GỌN GÀNG -->
      <div class="db-welcome-banner">
        <div class="db-banner-left">
          <div class="db-banner-title">
            <span>Xin chào, ${escapeHTML(tenNguoiDung)}!</span>
            <span style="font-size:20px">👋</span>
          </div>
          <div class="db-banner-sub">
            <span>📅 ${ngayHeThongStr}</span>
            <span style="opacity:0.6">|</span>
            <span class="db-role-pill">${vaiTroText}</span>
          </div>
        </div>

        <div class="db-banner-actions">
          ${isAdminOrBoss ? `
            <button class="db-action-btn primary" onclick="if(typeof hienFormThemNV === 'function') hienFormThemNV(); else chuyenTrang('nhan-vien');">
              <span>👤 + Tiếp nhận NV</span>
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('cham-cong')">
              <span>📅 Chấm công</span>
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('nghi-phep', {trangThai:'choDuyet'})">
              <span>🏖️ Nghỉ phép</span>
              ${kpi.donChoDuyet > 0 ? `<span class="db-action-badge">${kpi.donChoDuyet}</span>` : ''}
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('hop-dong', {trangThai:'sapHetHan'})">
              <span>📑 Hợp đồng</span>
              ${kpi.hdSapHetHan > 0 ? `<span class="db-action-badge">${kpi.hdSapHetHan}</span>` : ''}
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('bang-luong')">
              <span>💰 Bảng lương</span>
            </button>
          ` : isManager ? `
            <button class="db-action-btn primary" onclick="if(typeof hienFormThemNV === 'function') hienFormThemNV(); else chuyenTrang('nhan-vien');">
              <span>👤 + Thêm NV phòng</span>
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('cham-cong')">
              <span>📅 Chấm công phòng</span>
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('nghi-phep', {trangThai:'choDuyet'})">
              <span>🏖️ Duyệt nghỉ</span>
              ${kpi.donChoDuyet > 0 ? `<span class="db-action-badge">${kpi.donChoDuyet}</span>` : ''}
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('bang-luong')">
              <span>💰 Bảng lương</span>
            </button>
          ` : `
            <button class="db-action-btn primary" onclick="chuyenTrang('cham-cong')">
              <span>📅 Chấm công của tôi</span>
            </button>
            <button class="db-action-btn" onclick="if(typeof hienModalTaoDonNghi === 'function') hienModalTaoDonNghi(); else chuyenTrang('nghi-phep');">
              <span>🏖️ + Tạo đơn xin nghỉ</span>
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('hop-dong')">
              <span>📑 Hợp đồng của tôi</span>
            </button>
            <button class="db-action-btn" onclick="chuyenTrang('bang-luong')">
              <span>💰 Phiếu lương</span>
            </button>
          `}
        </div>
      </div>

      <!-- DIEU KHIEN KY THONG KE VA LAM MOI -->
      <div class="db-controls-bar">
        <div class="db-section-heading">
          <span>📊</span>
          <span>Chỉ số vận hành hệ thống</span>
          <span style="font-size:12px; font-weight:normal; color:var(--n-500); margin-left:4px">
            (Cập nhật lúc ${now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })})
          </span>
        </div>

        <div style="display:flex; align-items:center; gap:8px">
          <div class="db-period-wrap">
            <span style="font-size:12px; color:var(--n-500); font-weight:600">Kỳ thống kê:</span>
            <select class="db-period-select" id="db-sel-thang" onchange="doiKyThongKeDashboard()">
              ${thangOpts}
            </select>
            <span style="color:var(--n-300)">/</span>
            <select class="db-period-select" id="db-sel-nam" onchange="doiKyThongKeDashboard()">
              ${namOpts}
            </select>
          </div>

          <button class="db-period-btn" onclick="taiTrangChu()" title="Tải lại toàn bộ dữ liệu">
            <span>🔄</span>
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      <!-- KHU VUC 2: 6 THE THONG KE NHAN SU (KPI) -->
      ${renderDashboardKPIs(kpi)}

      <!-- KHU VUC 3: BIỂU ĐỒ PHÂN TÍCH NHÂN SỰ (HANG 1: DONUT & PHONG BAN) -->
      <div class="db-charts-row">
        
        <!-- Bieu do A: Tinh hinh cham cong hom nay (Donut SVG) -->
        <div class="db-card">
          <div class="db-card-header">
            <div>
              <div class="db-card-title">
                <span>⏱️</span>
                <span>Tình hình chấm công hôm nay</span>
              </div>
              <div style="font-size:11.5px; color:var(--n-500); margin-top:2px">
                Phân bổ trạng thái công nhật thực tế trong ngày
              </div>
            </div>
            <a class="db-card-link" onclick="chuyenTrang('cham-cong')">Bảng công →</a>
          </div>
          <div id="db-donut-wrap">
            ${renderDonutChamCongSVG(tiLeChamCong)}
          </div>
        </div>

        <!-- Bieu do B: Co cau nhan su theo phong ban -->
        <div class="db-card">
          <div class="db-card-header">
            <div>
              <div class="db-card-title">
                <span>🏢</span>
                <span>Nhân sự theo phòng ban</span>
              </div>
              <div style="font-size:11.5px; color:var(--n-500); margin-top:2px">
                Nhấp vào phòng ban để xem danh sách nhân sự chi tiết
              </div>
            </div>
            ${isAdminOrBoss ? `<a class="db-card-link" onclick="chuyenTrang('phong-ban')">Quản lý sơ đồ →</a>` : ''}
          </div>
          <div id="db-dept-wrap">
            ${renderBarPhongBan(theoPhongBan, kpi.dangLamViec || kpi.tongNhanVien || 1)}
          </div>
        </div>
      </div>

      <!-- KHU VUC 3 (TIEP THEO): BIỂU ĐỒ XU HƯỚNG & BIẾN ĐỘNG (HANG 2) -->
      <div class="db-charts-equal">
        
        <!-- Bieu do C: Xu huong cham cong 7 ngay gan nhat -->
        <div class="db-card">
          <div class="db-card-header">
            <div>
              <div class="db-card-title">
                <span>📈</span>
                <span>Xu hướng chấm công (7 ngày qua)</span>
              </div>
              <div style="font-size:11.5px; color:var(--n-500); margin-top:2px">
                Biến động tỷ lệ đi làm, đi muộn và vắng mặt theo ngày thực tế
              </div>
            </div>
            <span style="font-size:11px; font-weight:700; color:var(--p-700); background:var(--p-50); padding:3px 8px; border-radius:6px">7 ngày gần nhất</span>
          </div>
          <div id="db-trend-wrap">
            ${renderXuHuongChamCongSVG(xuHuongChamCong)}
          </div>
        </div>

        <!-- Bieu do D: Bien dong nhan su (6 thang gan nhat) -->
        <div class="db-card">
          <div class="db-card-header">
            <div>
              <div class="db-card-title">
                <span>👥</span>
                <span>Biến động nhân sự (6 tháng gần nhất)</span>
              </div>
              <div style="font-size:11.5px; color:var(--n-500); margin-top:2px">
                So sánh số lượng tuyển dụng mới và thôi việc theo từng tháng
              </div>
            </div>
            <span style="font-size:11px; font-weight:700; color:var(--success); background:#dcfce7; padding:3px 8px; border-radius:6px">6 tháng gần nhất</span>
          </div>
          <div id="db-growth-wrap">
            ${renderBienDongNhanSuSVG(bienDongNhanSu)}
          </div>
        </div>
      </div>

      <!-- KHU VUC 4: CONG VIEC CAN XU LY (TO-DO MANAGEMENT) -->
      <div class="db-card">
        <div class="db-card-header">
          <div style="display:flex; align-items:center; gap:10px">
            <div class="db-card-title">
              <span>⚡</span>
              <span>Công việc cần xử lý</span>
            </div>
            <span class="db-action-badge" style="background:${canXuLy.tongSoViec > 0 ? '#ef4444' : '#10b981'}">
              ${canXuLy.tongSoViec} việc
            </span>
          </div>

          <div class="db-task-tabs">
            <button class="db-task-tab ${dashboardState.tabCanXuLy === 'tatCa' ? 'active' : ''}" onclick="doiTabCongViecDashboard('tatCa')">
              Tất cả (${canXuLy.tongSoViec})
            </button>
            <button class="db-task-tab ${dashboardState.tabCanXuLy === 'donNghi' ? 'active' : ''}" onclick="doiTabCongViecDashboard('donNghi')">
              🏖️ Đơn nghỉ chờ duyệt (${canXuLy.donNghiPhep?.length || 0})
            </button>
            <button class="db-task-tab ${dashboardState.tabCanXuLy === 'hopDong' ? 'active' : ''}" onclick="doiTabCongViecDashboard('hopDong')">
              📑 HĐ sắp hết hạn (${canXuLy.hopDongSapHetHan?.length || 0})
            </button>
            <button class="db-task-tab ${dashboardState.tabCanXuLy === 'chamCong' ? 'active' : ''}" onclick="doiTabCongViecDashboard('chamCong')">
              ⏰ Chấm công cần xác minh (${canXuLy.chamCongBatThuong?.length || 0})
            </button>
          </div>
        </div>

        <div id="db-task-list-wrap">
          ${renderCongViecCanXuLy(canXuLy, dashboardState.tabCanXuLy, user)}
        </div>
      </div>

      <!-- KHU VUC 5: NHAN VIEN MOI GIA NHAP & NHAT KY HOAT DONG GAN DAY -->
      <div class="db-charts-equal">
        
        <!-- Nhan vien moi -->
        <div class="db-card">
          <div class="db-card-header">
            <div class="db-card-title">
              <span>🌟</span>
              <span>Nhân viên mới gia nhập</span>
            </div>
            <a class="db-card-link" onclick="chuyenTrang('nhan-vien')">Xem tất cả hồ sơ →</a>
          </div>
          <div class="db-hire-list">
            ${nhanVienMoi.length > 0 ? nhanVienMoi.map(nv => `
              <div class="db-hire-item" onclick="if(typeof hienChiTietNV==='function') hienChiTietNV(${nv.id})">
                <div class="db-hire-avatar">
                  ${(nv.ho_ten || 'N').trim().slice(-1).toUpperCase()}
                </div>
                <div class="db-hire-details">
                  <div class="db-hire-name">${escapeHTML(nv.ho_ten)}</div>
                  <div class="db-hire-meta">
                    <span>${escapeHTML(nv.ten_phong_ban || 'Phòng ban —')}</span> · 
                    <span>${escapeHTML(nv.ten_chuc_vu || 'Chức vụ —')}</span>
                  </div>
                </div>
                <div style="text-align:right">
                  <span class="tag" style="font-size:11px">${dinhDangNgay(nv.ngay_vao_lam)}</span>
                  <div style="font-size:10px; color:var(--n-400); margin-top:2px">${escapeHTML(nv.ma_nhan_vien || '')}</div>
                </div>
              </div>
            `).join('') : `
              <div class="db-empty-state">
                <div class="db-empty-icon">👥</div>
                <div class="db-empty-title">Chưa có nhân viên mới gia nhập</div>
                <div style="font-size:12px">Nhân viên mới tiếp nhận sẽ hiển thị tại đây.</div>
              </div>
            `}
          </div>
        </div>

        <!-- Hoat dong gan day (Audit Log) -->
        <div class="db-card">
          <div class="db-card-header">
            <div class="db-card-title">
              <span>📜</span>
              <span>Nhật ký hoạt động gần đây</span>
            </div>
            ${isAdminOrBoss ? `<a class="db-card-link" onclick="chuyenTrang('lich-su')">Toàn bộ nhật ký →</a>` : ''}
          </div>
          <div class="db-activity-feed">
            ${hoatDongGanDay.length > 0 ? hoatDongGanDay.map(log => {
              const iconMap = {
                'ĐĂNG NHẬP': '🔑', 'ĐĂNG XUẤT': '🚪',
                'THÊM NHÂN VIÊN': '👤', 'SỬA NHÂN VIÊN': '✏️', 'XÓA NHÂN VIÊN': '🗑️',
                'DUYỆT ĐƠN NGHỈ': '🏖️', 'TỪ CHỐI ĐƠN NGHỈ': '❌', 'TẠO ĐƠN NGHỈ': '📝',
                'GIA HẠN HỢP ĐỒNG': '📑', 'TẠO HỢP ĐỒNG': '📄',
                'TÍNH LƯƠNG': '💰', 'CHỐT BẢNG LƯƠNG': '🔒',
                'GHI NHẬN CHẤM CÔNG': '📅'
              };
              const icon = iconMap[log.hanh_dong] || '⚙️';
              const timeStr = log.thoi_gian ? dinhDangNgayGio(log.thoi_gian) : '';

              return `
                <div class="db-activity-item">
                  <div class="db-activity-icon">${icon}</div>
                  <div class="db-activity-body">
                    <div class="db-activity-text">
                      <span class="db-activity-user">${escapeHTML(log.nguoi_dung || 'Hệ thống')}</span>: 
                      <span>${escapeHTML(log.hanh_dong || '')}</span> - 
                      <span style="color:var(--n-600)">${escapeHTML(log.doi_tuong || '')}</span>
                    </div>
                    <div class="db-activity-time">⏰ ${timeStr}</div>
                  </div>
                </div>
              `;
            }).join('') : `
              <div class="db-empty-state">
                <div class="db-empty-icon">📜</div>
                <div class="db-empty-title">Chưa có nhật ký hoạt động</div>
                <div style="font-size:12px">Các thao tác của người dùng sẽ được lưu trữ tự động.</div>
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- KHU VUC 6: TÓM TẮT TÌNH HÌNH LƯƠNG THÁNG / QUYỀN LỢI CÁ NHÂN -->
      ${renderTongQuanLuong(tongQuanLuong, user)}

    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 2: RENDER 6 THE KPI
// ----------------------------------------------------
function renderDashboardKPIs(kpi) {
  const dangLam = Number(kpi.dangLamViec || 0);
  const coMat = Number(kpi.coMatHomNay || 0);
  const diMuon = Number(kpi.diMuonHomNay || 0);
  const nghiPhep = Number(kpi.nghiPhepHomNay || 0);
  const donCho = Number(kpi.donChoDuyet || 0);
  const hdHetHan = Number(kpi.hdSapHetHan || 0);
  const tongNV = Number(kpi.tongNhanVien || dangLam);

  const tiLeCoMat = dangLam > 0 ? ((coMat / dangLam) * 100).toFixed(1) : 0;

  return `
    <div class="db-kpi-grid">
      
      <!-- The 1: Tong nhan vien -->
      <div class="db-kpi-card kpi-blue" onclick="chuyenTrang('nhan-vien')" title="Xem danh sách nhân viên">
        <div class="db-kpi-header">
          <span class="db-kpi-label">Tổng nhân sự</span>
          <div class="db-kpi-icon">👥</div>
        </div>
        <div class="db-kpi-value">${dangLam}</div>
        <div class="db-kpi-sub">
          <span>Hồ sơ lưu trữ: <strong>${tongNV}</strong></span>
        </div>
      </div>

      <!-- The 2: Co mat hom nay -->
      <div class="db-kpi-card kpi-green" onclick="chuyenTrang('cham-cong')" title="Xem chi tiết chấm công hôm nay">
        <div class="db-kpi-header">
          <span class="db-kpi-label">Có mặt hôm nay</span>
          <div class="db-kpi-icon">✅</div>
        </div>
        <div class="db-kpi-value">${coMat}</div>
        <div class="db-kpi-sub">
          <span>Tỷ lệ có mặt: <strong>${tiLeCoMat}%</strong> quân số</span>
        </div>
      </div>

      <!-- The 3: Di muon hom nay -->
      <div class="db-kpi-card kpi-amber" onclick="chuyenTrang('cham-cong')" title="Xem nhân viên đi muộn hôm nay">
        <div class="db-kpi-header">
          <span class="db-kpi-label">Đi muộn hôm nay</span>
          <div class="db-kpi-icon">⏰</div>
        </div>
        <div class="db-kpi-value" style="color:#d97706">${diMuon}</div>
        <div class="db-kpi-sub">
          <span>${diMuon > 0 ? 'Cần xác minh giờ vào' : 'Tất cả đi làm đúng giờ'}</span>
        </div>
      </div>

      <!-- The 4: Nghi phep hom nay -->
      <div class="db-kpi-card kpi-purple" onclick="chuyenTrang('nghi-phep')" title="Xem đơn nghỉ phép">
        <div class="db-kpi-header">
          <span class="db-kpi-label">Nghỉ phép hôm nay</span>
          <div class="db-kpi-icon">🏖️</div>
        </div>
        <div class="db-kpi-value" style="color:#7c3aed">${nghiPhep}</div>
        <div class="db-kpi-sub">
          <span>${kpi.vangMatHomNay > 0 ? `Vắng khác: ${kpi.vangMatHomNay} người` : 'Đã duyệt có phép'}</span>
        </div>
      </div>

      <!-- The 5: Don nghi cho duyet -->
      <div class="db-kpi-card kpi-orange" onclick="chuyenTrang('nghi-phep', {trangThai:'choDuyet'})" title="Xem các đơn nghỉ cần phê duyệt">
        <div class="db-kpi-header">
          <span class="db-kpi-label">Đơn chờ duyệt</span>
          <div class="db-kpi-icon">⏳</div>
        </div>
        <div class="db-kpi-value" style="color:#ea580c">${donCho}</div>
        <div class="db-kpi-sub">
          <span>${donCho > 0 ? 'Đang cần lãnh đạo duyệt' : 'Đã duyệt hoàn tất'}</span>
        </div>
      </div>

      <!-- The 6: Hop dong sap het han -->
      <div class="db-kpi-card kpi-slate" onclick="chuyenTrang('hop-dong', {trangThai:'sapHetHan'})" title="Xem hợp đồng sắp hết hạn trong 30 ngày">
        <div class="db-kpi-header">
          <span class="db-kpi-label">HĐ sắp hết hạn</span>
          <div class="db-kpi-icon">📑</div>
        </div>
        <div class="db-kpi-value" style="color:#475569">${hdHetHan}</div>
        <div class="db-kpi-sub">
          <span>Hết hạn trong vòng 30 ngày</span>
        </div>
      </div>

    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 3: RENDER BIỂU ĐỒ DONUT CHẤM CÔNG SVG
// ----------------------------------------------------
function renderDonutChamCongSVG(tiLe) {
  const dungGio  = Number(tiLe.diLamDungGio || 0);
  const diMuon   = Number(tiLe.diMuon || 0);
  const nghiPhep = Number(tiLe.nghiPhep || 0);
  const vang     = Number(tiLe.vangKhongPhep || 0);
  const thieu    = Number(tiLe.thieuGio || 0);
  const chuaCC   = Number(tiLe.chuaChamCong || 0);
  const tong     = dungGio + diMuon + nghiPhep + vang + thieu + chuaCC;

  if (tong === 0) {
    return `
      <div class="db-empty-state">
        <div class="db-empty-icon">📅</div>
        <div class="db-empty-title">Chưa có dữ liệu chấm công hôm nay</div>
        <div style="font-size:12px; margin-bottom:12px">Nhân viên chưa thực hiện chấm công hoặc chưa ghi nhận.</div>
        <button class="btn btn-sm btn-outline" onclick="chuyenTrang('cham-cong')">Ghi nhận chấm công ngay</button>
      </div>
    `;
  }

  const items = [
    { label: 'Đúng giờ', count: dungGio, color: '#10b981' },
    { label: 'Đi muộn', count: diMuon, color: '#f59e0b' },
    { label: 'Nghỉ phép', count: nghiPhep, color: '#3b82f6' },
    { label: 'Vắng mặt', count: vang, color: '#ef4444' },
    { label: 'Thiếu giờ', count: thieu, color: '#8b5cf6' },
    { label: 'Chưa chấm', count: chuaCC, color: '#94a3b8' }
  ];

  const R = 54;
  const C = 2 * Math.PI * R; // ~339.292
  let accumulatedOffset = 0;

  const circlesSVG = items.map(it => {
    if (it.count <= 0) return '';
    const pct = it.count / tong;
    const strokeDash = pct * C;
    const dashArray = `${strokeDash.toFixed(2)} ${(C - strokeDash).toFixed(2)}`;
    const dashOffset = (-accumulatedOffset * C).toFixed(2);
    accumulatedOffset += pct;

    return `
      <circle cx="90" cy="90" r="${R}"
        fill="transparent"
        stroke="${it.color}"
        stroke-width="22"
        stroke-dasharray="${dashArray}"
        stroke-dashoffset="${dashOffset}"
        style="transition: stroke-dasharray 0.5s ease"
      >
        <title>${it.label}: ${it.count} người (${(pct*100).toFixed(1)}%)</title>
      </circle>
    `;
  }).join('');

  const coMatRate = tong > 0 ? (((dungGio + diMuon) / tong) * 100).toFixed(0) : 0;

  return `
    <div class="db-donut-layout">
      <div class="db-donut-svg-wrap">
        <svg viewBox="0 0 180 180" width="180" height="180" style="transform: rotate(-90deg)">
          <circle cx="90" cy="90" r="${R}" fill="transparent" stroke="#f1f5f9" stroke-width="22" />
          ${circlesSVG}
        </svg>
        <div class="db-donut-center">
          <div class="db-donut-center-val">${coMatRate}%</div>
          <div class="db-donut-center-lbl">Có mặt</div>
        </div>
      </div>

      <div class="db-legend-list">
        ${items.map(it => {
          const pct = tong > 0 ? ((it.count / tong) * 100).toFixed(1) : 0;
          return `
            <div class="db-legend-item">
              <div class="db-legend-name">
                <span class="db-legend-dot" style="background:${it.color}"></span>
                <span>${it.label}</span>
              </div>
              <div class="db-legend-val">
                <span>${it.count}</span>
                <span class="db-legend-pct">${pct}%</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 3: RENDER THANH NHÂN SỰ THEO PHÒNG BAN
// ----------------------------------------------------
function renderBarPhongBan(dsPB, tongQuanso) {
  if (!Array.isArray(dsPB) || dsPB.length === 0) {
    return `
      <div class="db-empty-state">
        <div class="db-empty-icon">🏢</div>
        <div class="db-empty-title">Chưa có danh mục phòng ban</div>
        <div style="font-size:12px">Hãy tạo phòng ban để phân bổ nhân sự.</div>
      </div>
    `;
  }

  const topPB = dsPB.slice(0, 6);

  return `
    <div class="db-dept-list">
      ${topPB.map(pb => {
        const count = Number(pb.so_nhan_vien || 0);
        const pct = tongQuanso > 0 ? Math.min(100, (count / tongQuanso) * 100).toFixed(1) : 0;

        return `
          <div class="db-dept-row" onclick="chuyenTrang('nhan-vien', { phongBanId: ${pb.id} })" title="Xem danh sách nhân viên phòng ${escapeHTML(pb.ten_phong_ban)}">
            <div class="db-dept-header">
              <span class="db-dept-name">${escapeHTML(pb.ten_phong_ban)}</span>
              <span class="db-dept-count">${count} người <span style="color:var(--n-400);font-weight:normal">(${pct}%)</span></span>
            </div>
            <div class="db-progress-track">
              <div class="db-progress-fill" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 3: RENDER XU HƯỚNG CHẤM CÔNG 7 NGÀY (SVG)
// ----------------------------------------------------
function renderXuHuongChamCongSVG(xuHuong) {
  if (!Array.isArray(xuHuong) || xuHuong.length === 0) {
    return `<div class="db-empty-state"><div class="db-empty-icon">📈</div><div>Chưa đủ dữ liệu 7 ngày qua.</div></div>`;
  }

  const maxVal = Math.max(...xuHuong.map(d => Math.max(Number(d.di_lam||0), Number(d.di_muon||0), Number(d.nghi_vang||0))), 5);
  const W = 520;
  const H = 200;
  const padBottom = 32;
  const padTop = 30;
  const chartH = H - padTop - padBottom;
  const step = W / xuHuong.length;

  const bars = xuHuong.map((d, idx) => {
    const xBase = idx * step + 12;
    const diLamH = (Number(d.di_lam || 0) / maxVal) * chartH;
    const diMuonH = (Number(d.di_muon || 0) / maxVal) * chartH;
    const nghiH = (Number(d.nghi_vang || 0) / maxVal) * chartH;

    const yBase = H - padBottom;
    const ngayLabel = d.ngay ? d.ngay.split('-').slice(1).reverse().join('/') : '';

    return `
      <g>
        <!-- Di lam (Xanh) -->
        <rect x="${xBase}" y="${yBase - diLamH}" width="12" height="${diLamH}" fill="#10b981" rx="3">
          <title>${d.thu} (${ngayLabel}): ${d.di_lam} đi làm</title>
        </rect>
        <!-- Di muon (Cam) -->
        <rect x="${xBase + 14}" y="${yBase - diMuonH}" width="12" height="${diMuonH}" fill="#f59e0b" rx="3">
          <title>${d.thu} (${ngayLabel}): ${d.di_muon} đi muộn</title>
        </rect>
        <!-- Nghi vang (Do) -->
        <rect x="${xBase + 28}" y="${yBase - nghiH}" width="12" height="${nghiH}" fill="#ef4444" rx="3">
          <title>${d.thu} (${ngayLabel}): ${d.nghi_vang} nghỉ/vắng</title>
        </rect>
        <!-- Label X -->
        <text x="${xBase + 26}" y="${H - 12}" font-size="11" text-anchor="middle" fill="#64748b" font-weight="600">${d.thu}</text>
      </g>
    `;
  }).join('');

  return `
    <div style="width:100%; overflow-x:auto">
      <div style="display:flex; justify-content:flex-end; gap:14px; font-size:11px; margin-bottom:8px">
        <span style="display:flex; align-items:center; gap:5px"><span style="width:10px;height:10px;background:#10b981;border-radius:2px"></span> Đi làm</span>
        <span style="display:flex; align-items:center; gap:5px"><span style="width:10px;height:10px;background:#f59e0b;border-radius:2px"></span> Đi muộn</span>
        <span style="display:flex; align-items:center; gap:5px"><span style="width:10px;height:10px;background:#ef4444;border-radius:2px"></span> Nghỉ/Vắng</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="200" style="display:block">
        <!-- Grid lines -->
        <line x1="0" y1="${padTop}" x2="${W}" y2="${padTop}" stroke="#f1f5f9" stroke-dasharray="4" />
        <line x1="0" y1="${padTop + chartH/2}" x2="${W}" y2="${padTop + chartH/2}" stroke="#f1f5f9" stroke-dasharray="4" />
        <line x1="0" y1="${H - padBottom}" x2="${W}" y2="${H - padBottom}" stroke="#e2e8f0" stroke-width="1.5" />
        ${bars}
      </svg>
    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 3: RENDER BIẾN ĐỘNG NHÂN SỰ 6 THÁNG (SVG)
// ----------------------------------------------------
function renderBienDongNhanSuSVG(bienDong) {
  if (!Array.isArray(bienDong) || bienDong.length === 0) {
    return `<div class="db-empty-state"><div class="db-empty-icon">👥</div><div>Chưa đủ dữ liệu biến động.</div></div>`;
  }

  // Lấy đúng 6 tháng gần nhất theo tiêu đề "Biến động nhân sự (6 tháng gần nhất)"
  const items = bienDong.length > 6 ? bienDong.slice(-6) : bienDong;
  const count = items.length;

  const maxVal = Math.max(...items.map(m => Math.max(Number(m.vao_lam || 0), Number(m.nghi_viec || 0))), 4);
  const W = 520;
  const H = 200;
  const padBottom = 34;
  const padTop = 32;
  const chartH = H - padTop - padBottom;
  const step = W / count;

  const bars = items.map((m, idx) => {
    const vaoVal = Number(m.vao_lam || 0);
    const nghiVal = Number(m.nghi_viec || 0);
    const vaoH = vaoVal > 0 ? Math.max((vaoVal / maxVal) * chartH, 6) : 0;
    const nghiH = nghiVal > 0 ? Math.max((nghiVal / maxVal) * chartH, 6) : 0;
    const yBase = H - padBottom;

    // Căn giữa 2 cột trong mỗi khoảng tháng (step)
    const barWidth = 16;
    const barGap = 6;
    const xCenter = idx * step + step / 2;
    const xVao = xCenter - barWidth - barGap / 2;
    const xNghi = xCenter + barGap / 2;

    const labelText = m.thang_label || `T${m.thang}/${m.nam}`;

    return `
      <g class="chart-col-group">
        <!-- Cột Tuyển mới (Xanh dương) -->
        ${vaoH > 0 ? `
          <rect x="${xVao}" y="${yBase - vaoH}" width="${barWidth}" height="${vaoH}" fill="#0284c7" rx="3">
            <title>${labelText}: Tuyển mới ${vaoVal} người</title>
          </rect>
          <text x="${xVao + barWidth / 2}" y="${yBase - vaoH - 4}" font-size="10" text-anchor="middle" fill="#0284c7" font-weight="700">${vaoVal}</text>
        ` : `
          <rect x="${xVao}" y="${yBase - 2}" width="${barWidth}" height="2" fill="#e2e8f0" rx="1">
            <title>${labelText}: Tuyển mới 0 người</title>
          </rect>
        `}

        <!-- Cột Thôi việc (Cam) -->
        ${nghiH > 0 ? `
          <rect x="${xNghi}" y="${yBase - nghiH}" width="${barWidth}" height="${nghiH}" fill="#f97316" rx="3">
            <title>${labelText}: Thôi việc ${nghiVal} người</title>
          </rect>
          <text x="${xNghi + barWidth / 2}" y="${yBase - nghiH - 4}" font-size="10" text-anchor="middle" fill="#f97316" font-weight="700">${nghiVal}</text>
        ` : `
          <rect x="${xNghi}" y="${yBase - 2}" width="${barWidth}" height="2" fill="#e2e8f0" rx="1">
            <title>${labelText}: Thôi việc 0 người</title>
          </rect>
        `}

        <!-- Label Thang (Khong bi de, can giua deu) -->
        <text x="${xCenter}" y="${H - 12}" font-size="11" text-anchor="middle" fill="#64748b" font-weight="600">${labelText}</text>
      </g>
    `;
  }).join('');

  return `
    <div style="width:100%; overflow-x:auto">
      <div style="display:flex; justify-content:flex-end; gap:14px; font-size:11px; margin-bottom:8px">
        <span style="display:flex; align-items:center; gap:5px"><span style="width:10px;height:10px;background:#0284c7;border-radius:2px"></span> Tuyển mới</span>
        <span style="display:flex; align-items:center; gap:5px"><span style="width:10px;height:10px;background:#f97316;border-radius:2px"></span> Thôi việc</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="200" style="display:block">
        <!-- Grid lines -->
        <line x1="0" y1="${padTop}" x2="${W}" y2="${padTop}" stroke="#f1f5f9" stroke-dasharray="4" />
        <line x1="0" y1="${padTop + chartH/2}" x2="${W}" y2="${padTop + chartH/2}" stroke="#f1f5f9" stroke-dasharray="4" />
        <line x1="0" y1="${H - padBottom}" x2="${W}" y2="${H - padBottom}" stroke="#e2e8f0" stroke-width="1.5" />
        ${bars}
      </svg>
    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 4: RENDER CÔNG VIỆC CẦN XỬ LÝ (TO-DO LIST)
// ----------------------------------------------------
function renderCongViecCanXuLy(canXuLy, activeTab, user) {
  const quyen = user?.quyen || 'nhanvien';
  const coQuyenDuyet = ['admin', 'giamdoc', 'truongphong'].includes(quyen);

  const donNghi = Array.isArray(canXuLy.donNghiPhep) ? canXuLy.donNghiPhep : [];
  const hopDong = Array.isArray(canXuLy.hopDongSapHetHan) ? canXuLy.hopDongSapHetHan : [];
  const chamCong = Array.isArray(canXuLy.chamCongBatThuong) ? canXuLy.chamCongBatThuong : [];

  let items = [];

  if (activeTab === 'tatCa' || activeTab === 'donNghi') {
    donNghi.forEach(dn => items.push({ type: 'donNghi', data: dn }));
  }
  if (activeTab === 'tatCa' || activeTab === 'hopDong') {
    hopDong.forEach(hd => items.push({ type: 'hopDong', data: hd }));
  }
  if (activeTab === 'tatCa' || activeTab === 'chamCong') {
    chamCong.forEach(cc => items.push({ type: 'chamCong', data: cc }));
  }

  if (items.length === 0) {
    return `
      <div class="db-empty-state" style="padding:40px 16px">
        <div class="db-empty-icon">🎉</div>
        <div class="db-empty-title">Không có công việc nào cần xử lý lúc này</div>
        <div style="font-size:12.5px; color:var(--n-500)">
          Mọi đơn nghỉ phép, thời hạn hợp đồng và bản ghi chấm công đều đang ở trạng thái hoàn tất!
        </div>
      </div>
    `;
  }

  return `
    <div class="db-tasks-wrap">
      ${items.slice(0, 10).map(it => {
        if (it.type === 'donNghi') {
          const dn = it.data;
          return `
            <div class="db-task-item">
              <div class="db-task-info">
                <div class="db-task-icon-tag" style="background:#eff6ff; color:#2563eb">🏖️</div>
                <div class="db-task-texts">
                  <div class="db-task-title">
                    <span>${escapeHTML(dn.ho_ten)}</span>
                    <span style="font-weight:normal; color:var(--n-500)">· ${escapeHTML(dn.ten_phong_ban || 'Phòng ban')}</span>
                    <span class="tag" style="background:#fef3c7; color:#d97706; margin-left:6px; font-size:10.5px">Đơn nghỉ #${dn.ma_don || dn.id}</span>
                  </div>
                  <div class="db-task-desc">
                    Nghỉ từ <strong>${dinhDangNgay(dn.ngay_bat_dau || dn.tu_ngay)}</strong> đến <strong>${dinhDangNgay(dn.ngay_ket_thuc || dn.den_ngay)}</strong> (${dn.so_ngay_nghi || dn.so_ngay || 1} ngày) · 
                    <em>"${escapeHTML(dn.ly_do || 'Không có lý do')}"</em>
                  </div>
                </div>
              </div>
              <div class="db-task-actions">
                ${coQuyenDuyet ? `
                  <button class="db-btn-sm-action approve" onclick="duyetNhanhDonNghiTuDashboard(${dn.id}, event)">✓ Duyệt</button>
                  <button class="db-btn-sm-action reject" onclick="tuChoiNhanhDonNghiTuDashboard(${dn.id}, event)">✕ Từ chối</button>
                ` : ''}
                <button class="db-btn-sm-action view" onclick="xemChiTietDonNghi(${dn.id})">Chi tiết</button>
              </div>
            </div>
          `;
        }

        if (it.type === 'hopDong') {
          const hd = it.data;
          const conNgay = hd.so_ngay_con_lai;
          const badgeColor = conNgay <= 7 ? '#fee2e2; color:#dc2626' : '#fef3c7; color:#d97706';

          return `
            <div class="db-task-item">
              <div class="db-task-info">
                <div class="db-task-icon-tag" style="background:#fef3c7; color:#d97706">📑</div>
                <div class="db-task-texts">
                  <div class="db-task-title">
                    <span>${escapeHTML(hd.ho_ten)}</span>
                    <span class="tag" style="margin-left:6px; font-size:10.5px">${escapeHTML(hd.loai_hop_dong || 'HĐ Lao động')}</span>
                    <span class="tag" style="background:${badgeColor}; margin-left:4px; font-size:10.5px; font-weight:700">
                      ${conNgay > 0 ? `Còn ${conNgay} ngày` : 'Hết hạn hôm nay'}
                    </span>
                  </div>
                  <div class="db-task-desc">
                    Hợp đồng: <strong>${escapeHTML(hd.ma_hop_dong)}</strong> · Hết hiệu lực ngày: <strong>${dinhDangNgay(hd.ngay_het_han)}</strong>
                  </div>
                </div>
              </div>
              <div class="db-task-actions">
                ${coQuyenDuyet ? `
                  <button class="db-btn-sm-action approve" onclick="if(typeof hienModalGiaHanHopDong==='function') hienModalGiaHanHopDong(${hd.id}); else chuyenTrang('hop-dong');">Gia hạn</button>
                ` : ''}
                <button class="db-btn-sm-action view" onclick="if(typeof xemChiTietHopDong==='function') xemChiTietHopDong(${hd.id}); else chuyenTrang('hop-dong');">Xem HĐ</button>
              </div>
            </div>
          `;
        }

        if (it.type === 'chamCong') {
          const cc = it.data;
          return `
            <div class="db-task-item">
              <div class="db-task-info">
                <div class="db-task-icon-tag" style="background:#fee2e2; color:#dc2626">⏰</div>
                <div class="db-task-texts">
                  <div class="db-task-title">
                    <span>${escapeHTML(cc.ho_ten)}</span>
                    <span style="font-weight:normal; color:var(--n-500)">· ${escapeHTML(cc.ten_phong_ban || '')}</span>
                    <span class="tag" style="background:#fee2e2; color:#dc2626; margin-left:6px; font-size:10.5px">${escapeHTML(cc.van_de)}</span>
                  </div>
                  <div class="db-task-desc">
                    Giờ vào: <strong>${cc.thoi_gian_vao ? cc.thoi_gian_vao.slice(0,5) : '--:--'}</strong> · 
                    Giờ ra: <strong>${cc.thoi_gian_ra ? cc.thoi_gian_ra.slice(0,5) : '--:--'}</strong>
                  </div>
                </div>
              </div>
              <div class="db-task-actions">
                <button class="db-btn-sm-action view" onclick="chuyenTrang('cham-cong')">Kiểm tra công</button>
              </div>
            </div>
          `;
        }

        return '';
      }).join('')}
    </div>
  `;
}

// ----------------------------------------------------
// KHU VUC 6: TỔNG QUAN TÀI CHÍNH LƯƠNG HOẶC QUYỀN LỢI NV
// ----------------------------------------------------
function renderTongQuanLuong(tongQuan, user) {
  const quyen = user?.quyen || 'nhanvien';
  const isAdminOrManager = ['admin', 'giamdoc', 'truongphong'].includes(quyen);

  if (isAdminOrManager && tongQuan.coQuyen) {
    const tongTien = Number(tongQuan.tongThucLinh || 0);
    const tongPhuCap = Number(tongQuan.tongPhuCap || 0);
    const soNhanVien = Number(tongQuan.tongNhanVienCoLuong || 0);
    const chuaChot = Number(tongQuan.chuaChot || 0);

    return `
      <div class="db-card db-salary-card">
        <div class="db-card-header">
          <div>
            <div class="db-card-title" style="color:var(--p-800)">
              <span>💰</span>
              <span>Tổng quan tài chính & Bảng lương tháng ${tongQuan.thang}/${tongQuan.nam}</span>
            </div>
            <div style="font-size:12px; color:var(--n-600); margin-top:2px">
              Số liệu tổng hợp thực lĩnh và chi phí lương nhân sự toàn đơn vị
            </div>
          </div>
          <button class="btn btn-sm btn-primary" onclick="chuyenTrang('bang-luong')">Xem bảng lương chi tiết →</button>
        </div>

        <div class="db-salary-grid">
          <div class="db-salary-box">
            <div class="db-salary-box-lbl">Tổng chi lương (Thực lĩnh)</div>
            <div class="db-salary-box-val" style="color:#0369a1">${dinhDangTien(tongTien)}</div>
          </div>
          <div class="db-salary-box">
            <div class="db-salary-box-lbl">Tổng phụ cấp / hỗ trợ</div>
            <div class="db-salary-box-val" style="color:#16a34a">${dinhDangTien(tongPhuCap)}</div>
          </div>
          <div class="db-salary-box">
            <div class="db-salary-box-lbl">Nhân sự có bản ghi lương</div>
            <div class="db-salary-box-val" style="color:#7c3aed">${soNhanVien} người</div>
          </div>
          <div class="db-salary-box">
            <div class="db-salary-box-lbl">Trạng thái chốt lương</div>
            <div class="db-salary-box-val" style="font-size:15px; color:${chuaChot > 0 ? '#d97706' : '#16a34a'}">
              ${chuaChot > 0 ? `⚠️ ${chuaChot} bản ghi chưa chốt` : '✅ Đã hoàn tất chốt lương'}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Đối với Nhân viên thông thường: Không hiển thị số liệu quỹ lương toàn cty
  return `
    <div class="db-card" style="background:#f8fafc">
      <div class="db-card-header">
        <div class="db-card-title">
          <span>💼</span>
          <span>Hồ sơ công việc & Tiện ích cá nhân</span>
        </div>
        <span class="badge badge-accent no-dot">Nhân viên</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px">
        <div style="font-size:13px; color:var(--n-600)">
          Bạn có thể theo dõi trực tiếp kết quả chấm công, phiếu lương định kỳ và gửi đơn xin nghỉ phép tại đây.
        </div>
        <div style="display:flex; gap:10px">
          <button class="btn btn-secondary btn-sm" onclick="chuyenTrang('cham-cong')">📅 Bảng công cá nhân</button>
          <button class="btn btn-secondary btn-sm" onclick="chuyenTrang('bang-luong')">💰 Phiếu lương của tôi</button>
          <button class="btn btn-primary btn-sm" onclick="if(typeof hienModalTaoDonNghi==='function') hienModalTaoDonNghi(); else chuyenTrang('nghi-phep');">🏖️ Tạo đơn nghỉ</button>
        </div>
      </div>
    </div>
  `;
}

// ----------------------------------------------------
// CÁC HÀM TƯƠNG TÁC TẠI TRANG CHỦ DASHBOARD
// ----------------------------------------------------
function doiTabCongViecDashboard(tab) {
  dashboardState.tabCanXuLy = tab;
  document.querySelectorAll('.db-task-tab').forEach(b => b.classList.remove('active'));
  const btn = event?.currentTarget;
  if (btn) btn.classList.add('active');

  const wrap = document.getElementById('db-task-list-wrap');
  if (wrap && dashboardState.data) {
    wrap.innerHTML = renderCongViecCanXuLy(dashboardState.data.canXuLy, tab, window.trangThai?.nguoiDung);
  }
}

async function doiKyThongKeDashboard() {
  const selThang = document.getElementById('db-sel-thang');
  const selNam = document.getElementById('db-sel-nam');
  if (!selThang || !selNam) return;

  dashboardState.thang = parseInt(selThang.value, 10);
  dashboardState.nam = parseInt(selNam.value, 10);
  await taiTrangChu();
}

async function duyetNhanhDonNghiTuDashboard(id, e) {
  if (e) e.stopPropagation();

  hienXacNhan(
    'Xác nhận phê duyệt đơn nghỉ phép?',
    'Đơn nghỉ phép này sẽ được chuyển sang trạng thái Đã duyệt và cập nhật vào bảng chấm công.',
    async () => {
      const res = await window.api.nghiPhep.duyetDon(id);
      if (res && res.ok) {
        hienToast('Đã duyệt đơn nghỉ phép thành công', 'success');
        await taiTrangChu();
      } else {
        hienToast(res?.loi || 'Duyệt đơn thất bại', 'error');
      }
    }
  );
}

function tuChoiNhanhDonNghiTuDashboard(id, e) {
  if (e) e.stopPropagation();
  if (typeof window.hienModalTuChoiDon === 'function') {
    window.hienModalTuChoiDon(id);
  } else {
    chuyenTrang('nghi-phep', { trangThai: 'choDuyet' });
  }
}

window.taiTrangChu = taiTrangChu;
window.doiTabCongViecDashboard = doiTabCongViecDashboard;
window.doiKyThongKeDashboard = doiKyThongKeDashboard;
window.duyetNhanhDonNghiTuDashboard = duyetNhanhDonNghiTuDashboard;
window.tuChoiNhanhDonNghiTuDashboard = tuChoiNhanhDonNghiTuDashboard;

// ======================================
// KHOI DONG — Nhan info nguoi dung tu Main
// ======================================
let daKhoiTaoTrangBanDau = false;

window.ipc.on('nhan-thong-tin-nguoi-dung', (_, thongTin) => {
  trangThai.nguoiDung = thongTin;
  try { sessionStorage.setItem('hrm_user', JSON.stringify(thongTin)); } catch (e) {}
  capNhatUITheoQuyen();
  if (!daKhoiTaoTrangBanDau) {
    daKhoiTaoTrangBanDau = true;
    chuyenTrang(layTrangMacDinh(thongTin?.quyen));
  }
});

// Khoi phuc session neu nguoi dung reload F5 / Ctrl+R
try {
  const luuNguoiDung = sessionStorage.getItem('hrm_user');
  if (luuNguoiDung && !trangThai.nguoiDung) {
    trangThai.nguoiDung = JSON.parse(luuNguoiDung);
    capNhatUITheoQuyen();
    if (!daKhoiTaoTrangBanDau) {
      daKhoiTaoTrangBanDau = true;
      chuyenTrang(layTrangMacDinh(trangThai.nguoiDung?.quyen));
    }
  }
} catch (e) {}

// Ho tro phim tat Reload F5 / Ctrl+R
document.addEventListener('keydown', (e) => {
  if (e.key === 'F5' || (e.ctrlKey && (e.key === 'r' || e.key === 'R'))) {
    e.preventDefault();
    location.reload();
  }
});

function capNhatUITheoQuyen() {
  const nd = trangThai.nguoiDung;
  if (!nd) return;
  const tenHT = nd.ho_ten || nd.ten_dang_nhap;
  const avatarEl = document.getElementById('user-avatar');
  avatarEl.textContent = layInitial(tenHT);
  avatarEl.style.background = layMauAvatar(tenHT);
  
  const vaiTroMap = {
    admin: '🛡️ Quản trị viên',
    giamdoc: '👔 Giám đốc',
    truongphong: '👥 Trưởng phòng',
    nhanvien: '👤 Nhân viên',
    thucTap: '🎓 Thực tập'
  };

  document.getElementById('user-name').textContent = tenHT;
  document.getElementById('user-role').textContent = vaiTroMap[nd.quyen] || '👤 Nhân viên';

  // Reset: ẩn tất cả các mục cần phân quyền trước (bao gồm cả nav-trang-chu mang class .director-only)
  document.querySelectorAll('.admin-only, .director-only, .manager-only').forEach(el => el.classList.add('hidden'));

  // Phân quyền hiển thị các mục menu theo vai trò
  if (nd.quyen === 'admin') {
    // Admin: thấy tất cả (admin-only + director-only + manager-only)
    document.querySelectorAll('.admin-only, .director-only, .manager-only').forEach(el => el.classList.remove('hidden'));
  } else if (nd.quyen === 'giamdoc') {
    // Giám đốc: thấy director-only (báo cáo) KHÔNG thấy admin-only (phòng ban, chức vụ, tài khoản, nhật ký, sao lưu)
    document.querySelectorAll('.director-only').forEach(el => el.classList.remove('hidden'));
  } else if (nd.quyen === 'truongphong') {
    // Trưởng phòng: thấy manager-only, KHÔNG thấy admin-only và director-only
    document.querySelectorAll('.manager-only').forEach(el => el.classList.remove('hidden'));
  }
  // nhanvien / thucTap: chỉ thấy các mục không có class phân quyền (nghiệp vụ cơ bản)
}

// Dang xuat
document.getElementById('btn-dang-xuat').addEventListener('click', () => {
  xacNhan('Xác nhận kết thúc phiên', 'Hệ thống sẽ kết thúc phiên làm việc hiện tại của bạn. Bạn có muốn tiếp tục?', () => {
    trangThai.nguoiDung = null;
    window.ipc.send('dang-xuat');
  });
});

// ======================================
// UTILITIES (dung chung)
// ======================================
window.initKyDuLieuSelects = function(data, selectNamId, selectThangId) {
  const elNam = document.getElementById(selectNamId);
  const elThang = document.getElementById(selectThangId);
  if (!elNam || !elThang) return;

  const d = new Date();
  const thangHT = d.getMonth() + 1;
  const namHT = d.getFullYear();

  let dataFull = Array.isArray(data) ? [...data] : [];
  if (!dataFull.some(k => k.nam === namHT && k.thang === thangHT)) {
    dataFull.unshift({ nam: namHT, thang: thangHT });
  }

  const nams = [...new Set(dataFull.map(k => k.nam))].sort((a,b) => b - a);
  elNam.innerHTML = nams.map(y => `<option value="${y}">Năm ${y}</option>`).join('');
  
  if (nams.includes(namHT)) elNam.value = namHT;
  else elNam.value = nams[0];

  function capNhatThang() {
    const selectedNam = parseInt(elNam.value);
    let thangs = dataFull.filter(k => k.nam === selectedNam).map(k => k.thang);
    if (selectedNam === namHT && !thangs.includes(thangHT)) {
      thangs.push(thangHT);
    }
    thangs = [...new Set(thangs)].sort((a,b) => b - a);

    const prevThang = parseInt(elThang.value);
    elThang.innerHTML = thangs.map(t => `<option value="${t}">Tháng ${t}</option>`).join('');
    
    // Ưu tiên chọn tháng hiện tại nếu đang ở năm hiện tại và chưa chọn tháng khác
    if (selectedNam === namHT && (!prevThang || prevThang === thangHT || !thangs.includes(prevThang))) {
      elThang.value = thangHT;
    } else if (prevThang && thangs.includes(prevThang)) {
      elThang.value = prevThang;
    } else if (thangs.length > 0) {
      elThang.value = thangs[0];
    }
  }
  
  // Xóa event cũ nếu có (bằng cách cloneNode, tuy nhiên ta chỉ cần ghi đè onchange)
  elNam.onchange = (e) => {
    capNhatThang();
    // Dispatch event change sang elThang de trigger load data
    elThang.dispatchEvent(new Event('change')); 
  };
  
  capNhatThang();
};

function debounce(fn, ms) {
  let timer;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

// ======================================
// EXPOSE GLOBAL
// ======================================
window.debounce      = debounce;
window.hienToast     = hienToast;
window.moModal       = moModal;
window.hienModal     = moModal;   // Alias de phong cach goi thong nhat
window.dongModal     = dongModal;
window.xacNhan       = xacNhan;
window.hienXacNhan   = xacNhan;   // Alias de phong cach goi thong nhat
window.dinhDangTien     = dinhDangTien;
window.dinhDangNgay     = dinhDangNgay;
window.dinhDangNgayGio  = dinhDangNgayGio;
window.toInputDate      = toInputDate;
window.layInitial       = layInitial;
window.layMauAvatar     = layMauAvatar;
window.taoAvatarHTML    = taoAvatarHTML;
window.chuyenTrang      = chuyenTrang;
window.escapeHTML       = escapeHTML;
window.trangThai        = trangThai;
