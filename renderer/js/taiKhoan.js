/**
 * taiKhoan.js - Trang Quản trị Tài khoản & Phân quyền hệ thống
 * - 4 Thẻ KPI: Tổng tài khoản, Đang hoạt động, Đã khóa, Vai trò Quản trị
 * - Bộ lọc & tìm kiếm thông minh
 * - Nút thao tác dạng pill compact, phân quyền và bảo vệ an toàn kép
 */

let dsTaiKhoanGoc = [];
let boLocTK = {
  tuKhoa: '',
  quyen: '',
  trangThai: ''
};

async function taiTrangTaiKhoan() {
  const container = document.getElementById('tai-khoan-page');
  const user = window.trangThai?.nguoiDung;
  const canCreate = user?.quyen === 'admin';

  container.innerHTML = `
    <!-- Top KPI Cards -->
    <div class="kpi-stats-grid" id="tk-kpi-cards">
      <div class="kpi-stat-card blue" onclick="locTheoCardTaiKhoan('')" title="Tất cả tài khoản hệ thống">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng tài khoản</div>
          <div class="kpi-stat-num" id="tk-kpi-tong" style="color:#0284c7">0</div>
          <div class="kpi-stat-sub">Đã được cấp quyền truy cập</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">🔐</div>
      </div>

      <div class="kpi-stat-card green" onclick="locTheoCardTaiKhoan('active')" title="Lọc các tài khoản đang hoạt động bình thường">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đang hoạt động</div>
          <div class="kpi-stat-num" id="tk-kpi-active" style="color:#16a34a">0</div>
          <div class="kpi-stat-sub">Trạng thái sẵn sàng đăng nhập</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">🟢</div>
      </div>

      <div class="kpi-stat-card red" onclick="locTheoCardTaiKhoan('locked')" title="Lọc các tài khoản đang bị tạm khóa">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đã khóa / Tạm dừng</div>
          <div class="kpi-stat-num" id="tk-kpi-locked" style="color:#dc2626">0</div>
          <div class="kpi-stat-sub">Bị tạm ngừng đăng nhập</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fee2e2; color:#dc2626">🔒</div>
      </div>

      <div class="kpi-stat-card purple" onclick="locTheoCardTaiKhoan('manager')" title="Lọc các tài khoản cấp Quản trị viên & Trưởng phòng">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Quản trị & Lãnh đạo</div>
          <div class="kpi-stat-num" id="tk-kpi-admin" style="color:#7c3aed">0</div>
          <div class="kpi-stat-sub">Admin / Giám đốc / Trưởng phòng</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#f5f3ff; color:#7c3aed">🛡️</div>
      </div>
    </div>

    <!-- Main Card -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">🔐</div>
            Quản trị Tài khoản & Phân quyền truy cập
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px">
            Cấp quyền, liên kết hồ sơ nhân sự, kiểm soát phiên đăng nhập và bảo mật thông tin
          </div>
        </div>
        ${canCreate ? `
          <button class="btn btn-primary" id="btn-them-tk" style="border-radius:10px; font-weight:700; height:38px">
            <span>➕</span> Cấp tài khoản mới
          </button>
        ` : ''}
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid">
        <div class="toolbar-search-wrap">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="tk-search" placeholder="Tìm theo tên tài khoản, họ tên nhân viên, mã nhân viên...">
        </div>
        <select class="toolbar-select" id="tk-filter-quyen" style="min-width:180px">
          <option value="">🛡️ Tất cả quyền hạn</option>
          <option value="admin">🛡️ Quản trị viên (Admin)</option>
          <option value="giamdoc">👔 Giám đốc</option>
          <option value="truongphong">👥 Trưởng phòng</option>
          <option value="nhanvien">👤 Nhân viên</option>
          <option value="thucTap">🎓 Thực tập</option>
        </select>
        <select class="toolbar-select" id="tk-filter-tt" style="min-width:160px">
          <option value="">⚡ Tất cả trạng thái</option>
          <option value="1">🟢 Đang hoạt động</option>
          <option value="0">🔴 Đã khóa</option>
        </select>
        <button class="toolbar-btn-refresh" id="btn-tk-lam-moi" title="Làm mới danh sách">
          <span>🔄</span> Làm mới
        </button>
      </div>

      <!-- Table Wrap -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:hidden">
        <table class="data-table" style="width:100%; table-layout:fixed">
          <thead>
            <tr>
              <th style="width:44px; text-align:center">#</th>
              <th style="width:15%; text-align:left">Tên đăng nhập</th>
              <th style="width:13%; text-align:center">Quyền hạn</th>
              <th style="width:20%; text-align:left">Nhân viên liên kết</th>
              <th style="width:11%; text-align:center">Trạng thái</th>
              <th style="width:14%; text-align:left">Đăng nhập gần nhất</th>
              <th style="width:235px; text-align:center">Thao tác</th>
            </tr>
          </thead>
          <tbody id="tk-table-body">
            <tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16">
        <div class="text-muted" id="tk-summary" style="font-size:12.5px; font-weight:500">Đang tải...</div>
      </div>
    </div>
  `;

  // Sự kiện
  document.getElementById('btn-them-tk')?.addEventListener('click', hienFormThemTK);
  document.getElementById('btn-tk-lam-moi')?.addEventListener('click', () => {
    document.getElementById('tk-search').value = '';
    document.getElementById('tk-filter-quyen').value = '';
    document.getElementById('tk-filter-tt').value = '';
    boLocTK = { tuKhoa: '', quyen: '', trangThai: '' };
    taiDanhSachTK();
  });

  document.getElementById('tk-search')?.addEventListener('input', window.debounce((e) => {
    boLocTK.tuKhoa = (e.target.value || '').trim().toLowerCase();
    renderDanhSachTK();
  }, 300));

  document.getElementById('tk-filter-quyen')?.addEventListener('change', (e) => {
    boLocTK.quyen = e.target.value;
    renderDanhSachTK();
  });

  document.getElementById('tk-filter-tt')?.addEventListener('change', (e) => {
    boLocTK.trangThai = e.target.value;
    renderDanhSachTK();
  });

  await taiDanhSachTK();
}

function locTheoCardTaiKhoan(kieu) {
  const selTT = document.getElementById('tk-filter-tt');
  const selQuyen = document.getElementById('tk-filter-quyen');
  if (kieu === '') {
    if (selTT) selTT.value = '';
    if (selQuyen) selQuyen.value = '';
    boLocTK.trangThai = '';
    boLocTK.quyen = '';
  } else if (kieu === 'active') {
    if (selTT) selTT.value = '1';
    if (selQuyen) selQuyen.value = '';
    boLocTK.trangThai = '1';
    boLocTK.quyen = '';
  } else if (kieu === 'locked') {
    if (selTT) selTT.value = '0';
    if (selQuyen) selQuyen.value = '';
    boLocTK.trangThai = '0';
    boLocTK.quyen = '';
  } else if (kieu === 'manager') {
    if (selTT) selTT.value = '';
    if (selQuyen) selQuyen.value = 'admin';
    boLocTK.trangThai = '';
    boLocTK.quyen = 'admin';
  }
  renderDanhSachTK();
}

async function taiDanhSachTK() {
  const body = document.getElementById('tk-table-body');
  if (!body) return;
  body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const ds = await window.api.taiKhoan.layDanhSach();
    dsTaiKhoanGoc = Array.isArray(ds) ? ds : [];

    // Tính toán KPI
    const tong = dsTaiKhoanGoc.length;
    const active = dsTaiKhoanGoc.filter(x => x.trang_thai === 1).length;
    const locked = dsTaiKhoanGoc.filter(x => x.trang_thai === 0).length;
    const adminCount = dsTaiKhoanGoc.filter(x => ['admin', 'giamdoc', 'truongphong'].includes(x.quyen)).length;

    const elTong = document.getElementById('tk-kpi-tong');
    const elActive = document.getElementById('tk-kpi-active');
    const elLocked = document.getElementById('tk-kpi-locked');
    const elAdmin = document.getElementById('tk-kpi-admin');

    if (elTong) elTong.textContent = tong;
    if (elActive) elActive.textContent = active;
    if (elLocked) elLocked.textContent = locked;
    if (elAdmin) elAdmin.textContent = adminCount;

    renderDanhSachTK();
  } catch (err) {
    body.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

function renderDanhSachTK() {
  const body = document.getElementById('tk-table-body');
  const summary = document.getElementById('tk-summary');
  if (!body) return;

  const currentUserId = window.trangThai?.nguoiDung?.id;
  const quyen = window.trangThai?.nguoiDung?.quyen;
  const canDelete = quyen === 'admin';
  const canLock   = ['admin', 'giamdoc'].includes(quyen);
  const canEdit   = quyen === 'admin';
  const canReset  = quyen === 'admin';

  let filtered = dsTaiKhoanGoc.filter(tk => {
    if (boLocTK.tuKhoa) {
      const matchTen = (tk.ten_dang_nhap || '').toLowerCase().includes(boLocTK.tuKhoa);
      const matchHoTen = (tk.ho_ten || '').toLowerCase().includes(boLocTK.tuKhoa);
      const matchMaNV = (tk.ma_nhan_vien || '').toLowerCase().includes(boLocTK.tuKhoa);
      if (!matchTen && !matchHoTen && !matchMaNV) return false;
    }
    if (boLocTK.quyen && tk.quyen !== boLocTK.quyen) {
      return false;
    }
    if (boLocTK.trangThai !== '' && String(tk.trang_thai) !== String(boLocTK.trangThai)) {
      return false;
    }
    return true;
  });

  if (summary) {
    summary.textContent = `Hiển thị ${filtered.length} trên tổng số ${dsTaiKhoanGoc.length} tài khoản`;
  }

  if (filtered.length === 0) {
    body.innerHTML = `
      <tr><td colspan="7">
        <div class="empty-state" style="padding:40px 16px">
          <div class="empty-icon">🔐</div>
          <h3>Không tìm thấy tài khoản nào</h3>
          <p>Không có kết quả phù hợp với các tiêu chí tìm kiếm hiện tại.</p>
        </div>
      </td></tr>
    `;
    return;
  }

  const vaiTroBadgeMap = {
    admin:       { text: '🛡️ Quản trị viên', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    giamdoc:     { text: '👔 Giám đốc',       bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe' },
    truongphong: { text: '👥 Trưởng phòng',   bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
    nhanvien:    { text: '👤 Nhân viên',      bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
    thucTap:     { text: '🎓 Thực tập',       bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' }
  };

  body.innerHTML = filtered.map((tk, idx) => {
    const badge = vaiTroBadgeMap[tk.quyen] || { text: tk.quyen, bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
    const isMe = currentUserId === tk.id;
    const isLocked = tk.trang_thai === 0;

    return `
      <tr>
        <td style="text-align:center; color:var(--n-400); font-weight:600">${idx + 1}</td>
        <td>
          <div style="font-weight:700; color:var(--n-900); font-size:13.5px; font-family:monospace; display:flex; align-items:center; gap:6px">
            <span>👤</span> ${window.escapeHTML(tk.ten_dang_nhap)}
            ${isMe ? '<span style="font-size:10px; background:#eff6ff; color:#0284c7; padding:1px 6px; border-radius:10px; font-family:sans-serif; font-weight:700">(Bạn)</span>' : ''}
          </div>
        </td>
        <td style="text-align:center">
          <span style="display:inline-block; padding:3px 10px; border-radius:20px; font-size:11.5px; font-weight:700; background:${badge.bg}; color:${badge.color}; border:1px solid ${badge.border}; white-space:nowrap">
            ${badge.text}
          </span>
        </td>
        <td>
          ${tk.ho_ten ? `
            <div style="display:flex; align-items:center; gap:8px; min-width:0; overflow:hidden">
              ${taoAvatarHTML(tk.ho_ten, 'xs')}
              <div style="min-width:0; flex:1">
                <div style="font-weight:700; color:var(--n-800); white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${window.escapeHTML(tk.ho_ten)}">${window.escapeHTML(tk.ho_ten)}</div>
                <div style="font-size:11px; color:var(--n-400); font-family:monospace">${window.escapeHTML(tk.ma_nhan_vien || '')}</div>
              </div>
            </div>
          ` : `
            <span style="color:var(--n-400); font-size:12.5px; font-style:italic">Chưa liên kết</span>
          `}
        </td>
        <td style="text-align:center">
          ${isLocked ? `
            <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:20px; font-size:11px; font-weight:700; background:#fee2e2; color:#dc2626; white-space:nowrap">
              <span style="width:5px; height:5px; border-radius:50%; background:#dc2626"></span>
              Đã khóa
            </span>
          ` : `
            <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:20px; font-size:11px; font-weight:700; background:#dcfce7; color:#15803d; white-space:nowrap">
              <span style="width:5px; height:5px; border-radius:50%; background:#16a34a"></span>
              Hoạt động
            </span>
          `}
        </td>
        <td style="color:var(--n-500); font-size:12px; white-space:nowrap">
          ${tk.lan_dang_nhap_cuoi ? window.dinhDangNgayGio(tk.lan_dang_nhap_cuoi) : '<span style="color:var(--n-400); font-style:italic">Chưa đăng nhập</span>'}
        </td>
        <td style="text-align:center; padding:6px 4px">
          <div class="table-actions">
            ${canEdit ? `
              <button class="btn-action-table edit" onclick="hienFormSuaTK(${tk.id}, '${window.escapeHTML(tk.ten_dang_nhap)}', '${tk.quyen}', ${tk.trang_thai}, ${tk.nhan_vien_id || 'null'})" title="Sửa quyền hạn & Liên kết">
                ✏️ Sửa
              </button>
            ` : ''}
            ${canReset ? `
              <button class="btn-action-table key" onclick="resetMatKhau(${tk.id}, '${window.escapeHTML(tk.ten_dang_nhap)}')" title="Đặt lại mật khẩu mặc định (123456)">
                🔑 Reset
              </button>
            ` : ''}
            ${canLock ? `
              ${isLocked ? `
                <button class="btn-action-table unlock" onclick="moKhoaTaiKhoan(${tk.id}, '${window.escapeHTML(tk.ten_dang_nhap)}')" title="Mở khóa tài khoản">
                  🔓 Mở
                </button>
              ` : `
                <button class="btn-action-table lock" ${isMe ? 'disabled style="opacity:0.4; cursor:not-allowed"' : `onclick="khoaTaiKhoan(${tk.id}, '${window.escapeHTML(tk.ten_dang_nhap)}')"`} title="${isMe ? 'Không thể tự khóa tài khoản của bạn' : 'Khóa tài khoản'}">
                  🔒 Khóa
                </button>
              `}
            ` : ''}
            ${canDelete ? `
              <button class="btn-action-table delete" ${isMe || tk.ten_dang_nhap === 'admin' || !isLocked ? 'disabled style="opacity:0.4; cursor:not-allowed"' : `onclick="xoaVinhVien(${tk.id}, '${window.escapeHTML(tk.ten_dang_nhap)}')"`} title="${isMe ? 'Không thể tự xóa tài khoản của bạn' : (tk.ten_dang_nhap === 'admin' ? 'Không thể xóa tài khoản Admin gốc' : (!isLocked ? 'Tài khoản đang hoạt động. Vui lòng khóa tài khoản trước khi xóa.' : 'Xóa vĩnh viễn tài khoản đã khóa'))}">
                🗑️ Xóa
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

async function hienFormThemTK() {
  const res = await window.api.nhanVien.layDanhSach({ trangThai: 'dangLam' });
  const dsNhanVien = res || [];

  window.moModal('➕ Cấp tài khoản hệ thống mới', `
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Tên đăng nhập <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="tk-ten" placeholder="Nhập tên đăng nhập (VD: nv005, nguyenvana)">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mật khẩu ban đầu <span style="color:var(--danger)">*</span></label>
      <input type="password" class="form-control" id="tk-mk" placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Quyền hạn truy cập <span style="color:var(--danger)">*</span></label>
      <select class="form-control" id="tk-quyen">
        ${window.trangThai.nguoiDung?.quyen === 'admin' ? `<option value="admin">🛡️ Quản trị viên (Toàn quyền hệ thống)</option>` : ''}
        ${window.trangThai.nguoiDung?.quyen !== 'truongphong' ? `
          <option value="giamdoc">👔 Giám đốc</option>
          <option value="truongphong">👥 Trưởng phòng</option>
        ` : ''}
        <option value="nhanvien" selected>👤 Nhân viên (Tự quản lý cá nhân)</option>
        <option value="thucTap">🎓 Thực tập sinh</option>
      </select>
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Liên kết Hồ sơ nhân sự</label>
      <select class="form-control" id="tk-nv-id">
        <option value="">-- Không liên kết --</option>
        ${dsNhanVien.map(nv => `<option value="${nv.id}">[${nv.ma_nhan_vien}] ${window.escapeHTML(nv.ho_ten)} - ${window.escapeHTML(nv.ten_phong_ban || 'Chưa rõ PB')}</option>`).join('')}
      </select>
      <div style="font-size:11.5px; color:var(--n-400); margin-top:3px">Liên kết giúp nhân viên tự chấm công, xem bảng lương và nộp đơn xin nghỉ phép</div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Hủy</button>
    <button class="btn btn-primary" id="btn-luu-tk">💾 Xác nhận tạo</button>
  `);

  document.getElementById('btn-luu-tk').addEventListener('click', async () => {
    const td = document.getElementById('tk-ten').value.trim();
    const mk = document.getElementById('tk-mk').value.trim();
    const q  = document.getElementById('tk-quyen').value;
    const nvId = document.getElementById('tk-nv-id').value || null;

    if (!td || !mk) {
      window.hienToast('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu', 'error');
      return;
    }
    if (mk.length < 6) {
      window.hienToast('Mật khẩu phải có tối thiểu 6 ký tự', 'error');
      return;
    }

    const btnLuu = document.getElementById('btn-luu-tk');
    btnLuu.disabled = true;
    btnLuu.textContent = '⏳ Đang tạo...';

    const kq = await window.api.taiKhoan.tao(td, mk, q, nvId);
    if (kq.ok) {
      window.hienToast('Cấp tài khoản mới thành công!', 'success');
      window.dongModal();
      taiDanhSachTK();
    } else {
      btnLuu.disabled = false;
      btnLuu.textContent = '💾 Xác nhận tạo';
      window.hienToast(kq.loi || 'Có lỗi xảy ra', 'error');
    }
  });
}

async function hienFormSuaTK(id, ten, quyenHT, trangThaiHT, nvIdHT) {
  const res = await window.api.nhanVien.layDanhSach({ trangThai: 'dangLam' });
  const dsNhanVien = res || [];

  window.moModal(`✏️ Chỉnh sửa tài khoản: ${ten}`, `
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Tên đăng nhập</label>
      <input type="text" class="form-control" value="${ten}" readonly style="background:var(--n-100); color:var(--n-600)">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mật khẩu mới (Tùy chọn)</label>
      <div style="position:relative">
        <input type="password" class="form-control" id="tk-sua-mat-khau" placeholder="Để trống nếu giữ nguyên mật khẩu cũ" autocomplete="new-password">
        <button type="button" id="btn-toggle-mat-khau-sua" style="position:absolute; right:10px; top:50%; transform:translateY(-50%); background:transparent; border:none; cursor:pointer; font-size:14px" title="Ẩn / Hiện mật khẩu">👁️</button>
      </div>
      <small style="color:var(--text-muted); font-size:11.5px; display:block; margin-top:3px">
        💡 Chỉ nhập vào đây nếu bạn muốn đặt lại mật khẩu mới cho tài khoản này (tối thiểu 6 ký tự).
      </small>
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Quyền hạn truy cập <span style="color:var(--danger)">*</span></label>
      <select class="form-control" id="tk-sua-quyen">
        ${window.trangThai.nguoiDung?.quyen === 'admin' ? `<option value="admin" ${quyenHT==='admin'?'selected':''}>🛡️ Quản trị viên (Admin)</option>` : ''}
        ${window.trangThai.nguoiDung?.quyen !== 'truongphong' ? `
          <option value="giamdoc" ${quyenHT==='giamdoc'?'selected':''}>👔 Giám đốc</option>
          <option value="truongphong" ${quyenHT==='truongphong'?'selected':''}>👥 Trưởng phòng</option>
        ` : ''}
        <option value="nhanvien" ${quyenHT==='nhanvien'?'selected':''}>👤 Nhân viên</option>
        <option value="thucTap" ${quyenHT==='thucTap'?'selected':''}>🎓 Thực tập</option>
      </select>
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Liên kết Hồ sơ nhân sự</label>
      <select class="form-control" id="tk-sua-nv-id">
        <option value="">-- Không liên kết --</option>
        ${dsNhanVien.map(nv => `
          <option value="${nv.id}" ${nvIdHT === nv.id ? 'selected' : ''}>
            [${nv.ma_nhan_vien}] ${window.escapeHTML(nv.ho_ten)} - ${window.escapeHTML(nv.ten_phong_ban || 'Chưa rõ PB')}
          </option>
        `).join('')}
      </select>
    </div>
    ${window.trangThai.nguoiDung?.quyen !== 'truongphong' ? `
      <div class="form-group mb-12">
        <label class="form-label" style="font-weight:700">Trạng thái tài khoản</label>
        <select class="form-control" id="tk-sua-trang-thai">
          <option value="1" ${trangThaiHT === 1 ? 'selected' : ''}>🟢 Đang hoạt động</option>
          <option value="0" ${trangThaiHT === 0 ? 'selected' : ''}>🔴 Đã khóa (Tạm ngừng)</option>
        </select>
      </div>
    ` : `<input type="hidden" id="tk-sua-trang-thai" value="${trangThaiHT}">`}
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Hủy</button>
    <button class="btn btn-primary" id="btn-cap-nhat-tk">💾 Lưu thay đổi</button>
  `);

  const btnToggle = document.getElementById('btn-toggle-mat-khau-sua');
  const inpMk = document.getElementById('tk-sua-mat-khau');
  if (btnToggle && inpMk) {
    btnToggle.addEventListener('click', () => {
      if (inpMk.type === 'password') {
        inpMk.type = 'text';
        btnToggle.textContent = '🙈';
      } else {
        inpMk.type = 'password';
        btnToggle.textContent = '👁️';
      }
    });
  }

  document.getElementById('btn-cap-nhat-tk').addEventListener('click', async () => {
    const q = document.getElementById('tk-sua-quyen').value;
    const tt = parseInt(document.getElementById('tk-sua-trang-thai').value);
    const nvId = document.getElementById('tk-sua-nv-id').value || null;
    const matKhauMoi = document.getElementById('tk-sua-mat-khau')?.value?.trim();

    if (matKhauMoi && matKhauMoi.length < 6) {
      return window.hienToast('Mật khẩu mới phải có tối thiểu 6 ký tự!', 'warning');
    }

    const payload = {
      quyen: q,
      trangThai: tt,
      nhanVienId: nvId
    };
    if (matKhauMoi) {
      payload.matKhau = matKhauMoi;
    }

    const btnLuu = document.getElementById('btn-cap-nhat-tk');
    btnLuu.disabled = true;
    btnLuu.textContent = 'Đang lưu...';

    const kq = await window.api.taiKhoan.capNhat(id, payload);

    if (kq.ok) {
      window.hienToast(matKhauMoi ? 'Cập nhật tài khoản & đổi mật khẩu thành công!' : 'Cập nhật tài khoản thành công!', 'success');
      window.dongModal();
      taiDanhSachTK();
    } else {
      btnLuu.disabled = false;
      btnLuu.textContent = '💾 Lưu thay đổi';
      window.hienToast(kq.loi || 'Có lỗi xảy ra', 'error');
    }
  });
}

function khoaTaiKhoan(id, ten) {
  if (window.trangThai.nguoiDung?.id === id) {
    window.hienToast('Bạn không thể tự khóa tài khoản của chính mình!', 'warning');
    return;
  }
  window.xacNhan('Khóa tài khoản?', `Bạn có chắc muốn KHÓA tài khoản "${ten}"? Người dùng này sẽ không thể đăng nhập vào hệ thống.`, async () => {
    const kq = await window.api.taiKhoan.capNhatTrangThai(id, 0);
    if (kq.ok) {
      window.hienToast(`Đã khóa tài khoản ${ten}`, 'success');
      taiDanhSachTK();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

function moKhoaTaiKhoan(id, ten) {
  window.xacNhan('Mở khóa tài khoản?', `Bạn có chắc muốn MỞ KHÓA cho tài khoản "${ten}"?`, async () => {
    const kq = await window.api.taiKhoan.capNhatTrangThai(id, 1);
    if (kq.ok) {
      window.hienToast(`Đã mở khóa tài khoản ${ten}`, 'success');
      taiDanhSachTK();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

function resetMatKhau(id, ten) {
  window.xacNhan('Reset Mật Khẩu?', `Mật khẩu của tài khoản "${ten}" sẽ được khôi phục về mặc định ("123456"). Bạn có chắc muốn tiếp tục?`, async () => {
    const kq = await window.api.taiKhoan.datLai(id, '123456');
    if (kq.ok) {
      window.hienToast('Đã khôi phục mật khẩu mặc định (123456)', 'success');
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

function xoaVinhVien(id, ten) {
  if (window.trangThai.nguoiDung?.id === id) {
    window.hienToast('Bạn không thể tự xóa tài khoản của chính mình!', 'warning');
    return;
  }
  if (ten === 'admin') {
    window.hienToast('Không thể xóa tài khoản Quản trị viên hệ thống gốc!', 'error');
    return;
  }

  // Guard: Kiểm tra nếu tài khoản đang hoạt động thì chặn xóa ngay
  const targetTk = dsTaiKhoanGoc.find(t => t.id === id);
  if (targetTk && targetTk.trang_thai === 1) {
    window.hienToast(`Tài khoản "${ten}" đang hoạt động. Vui lòng khóa tài khoản trước khi thực hiện xóa!`, 'warning');
    return;
  }

  window.xacNhan(
    'Xóa vĩnh viễn tài khoản?',
    `Bạn có chắc muốn XÓA vĩnh viễn tài khoản "${ten}"? Tài khoản này hiện đã bị khóa. Hành động này không thể hoàn tác, nhưng hồ sơ nhân viên liên kết vẫn sẽ được bảo lưu.`,
    async () => {
      const kq = await window.api.taiKhoan.xoa(id);
      if (kq.ok) {
        window.hienToast(`Đã xóa tài khoản ${ten} thành công`, 'success');
        taiDanhSachTK();
      } else {
        window.hienToast(kq.loi || 'Có lỗi xảy ra', 'error');
      }
    }
  );
}

// Expose global
window.taiTrangTaiKhoan       = taiTrangTaiKhoan;
window.khoaTaiKhoan           = khoaTaiKhoan;
window.moKhoaTaiKhoan         = moKhoaTaiKhoan;
window.resetMatKhau           = resetMatKhau;
window.xoaVinhVien            = xoaVinhVien;
window.hienFormSuaTK          = hienFormSuaTK;
window.locTheoCardTaiKhoan    = locTheoCardTaiKhoan;
