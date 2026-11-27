/**
 * nhanVien.js - Trang quan ly nhan vien
 */

let danhSachNVHienTai = [];
let boLocNV = { tuKhoa: '', phongBanId: '', chucVuId: '', trangThai: '' };

async function taiHoSoCaNhan(user, container) {
  const nvId = user?.nhan_vien_id;
  if (!nvId) {
    container.innerHTML = `
      <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:50px 20px; text-align:center; background:#fff; max-width:650px; margin:40px auto">
        <div style="font-size:52px; margin-bottom:14px">👤</div>
        <h3 style="font-size:18px; font-weight:800; color:var(--n-800)">Tài khoản chưa liên kết hồ sơ</h3>
        <p style="color:var(--n-500); line-height:1.6; margin-top:8px">Tài khoản <strong>${window.escapeHTML(user?.ten_dang_nhap || '')}</strong> hiện chưa được liên kết với hồ sơ nhân viên trong hệ thống. Vui lòng liên hệ Quản trị viên để được gán mã nhân viên.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div style="text-align:center; padding:60px 20px">
      <div class="spinner"></div>
      <p style="margin-top:14px; color:var(--n-500); font-weight:500">Đang tải hồ sơ nhân viên...</p>
    </div>
  `;

  try {
    const nv = await window.api.nhanVien.layChiTiet(nvId);
    if (!nv) {
      container.innerHTML = `
        <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:50px 20px; text-align:center; background:#fff; max-width:650px; margin:40px auto">
          <div style="font-size:52px; margin-bottom:14px">⚠️</div>
          <h3 style="font-size:18px; font-weight:800; color:var(--danger)">Không tìm thấy hồ sơ</h3>
          <p style="color:var(--n-500); margin-top:8px">Không thể truy xuất thông tin nhân sự #${nvId}. Vui lòng thử lại sau.</p>
        </div>
      `;
      return;
    }

    if (document.getElementById('header-tieu-de')) document.getElementById('header-tieu-de').textContent = 'Hồ sơ nhân viên';
    if (document.getElementById('header-mo-ta')) document.getElementById('header-mo-ta').textContent = 'Thông tin chi tiết hồ sơ cá nhân và vị trí công tác của bạn';

    // Badge trạng thái
    let trangThaiBadge = '';
    if (nv.trang_thai === 'dangLam') {
      trangThaiBadge = '<span class="badge badge-success" style="font-size:12px; font-weight:700; padding:4px 10px">🟢 Đang làm việc</span>';
    } else if (nv.trang_thai === 'tamNghi') {
      trangThaiBadge = '<span class="badge badge-warning" style="font-size:12px; font-weight:700; padding:4px 10px">🟡 Tạm nghỉ</span>';
    } else {
      trangThaiBadge = '<span class="badge badge-danger" style="font-size:12px; font-weight:700; padding:4px 10px">🔴 Đã nghỉ việc</span>';
    }

    const luongCB = nv.luong_co_ban > 0 ? nv.luong_co_ban : (nv.luong_chuc_vu || 0);

    container.innerHTML = `
      <div style="max-width:1050px; margin:0 auto; padding-bottom:30px">
        <!-- Hero Header Profile Card -->
        <div class="card" style="border-radius:16px; border:1px solid var(--n-200); background:linear-gradient(135deg, #ffffff 0%, #f8fafc 100%); padding:28px; box-shadow:0 2px 10px rgba(0,0,0,0.03); margin-bottom:24px">
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:20px">
            <div style="display:flex; align-items:center; gap:22px">
              ${window.taoAvatarHTML(nv.ho_ten, 'xl')}
              <div>
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap">
                  <h2 style="font-size:24px; font-weight:800; color:var(--n-900); margin:0">${window.escapeHTML(nv.ho_ten)}</h2>
                  <span style="font-family:monospace; font-weight:700; background:#eff6ff; color:#2563eb; padding:3px 10px; border-radius:8px; font-size:13px; border:1px solid #bfdbfe">
                    ${window.escapeHTML(nv.ma_nhan_vien)}
                  </span>
                  ${trangThaiBadge}
                </div>
                <div style="display:flex; align-items:center; gap:10px; margin-top:8px; flex-wrap:wrap; font-size:13.5px; color:var(--n-600)">
                  <span style="display:inline-flex; align-items:center; gap:5px; font-weight:600; color:var(--n-800)">
                    🏢 ${window.escapeHTML(nv.ten_phong_ban || 'Chưa phân bổ')}
                  </span>
                  <span>•</span>
                  <span style="display:inline-flex; align-items:center; gap:5px; font-weight:600; color:var(--accent)">
                    🎯 ${window.escapeHTML(nv.ten_chuc_vu || 'Chưa xếp chức danh')}
                  </span>
                  <span>•</span>
                  <span style="color:var(--n-500)">
                    📅 Vào làm: <strong>${window.dinhDangNgay(nv.ngay_vao_lam)}</strong>
                  </span>
                </div>
              </div>
            </div>

            <!-- Quick Action Links -->
            <div style="display:flex; gap:10px; flex-wrap:wrap">
              <button class="btn btn-secondary" style="font-weight:600; border-radius:10px; display:inline-flex; align-items:center; gap:6px" onclick="window.chuyenTrang('cham-cong')">
                <span>📅</span> Bảng chấm công
              </button>
              <button class="btn btn-secondary" style="font-weight:600; border-radius:10px; display:inline-flex; align-items:center; gap:6px" onclick="window.chuyenTrang('bang-luong')">
                <span>💰</span> Phiếu lương
              </button>
              <button class="btn btn-secondary" style="font-weight:600; border-radius:10px; display:inline-flex; align-items:center; gap:6px" onclick="window.chuyenTrang('nghi-phep')">
                <span>🏖️</span> Đơn nghỉ phép
              </button>
              <button class="btn btn-secondary" style="font-weight:600; border-radius:10px; display:inline-flex; align-items:center; gap:6px" onclick="window.chuyenTrang('hop-dong')">
                <span>📑</span> Hợp đồng LĐ
              </button>
            </div>
          </div>
        </div>

        <!-- 4 Grid Cards -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(460px, 1fr)); gap:20px">
          <!-- Khối 1: Thông tin công tác -->
          <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:22px; background:#fff">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:18px; border-bottom:1px solid var(--n-100); padding-bottom:12px">
              <span style="font-size:18px">💼</span>
              <h3 style="font-size:15px; font-weight:700; color:var(--n-800); margin:0">Thông tin công tác & chức vụ</h3>
            </div>
            <div class="info-grid">
              <div class="info-item">
                <label>Phòng ban / Bộ phận</label>
                <span>${window.escapeHTML(nv.ten_phong_ban || '—')}</span>
              </div>
              <div class="info-item">
                <label>Chức danh / Vị trí</label>
                <span style="color:var(--accent)">${window.escapeHTML(nv.ten_chuc_vu || '—')}</span>
              </div>
              <div class="info-item">
                <label>Loại hợp đồng</label>
                <span>${window.escapeHTML(nv.loai_hop_dong || 'Chính thức')}</span>
              </div>
              <div class="info-item">
                <label>Ngày bắt đầu làm việc</label>
                <span>${window.dinhDangNgay(nv.ngay_vao_lam)}</span>
              </div>
              <div class="info-item" style="grid-column: span 2">
                <label>Mức lương cơ sở</label>
                <span style="font-size:15px; font-weight:800; color:#0f766e">
                  ${window.dinhDangTien(luongCB)}
                </span>
              </div>
            </div>
          </div>

          <!-- Khối 2: Thông tin nhân thân -->
          <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:22px; background:#fff">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:18px; border-bottom:1px solid var(--n-100); padding-bottom:12px">
              <span style="font-size:18px">👤</span>
              <h3 style="font-size:15px; font-weight:700; color:var(--n-800); margin:0">Thông tin nhân thân & lý lịch</h3>
            </div>
            <div class="info-grid">
              <div class="info-item">
                <label>Ngày sinh</label>
                <span>${window.dinhDangNgay(nv.ngay_sinh)}</span>
              </div>
              <div class="info-item">
                <label>Giới tính</label>
                <span>${window.escapeHTML(nv.gioi_tinh || '—')}</span>
              </div>
              <div class="info-item">
                <label>Số CCCD / Hộ chiếu</label>
                <span style="font-family:monospace">${window.escapeHTML(nv.so_cccd || '—')}</span>
              </div>
              <div class="info-item">
                <label>Trạng thái công tác</label>
                <span>${nv.trang_thai === 'dangLam' ? 'Đang công tác' : (nv.trang_thai === 'tamNghi' ? 'Tạm hoãn' : 'Đã thôi việc')}</span>
              </div>
              <div class="info-item" style="grid-column: span 2">
                <label>Địa chỉ thường trú / Nơi ở hiện tại</label>
                <span>${window.escapeHTML(nv.dia_chi || 'Chưa cập nhật')}</span>
              </div>
            </div>
          </div>

          <!-- Khối 3: Liên hệ & Tài khoản -->
          <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:22px; background:#fff">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:18px; border-bottom:1px solid var(--n-100); padding-bottom:12px">
              <span style="font-size:18px">📞</span>
              <h3 style="font-size:15px; font-weight:700; color:var(--n-800); margin:0">Thông tin liên hệ & Tài khoản lương</h3>
            </div>
            <div class="info-grid">
              <div class="info-item">
                <label>Số điện thoại</label>
                <span style="font-family:monospace; font-weight:700">${window.escapeHTML(nv.so_dien_thoai || '—')}</span>
              </div>
              <div class="info-item">
                <label>Hộp thư Email</label>
                <span style="color:#0284c7; word-break:break-all">${window.escapeHTML(nv.email || '—')}</span>
              </div>
              <div class="info-item">
                <label>Số tài khoản ngân hàng</label>
                <span style="font-family:monospace; font-weight:700">${window.escapeHTML(nv.so_tai_khoan || '—')}</span>
              </div>
              <div class="info-item">
                <label>Ngân hàng thụ hưởng</label>
                <span>${window.escapeHTML(nv.ngan_hang || '—')}</span>
              </div>
            </div>
          </div>

          <!-- Khối 4: Khẩn cấp & Ghi chú -->
          <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:22px; background:#fff">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:18px; border-bottom:1px solid var(--n-100); padding-bottom:12px">
              <span style="font-size:18px">🛡️</span>
              <h3 style="font-size:15px; font-weight:700; color:var(--n-800); margin:0">Liên hệ khẩn cấp & Hỗ trợ thông tin</h3>
            </div>
            <div class="info-grid" style="margin-bottom:16px">
              <div class="info-item" style="grid-column: span 2">
                <label>Thông tin liên hệ khẩn cấp</label>
                <span>${window.escapeHTML(nv.nguoi_lien_he_khan_cap || '—')}</span>
              </div>
            </div>
            <div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; padding:12px; font-size:12.5px; color:#64748b; line-height:1.6">
              💡 <em>Để đảm bảo tính chính xác và an toàn dữ liệu, nếu thông tin cá nhân của bạn có thay đổi (SĐT, số tài khoản nhận lương, địa chỉ), vui lòng liên hệ <strong>Phòng Nhân sự</strong> hoặc <strong>Quản trị viên</strong> để được hỗ trợ cập nhật.</em>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `
      <div class="card" style="border-radius:14px; border:1px solid var(--n-200); padding:40px; text-align:center; background:#fff; max-width:650px; margin:40px auto">
        <div style="font-size:48px; margin-bottom:12px">❌</div>
        <h3 style="font-size:18px; font-weight:700; color:var(--danger)">Lỗi tải dữ liệu</h3>
        <p style="color:var(--n-500)">${err.message || 'Không thể kết nối đến máy chủ.'}</p>
      </div>
    `;
  }
}

async function taiTrangNhanVien(params = {}) {
  const container = document.getElementById('nhan-vien-page');
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const isManager = ['admin', 'giamdoc', 'truongphong'].includes(quyen);

  // Nếu là vai trò Nhân viên thường / Thực tập: Hiển thị trực tiếp hồ sơ cá nhân, không có bộ lọc
  if (!isManager) {
    await taiHoSoCaNhan(user, container);
    return;
  }

  // Đối với cấp Quản lý (Admin, Giám đốc, Trưởng phòng): Hiển thị giao diện danh sách có KPI và bộ lọc
  const [dsPhongBan, dsChucVu] = await Promise.all([
    window.api.phongBan.layDanhSach(),
    window.api.chucVu.layDanhSach()
  ]);

  container.innerHTML = `
    <!-- Top KPI Cards -->
    <div class="kpi-stats-grid" id="nv-kpi-cards">
      <div class="kpi-stat-card blue" onclick="locTheoCardNhanVien('')" title="Tất cả hồ sơ nhân sự trong hệ thống">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng nhân sự</div>
          <div class="kpi-stat-num" id="nv-kpi-tong" style="color:#0284c7">0</div>
          <div class="kpi-stat-sub">Toàn bộ hồ sơ trong cơ sở dữ liệu</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">👥</div>
      </div>

      <div class="kpi-stat-card green" onclick="locTheoCardNhanVien('dangLam')" title="Lọc nhân sự đang công tác tích cực">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đang làm việc</div>
          <div class="kpi-stat-num" id="nv-kpi-danglam" style="color:#16a34a">0</div>
          <div class="kpi-stat-sub">Nhân sự đang hoạt động</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">🟢</div>
      </div>

      <div class="kpi-stat-card amber" onclick="locTheoCardNhanVien('tamNghi')" title="Lọc nhân sự đang tạm hoãn/tạm nghỉ công tác">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tạm nghỉ</div>
          <div class="kpi-stat-num" id="nv-kpi-tamnghi" style="color:#d97706">0</div>
          <div class="kpi-stat-sub">Tạm hoãn / Nghỉ dài hạn</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">🟡</div>
      </div>

      <div class="kpi-stat-card red" onclick="locTheoCardNhanVien('nghiViec')" title="Lọc nhân sự đã ngưng công tác">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đã nghỉ việc</div>
          <div class="kpi-stat-num" id="nv-kpi-nghiviec" style="color:#dc2626">0</div>
          <div class="kpi-stat-sub">Hồ sơ đã thôi việc / thanh lý</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fee2e2; color:#dc2626">🛑</div>
      </div>

      <div class="kpi-stat-card amber" title="Số lượng phòng ban tiếp nhận nhân sự">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đơn vị tiếp nhận</div>
          <div class="kpi-stat-num" id="nv-kpi-phongban" style="color:#d97706">${dsPhongBan.length}</div>
          <div class="kpi-stat-sub">Phòng ban & bộ phận trực thuộc</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">🏢</div>
      </div>
    </div>

    <!-- Main Card -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <!-- Card Header -->
      <div class="nv-card-header">
        <div class="nv-header-info">
          <div class="nv-header-title">
            <span class="nv-title-icon">👥</span>
            <span>Danh mục Hồ sơ Nhân sự</span>
          </div>
          <p class="nv-header-subtitle">
            Quản trị dữ liệu lý lịch, quá trình công tác, chức danh và thông tin liên hệ của nhân viên
          </p>
        </div>
        <div class="nv-header-actions">
          ${window.trangThai?.nguoiDung?.quyen === 'admin' ? `
            <button class="btn btn-secondary nv-btn-head" id="btn-nhap-csv-nv">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              <span>Nhập từ CSV</span>
            </button>
          ` : ''}
          ${['admin', 'truongphong'].includes(window.trangThai?.nguoiDung?.quyen) ? `
            <button class="btn btn-primary nv-btn-head" id="btn-them-nv">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Tiếp nhận nhân sự mới</span>
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Toolbar Filter -->
      <div class="nv-toolbar-filter">
        <div class="nv-search-wrap">
          <svg class="nv-search-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" class="nv-search-input" id="nv-search" placeholder="Tìm theo Mã NV, Họ tên, Email hoặc Số điện thoại...">
        </div>
        <div class="nv-filters-row">
          <select class="nv-select" id="nv-filter-pb">
            <option value="">🏢 Tất cả phòng ban</option>
            ${dsPhongBan.map(pb => `<option value="${pb.id}">${window.escapeHTML(pb.ten_phong_ban)}</option>`).join('')}
          </select>
          <select class="nv-select" id="nv-filter-cv">
            <option value="">🎯 Tất cả chức vụ</option>
            ${dsChucVu.map(cv => `<option value="${cv.id}">${window.escapeHTML(cv.ten_chuc_vu)}</option>`).join('')}
          </select>
          <select class="nv-select" id="nv-filter-tt">
            <option value="">⚡ Tất cả trạng thái</option>
            <option value="dangLam">🟢 Đang làm việc</option>
            <option value="tamNghi">🟡 Tạm nghỉ</option>
            <option value="nghiViec">🔴 Đã nghỉ việc</option>
          </select>
          <button class="nv-btn-refresh" id="btn-lam-moi-nv" title="Đặt lại bộ lọc mặc định">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 4 23 10 17 10"></polyline>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      <!-- Table Wrap (Hoàn toàn không dùng thanh cuộn ngang) -->
      <div class="nv-table-wrap">
        <table class="nv-data-table">
          <thead>
            <tr>
              <th style="width:42px; text-align:center">STT</th>
              <th style="width:22%; text-align:left">Hồ sơ nhân sự</th>
              <th style="width:19%; text-align:left">Phòng ban & Chức danh</th>
              <th style="width:20%; text-align:left">Thông tin liên hệ</th>
              <th style="width:11%; text-align:center">Ngày tiếp nhận</th>
              <th style="width:11%; text-align:center">Trạng thái</th>
              <th class="nv-col-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody id="nv-table-body">
            <tr><td colspan="7" style="text-align:center;padding:30px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16" id="nv-pagination-wrap">
        <div class="text-muted" id="nv-summary" style="font-size:12.5px; font-weight:500">Đang tải...</div>
        <div id="nv-pagination" class="pagination"></div>
      </div>
    </div>
  `;

  // Dang ky su kien cho cấp Quản lý
  document.getElementById('btn-them-nv')?.addEventListener('click', hienFormThemNV);
  document.getElementById('btn-nhap-csv-nv')?.addEventListener('click', hienModalNhapCSV);
  document.getElementById('nv-search')?.addEventListener('input', debounce(locNhanVien, 300));
  document.getElementById('nv-filter-pb')?.addEventListener('change', locNhanVien);
  document.getElementById('nv-filter-cv')?.addEventListener('change', locNhanVien);
  document.getElementById('nv-filter-tt')?.addEventListener('change', locNhanVien);
  document.getElementById('btn-lam-moi-nv')?.addEventListener('click', () => {
    if (document.getElementById('nv-search')) document.getElementById('nv-search').value = '';
    if (document.getElementById('nv-filter-pb')) document.getElementById('nv-filter-pb').value = '';
    if (document.getElementById('nv-filter-cv')) document.getElementById('nv-filter-cv').value = '';
    if (document.getElementById('nv-filter-tt')) document.getElementById('nv-filter-tt').value = '';
    boLocNV = { tuKhoa: '', phongBanId: '', chucVuId: '', trangThai: '' };
    taiDanhSachNV();
  });

  await taiDanhSachNV();
}

function locTheoCardNhanVien(trangThai) {
  const sel = document.getElementById('nv-filter-tt');
  if (sel) sel.value = trangThai;
  boLocNV.trangThai = trangThai;
  trangHienTaiNV = 1;
  taiDanhSachNV();
}

// Phan trang
let trangHienTaiNV = 1;
const soHangMoiTrang = 10;

async function taiDanhSachNV() {
  const body = document.getElementById('nv-table-body');
  if (!body) return;
  body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const [allList, filteredList] = await Promise.all([
      window.api.nhanVien.layDanhSach({}),
      window.api.nhanVien.layDanhSach(boLocNV)
    ]);

    // Cap nhat KPI
    if (Array.isArray(allList)) {
      const tong = allList.length;
      const dangLam = allList.filter(x => x.trang_thai === 'dangLam').length;
      const tamNghi = allList.filter(x => x.trang_thai === 'tamNghi').length;
      const nghiViec = allList.filter(x => x.trang_thai === 'nghiViec').length;
      if (document.getElementById('nv-kpi-tong')) document.getElementById('nv-kpi-tong').textContent = tong;
      if (document.getElementById('nv-kpi-danglam')) document.getElementById('nv-kpi-danglam').textContent = dangLam;
      if (document.getElementById('nv-kpi-tamnghi')) document.getElementById('nv-kpi-tamnghi').textContent = tamNghi;
      if (document.getElementById('nv-kpi-nghiviec')) document.getElementById('nv-kpi-nghiviec').textContent = nghiViec;
    }

    danhSachNVHienTai = filteredList || [];
    hienBangNhanVien(danhSachNVHienTai);
  } catch (err) {
    body.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

function hienBangNhanVien(danhSach) {
  const body    = document.getElementById('nv-table-body');
  const pagi    = document.getElementById('nv-pagination');
  const summary = document.getElementById('nv-summary');
  if (!body) return;

  // Phan trang
  const tong    = danhSach.length;
  const tongTrang = Math.ceil(tong / soHangMoiTrang);
  trangHienTaiNV = Math.min(trangHienTaiNV, tongTrang || 1);
  const tu   = (trangHienTaiNV - 1) * soHangMoiTrang;
  const den  = Math.min(tu + soHangMoiTrang, tong);
  const trangDuLieu = danhSach.slice(tu, den);

  if (trangDuLieu.length === 0) {
    body.innerHTML = `
      <tr><td colspan="7">
        <div class="empty-state" style="padding:40px 16px">
          <div class="empty-icon">👥</div>
          <h3>Không tìm thấy nhân viên nào</h3>
          <p>Thử thay đổi từ khóa hoặc bộ lọc phòng ban, chức vụ, trạng thái.</p>
        </div>
      </td></tr>`;
    if (pagi) pagi.innerHTML = '';
    if (summary) summary.textContent = 'Hiển thị 0 nhân sự';
    return;
  }

  const quyen = window.trangThai?.nguoiDung?.quyen;
  const canEdit   = ['admin', 'truongphong'].includes(quyen); // Giám đốc chỉ xem
  const canDelete = quyen === 'admin';

  body.innerHTML = trangDuLieu.map((nv, idx) => {
    const isDangLam = nv.trang_thai === 'dangLam';
    return `
      <tr>
        <td style="text-align:center; color:var(--n-400); font-weight:600; font-size:12px">${tu + idx + 1}</td>
        <td>
          <div class="nv-profile-cell">
            ${window.taoAvatarHTML(nv.ho_ten, 'sm')}
            <div class="nv-profile-info">
              <div class="nv-name" title="${window.escapeHTML(nv.ho_ten)}">${window.escapeHTML(nv.ho_ten)}</div>
              <div class="nv-code">${window.escapeHTML(nv.ma_nhan_vien)}</div>
            </div>
          </div>
        </td>
        <td>
          <div class="nv-dept-role">
            <div class="nv-dept-name" title="${window.escapeHTML(nv.ten_phong_ban || '—')}">
              ${window.escapeHTML(nv.ten_phong_ban || '—')}
            </div>
            <div class="nv-role-tag">
              ${window.escapeHTML(nv.ten_chuc_vu || 'Nhân viên')}
            </div>
          </div>
        </td>
        <td>
          <div class="nv-contact">
            <div class="nv-email" title="${window.escapeHTML(nv.email || '—')}">
              ${window.escapeHTML(nv.email || '—')}
            </div>
            <div class="nv-phone">
              ${window.escapeHTML(nv.so_dien_thoai || '—')}
            </div>
          </div>
        </td>
        <td style="text-align:center; color:var(--n-600); font-size:12px; font-weight:500">
          ${nv.ngay_vao_lam ? window.dinhDangNgay(nv.ngay_vao_lam) : '—'}
        </td>
        <td style="text-align:center">
          ${nv.trang_thai === 'dangLam' ? `
            <span class="nv-status-pill status-active" title="Nhân sự đang công tác tích cực">
              <span class="nv-status-dot dot-active"></span>
              Đang làm việc
            </span>
          ` : (nv.trang_thai === 'tamNghi' ? `
            <span class="nv-status-pill" style="background:#fef3c7; color:#b45309; border:1px solid #fde68a" title="Nhân sự đang tạm hoãn/tạm nghỉ công tác">
              <span class="nv-status-dot" style="background:#d97706"></span>
              Tạm nghỉ
            </span>
          ` : `
            <span class="nv-status-pill status-inactive" title="Nhân sự đã ngưng công tác">
              <span class="nv-status-dot dot-inactive"></span>
              Đã nghỉ việc
            </span>
          `)}
        <td class="nv-col-actions">
          <div class="nv-actions-wrap">
            <button class="btn-nv-action btn-nv-view" onclick="hienChiTietNV(${nv.id})" title="Xem hồ sơ lý lịch chi tiết">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              <span>Hồ sơ</span>
            </button>
            ${canEdit ? `
              <button class="btn-nv-action btn-nv-edit" onclick="hienFormSuaNV(${nv.id})" title="Chỉnh sửa thông tin nhân viên">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                </svg>
                <span>Sửa</span>
              </button>
            ` : ''}
            ${canDelete ? `
              <button class="btn-nv-action btn-nv-delete" onclick="xoaYeuCauNV(${nv.id}, '${window.escapeHTML(nv.ho_ten)}')" title="Xóa nhân sự khỏi hệ thống">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                <span>Xóa</span>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Phan trang
  if (pagi) hienPhanTrang(pagi, trangHienTaiNV, tongTrang, (trang) => {
    trangHienTaiNV = trang;
    hienBangNhanVien(danhSachNVHienTai);
  });

  if (summary) summary.textContent = `Hiển thị ${tu + 1} - ${den} trên tổng số ${tong} nhân sự`;
}

function locNhanVien() {
  boLocNV.tuKhoa     = document.getElementById('nv-search')?.value?.trim() || '';
  boLocNV.phongBanId = document.getElementById('nv-filter-pb')?.value || '';
  boLocNV.chucVuId   = document.getElementById('nv-filter-cv')?.value || '';
  boLocNV.trangThai  = document.getElementById('nv-filter-tt')?.value || '';
  trangHienTaiNV = 1;
  taiDanhSachNV();
}

// === FORM THEM NV ===
async function hienFormThemNV() {
  const isTruongPhong = window.trangThai?.nguoiDung?.quyen === 'truongphong';
  const myNvId = window.trangThai?.nguoiDung?.nhan_vien_id;

  const [dsPhongBanAll, dsChucVu, maMoi, maHDMoi] = await Promise.all([
    window.api.phongBan.layDanhSach(),
    // Trưởng phòng chỉ thấy chức vụ Nhân viên và Thực tập
    window.api.chucVu.layDanhSach(isTruongPhong ? { chiBaoGomNhanVien: true } : {}),
    window.api.nhanVien.taoMa(),
    window.api.hopDong?.taoMa ? window.api.hopDong.taoMa() : Promise.resolve('HD0036'),
  ]);

  // Trưởng phòng chỉ được thêm vào phòng mình
  let dsPhongBan = dsPhongBanAll;
  let myPhongBanId = null;
  if (isTruongPhong && myNvId) {
    const myNv = await window.api.nhanVien.layChiTiet(myNvId);
    myPhongBanId = myNv?.phong_ban_id || null;
    dsPhongBan = dsPhongBanAll.filter(pb => pb.id === myPhongBanId);
  }

  window.moModal('➕ Tiếp nhận nhân sự mới', `
    <div class="form-grid">
      <div class="form-group">
        <label class="form-label">Mã nhân viên</label>
        <input type="text" class="form-control" id="nv-ma" value="${maMoi}" readonly>
      </div>
      <div class="form-group">
        <label class="form-label">Họ và tên <span style="color:var(--danger)">*</span></label>
        <input type="text" class="form-control" id="nv-hoten" placeholder="Nguyễn Văn A" required>
      </div>
      <div class="form-group">
        <label class="form-label">Ngày sinh</label>
        <input type="date" class="form-control" id="nv-ngaysinh">
      </div>
      <div class="form-group">
        <label class="form-label">Số CCCD</label>
        <input type="text" class="form-control" id="nv-cccd" placeholder="12 số căn cước">
      </div>
      <div class="form-group">
        <label class="form-label">Giới tính</label>
        <select class="form-control" id="nv-gioitinh">
          <option value="">-- Chọn --</option>
          <option value="Nam">Nam</option>
          <option value="Nu">Nữ</option>
          <option value="Khac">Khác</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Số điện thoại</label>
        <input type="tel" class="form-control" id="nv-sdt" placeholder="09xxxxxxxx">
      </div>
      <div class="form-group">
        <label class="form-label">Email</label>
        <input type="email" class="form-control" id="nv-email" placeholder="email@cty.com">
      </div>
      <div class="form-group">
        <label class="form-label">Phòng ban <span style="color:var(--danger)">*</span></label>
        <select class="form-control" id="nv-phongban" ${isTruongPhong ? 'disabled' : ''}>
          <option value="">-- Chọn phòng ban --</option>
          ${dsPhongBan.map(pb => `<option value="${pb.id}" ${myPhongBanId == pb.id ? 'selected' : ''}>${pb.ten_phong_ban}</option>`).join('')}
        </select>
        ${isTruongPhong ? `<input type="hidden" id="nv-phongban-hidden" value="${myPhongBanId || ''}">` : ''}
      </div>
      <div class="form-group">
        <label class="form-label">Chức vụ <span style="color:var(--danger)">*</span></label>
        <select class="form-control" id="nv-chucvu">
          <option value="">-- Chọn chức vụ --</option>
          ${dsChucVu.map(cv => `<option value="${cv.id}">${cv.ten_chuc_vu} (${window.dinhDangTien(cv.luong_co_ban)})</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Lương cơ bản (tùy chỉnh)</label>
        <input type="number" class="form-control" id="nv-luong-cb" min="0" placeholder="Để trống nếu dùng lương chức vụ">
      </div>
      <div class="form-group col-span-2">
        <label class="form-label">Địa chỉ</label>
        <input type="text" class="form-control" id="nv-diachi" placeholder="Số nhà, đường, quận, thành phố">
      </div>
      <div class="form-group">
        <label class="form-label">Số tài khoản</label>
        <input type="text" class="form-control" id="nv-stk" placeholder="Số tài khoản ngân hàng">
      </div>
      <div class="form-group">
        <label class="form-label">Ngân hàng thụ hưởng</label>
        <input type="text" list="ds-ngan-hang-list" class="form-control" id="nv-nganhang" placeholder="VD: Vietcombank, MBBank...">
        <datalist id="ds-ngan-hang-list">
          <option value="Vietcombank (VCB)">
          <option value="BIDV">
          <option value="VietinBank (CTG)">
          <option value="Agribank">
          <option value="MBBank (MB)">
          <option value="Techcombank (TCB)">
          <option value="ACB">
          <option value="VPBank (VPB)">
          <option value="TPBank (TPB)">
          <option value="Sacombank (STB)">
          <option value="HDBank (HDB)">
          <option value="VIB">
          <option value="SHB">
          <option value="OCB">
          <option value="MSB">
          <option value="SeABank">
        </datalist>
      </div>
      <div class="form-group">
        <label class="form-label">SĐT người thân (Khẩn cấp)</label>
        <input type="text" class="form-control" id="nv-khan-cap" placeholder="Ví dụ: 0912345678">
      </div>
      <div class="form-group">
        <label class="form-label">Ngày vào làm</label>
        <input type="date" class="form-control" id="nv-ngayvao" value="${new Date().toISOString().split('T')[0]}">
      </div>
      <div class="form-group">
        <label class="form-label">Trạng thái</label>
        <select class="form-control" id="nv-trangthai">
          <option value="dangLam" selected>Đang làm việc</option>
          <option value="tamNghi">Tạm nghỉ</option>
          <option value="nghiViec">Đã nghỉ việc</option>
        </select>
      </div>
    </div>

    <!-- SECTION HOP DONG LAO DONG KHOI TAO -->
    <div style="margin-top:20px;padding:16px;background:var(--bg-secondary,#f8fafc);border:1.5px dashed #0284c7;border-radius:10px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:8px">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:18px">📄</span>
          <strong style="color:var(--text-primary);font-size:14px">Hợp đồng lao động khởi tạo</strong>
          <span style="font-size:11px;background:#e0f2fe;color:#0284c7;padding:2px 8px;border-radius:12px;font-weight:700">⚡ Tự động sinh mã</span>
        </div>
        <small style="color:#0284c7;font-weight:600">Tự động liên kết khi lưu hồ sơ</small>
      </div>
        <div class="form-group col-span-2">
          <label class="form-label" style="font-weight:700">Số hợp đồng (Mã HĐ)</label>
          <input type="text" class="form-control" id="nv-so-hd" value="${maHDMoi}" readonly style="background:var(--n-100);font-family:monospace;font-weight:700;color:#0369a1;cursor:not-allowed">
          <input type="hidden" id="nv-ma-hd" value="${maHDMoi}">
          <small class="text-muted" style="font-size:11.5px">⚡ Hệ thống tự động sinh mã hợp đồng, không cho nhập</small>
        </div>
        <div class="form-group">
          <label class="form-label" style="font-weight:700">Loại hợp đồng <span style="color:var(--danger)">*</span></label>
          <select class="form-control" id="nv-hopdong">
            <option value="Chính thức" selected>Chính thức (Xác định thời hạn 1 năm)</option>
            <option value="Không thời hạn">Chính thức (Không xác định thời hạn)</option>
            <option value="Thử việc">Thử việc (Thời hạn 2 tháng)</option>
            <option value="Thực tập">Thực tập (Thời hạn 3 tháng)</option>
            <option value="Thời vụ">Thời vụ (Dưới 3 tháng)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Ngày bắt đầu hiệu lực</label>
          <input type="date" class="form-control" id="nv-hd-hieuluc" value="${new Date().toISOString().split('T')[0]}">
        </div>
        <div class="form-group">
          <label class="form-label">Ngày hết hạn hợp đồng</label>
          <input type="date" class="form-control" id="nv-hd-hethan">
        </div>
        <div class="form-group" style="display:flex;align-items:flex-end">
          <small style="color:var(--text-muted);font-size:11.5px;line-height:1.4">
            💡 Ngày hết hạn được tự động tính theo Loại hợp đồng và Ngày hiệu lực.
          </small>
        </div>
      </div>
    </div>

    <!-- SECTION TAI KHOAN DANG NHAP -->
    <div style="margin-top:20px;padding:16px;background:var(--bg-secondary,#f8fafc);border:1.5px dashed var(--border-color,#e2e8f0);border-radius:10px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">
        <span style="font-size:18px">🔐</span>
        <strong style="color:var(--text-primary);font-size:14px">Tài khoản đăng nhập hệ thống</strong>
        <span style="font-size:12px;color:var(--text-muted);margin-left:4px">(Tùy chọn - có thể tạo sau)</span>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">Tên đăng nhập</label>
          <input type="text" class="form-control" id="nv-tk-ten" placeholder="VD: ${maMoi.toLowerCase()}" autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label">Mật khẩu</label>
          <input type="password" class="form-control" id="nv-tk-mk" placeholder="Tối thiểu 6 ký tự" autocomplete="new-password">
        </div>
        <div class="form-group">
          <label class="form-label">Chức danh</label>
          <select class="form-control" id="nv-tk-quyen">
            ${window.trangThai.nguoiDung?.quyen === 'admin' ? `<option value="admin">🛡️ Quản trị viên (Toàn quyền)</option>` : ''}
            ${!isTruongPhong ? `<option value="giamdoc">Giám đốc</option>
            <option value="truongphong">Trưởng phòng</option>` : ''}
            <option value="nhanvien" selected>Nhân viên</option>
            <option value="thucTap">Thực tập</option>
          </select>
        </div>
        <div class="form-group" style="display:flex;align-items:flex-end">
          <small style="color:var(--text-muted);line-height:1.5">Nếu để trống Tên đăng nhập, tài khoản sẽ không được tạo.</small>
        </div>
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Bỏ qua</button>
    <button class="btn btn-primary" id="btn-luu-nv">💾 Xác nhận lưu hồ sơ</button>
  `);

  // Logic tự động tính ngày hết hạn hợp đồng
  const capNhatNgayHetHan = () => {
    const loai = document.getElementById('nv-hopdong')?.value;
    const hl = document.getElementById('nv-hd-hieuluc')?.value;
    const inpEnd = document.getElementById('nv-hd-hethan');
    if (!inpEnd || !hl) return;

    if (loai === 'Không thời hạn') {
      inpEnd.value = '';
      inpEnd.disabled = true;
      inpEnd.placeholder = 'Không thời hạn';
    } else {
      inpEnd.disabled = false;
      inpEnd.placeholder = '';
      const d = new Date(hl);
      if (loai === 'Thử việc') {
        d.setMonth(d.getMonth() + 2);
      } else if (loai === 'Thực tập') {
        d.setMonth(d.getMonth() + 3);
      } else if (loai === 'Thời vụ') {
        d.setMonth(d.getMonth() + 3);
      } else {
        d.setFullYear(d.getFullYear() + 1);
      }
      inpEnd.value = d.toISOString().split('T')[0];
    }
  };

  document.getElementById('nv-hopdong')?.addEventListener('change', capNhatNgayHetHan);
  document.getElementById('nv-hd-hieuluc')?.addEventListener('change', capNhatNgayHetHan);
  document.getElementById('nv-ngayvao')?.addEventListener('change', (e) => {
    const hlInp = document.getElementById('nv-hd-hieuluc');
    if (hlInp && e.target.value) {
      hlInp.value = e.target.value;
      capNhatNgayHetHan();
    }
  });
  capNhatNgayHetHan();

  document.getElementById('btn-luu-nv').addEventListener('click', async () => {
    // Phong ban: neu la truong phong, lay tu hidden field thay vi select disabled
    const isTruongPhong2 = window.trangThai?.nguoiDung?.quyen === 'truongphong';
    const pbVal = isTruongPhong2
      ? (document.getElementById('nv-phongban-hidden')?.value || document.getElementById('nv-phongban')?.value)
      : document.getElementById('nv-phongban').value;
    const data = {
      ma_nhan_vien:  document.getElementById('nv-ma').value,
      ho_ten:        document.getElementById('nv-hoten').value.trim(),
      ngay_sinh:     document.getElementById('nv-ngaysinh').value,
      so_cccd:       document.getElementById('nv-cccd').value.trim(),
      gioi_tinh:     document.getElementById('nv-gioitinh').value,
      so_dien_thoai: document.getElementById('nv-sdt').value.trim(),
      email:         document.getElementById('nv-email').value.trim(),
      phong_ban_id:  pbVal || null,
      chuc_vu_id:    document.getElementById('nv-chucvu').value || null,
      ngay_vao_lam:  document.getElementById('nv-ngayvao').value,
      trang_thai:    document.getElementById('nv-trangthai').value,
      dia_chi:       document.getElementById('nv-diachi').value,
      loai_hop_dong: document.getElementById('nv-hopdong')?.value || 'Chính thức',
      so_tai_khoan:  document.getElementById('nv-stk').value.trim(),
      ngan_hang:     document.getElementById('nv-nganhang').value.trim(),
      nguoi_lien_he_khan_cap: document.getElementById('nv-khan-cap').value.trim(),
      luong_co_ban:  document.getElementById('nv-luong-cb').value || 0,
      // Thong tin hop dong khoi tao tu dong
      ma_hop_dong:   document.getElementById('nv-ma-hd')?.value || maHDMoi,
      so_hop_dong:   document.getElementById('nv-so-hd')?.value || maHDMoi,
      ngay_hieu_luc: document.getElementById('nv-hd-hieuluc')?.value,
      ngay_het_han:  document.getElementById('nv-hd-hethan')?.value || null,
      tao_hop_dong:  true
    };

    const tkTen = document.getElementById('nv-tk-ten').value.trim();
    const tkMk  = document.getElementById('nv-tk-mk').value.trim();
    const tkQ   = document.getElementById('nv-tk-quyen').value;

    // Validate thong tin nhan vien
    const loi = kiemTraDuLieuNV(data);
    if (loi) { window.hienToast(loi, 'error'); return; }

    // Validate tai khoan neu co nhap
    if (tkTen && !tkMk) {
      window.hienToast('Vui lòng nhập Mật khẩu cho tài khoản', 'error'); return;
    }
    if (tkTen && tkMk.length < 6) {
      window.hienToast('Mật khẩu tài khoản phải có ít nhất 6 ký tự', 'error'); return;
    }

    const btn = document.getElementById('btn-luu-nv');
    btn.disabled = true;
    btn.textContent = '⏳ Đang lưu...';

    const kq = await window.api.nhanVien.them(data);
    if (!kq.ok) {
      btn.disabled = false;
      btn.innerHTML = '💾 Xác nhận lưu hồ sơ';
      window.hienToast(kq.loi, 'error');
      return;
    }

    const maHDDaTao = kq.maHD || data.ma_hop_dong;

    // Neu co thong tin tai khoan, tao luon
    if (tkTen && tkMk) {
      const kqTK = await window.api.taiKhoan.tao(tkTen, tkMk, tkQ, kq.id);
      if (kqTK.ok) {
        window.hienToast(`Đã thêm nhân viên, tạo HĐ [${maHDDaTao}] & tài khoản "${tkTen}" thành công!`, 'success');
      } else {
        window.hienToast(`Đã thêm nhân viên & HĐ [${maHDDaTao}], nhưng tài khoản: ${kqTK.loi}`, 'warning');
      }
    } else {
      window.hienToast(`Đã thêm nhân viên [${kq.maNV || data.ma_nhan_vien}] & tự động tạo HĐ [${maHDDaTao}] thành công!`, 'success');
    }

    window.dongModal();
    taiDanhSachNV();
  });
}

// === FORM SUA NV ===
async function hienFormSuaNV(id) {
  const isTruongPhong = window.trangThai?.nguoiDung?.quyen === 'truongphong';
  const [nv, dsPhongBan, dsChucVu, tkHienTai] = await Promise.all([
    window.api.nhanVien.layChiTiet(id),
    window.api.phongBan.layDanhSach(),
    // Trưởng phòng chỉ thấy chức vụ Nhân viên và Thực tập khi sửa
    window.api.chucVu.layDanhSach(isTruongPhong ? { chiBaoGomNhanVien: true } : {}),
    window.api.taiKhoan.layTheoNV(id),
  ]);
  if (!nv) { window.hienToast('Không tìm thấy nhân viên', 'error'); return; }

  // Render phan tai khoan tuy theo co tai khoan hay chua
  const renderTaiKhoan = () => {
    if (tkHienTai) {
      const quyenLabel = {
        giamdoc: '👔 Giám đốc',
        truongphong: '👥 Trưởng phòng',
        nhanvien: '👤 Nhân viên',
        thucTap: '🎓 Thực tập',
      };
      const trangThaiTK = tkHienTai.trang_thai === 1
        ? '<span class="badge badge-success" style="font-size:11px">Hoạt động</span>'
        : '<span class="badge badge-danger" style="font-size:11px">Đã khóa</span>';
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:20px">🔐</span>
            <div>
              <div style="font-weight:700;color:var(--text-primary);font-size:14px">${window.escapeHTML(tkHienTai.ten_dang_nhap)}</div>
              <div style="font-size:12px;color:var(--text-muted)">${quyenLabel[tkHienTai.quyen] || tkHienTai.quyen}</div>
            </div>
            ${trangThaiTK}
          </div>
          <button class="btn btn-secondary" style="font-size:12px;padding:4px 10px" id="btn-reset-mk-inline">🔑 Đặt lại mật khẩu</button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Tên đăng nhập</label>
            <input type="text" class="form-control" value="${window.escapeHTML(tkHienTai.ten_dang_nhap)}" readonly style="opacity:0.7">
          </div>
          <div class="form-group">
            <label class="form-label">Mật khẩu mới <span style="color:var(--text-muted);font-size:11px">(để trống = không đổi)</span></label>
            <input type="password" class="form-control" id="sua-tk-mk-moi" placeholder="Nhập để đặt mật khẩu mới..." autocomplete="new-password">
          </div>
          <div class="form-group col-span-2">
            <label class="form-label">Chức danh</label>
            <select class="form-control" id="sua-tk-quyen">
              ${window.trangThai.nguoiDung?.quyen === 'admin' ? `<option value="admin" ${tkHienTai.quyen==='admin'?'selected':''}>🛡️ Quản trị viên (Toàn quyền)</option>` : ''}
              <option value="giamdoc" ${tkHienTai.quyen==='giamdoc'?'selected':''}>Giám đốc</option>
              <option value="truongphong" ${tkHienTai.quyen==='truongphong'?'selected':''}>Trưởng phòng</option>
              <option value="nhanvien" ${tkHienTai.quyen==='nhanvien'?'selected':''}>Nhân viên</option>
              <option value="thucTap" ${tkHienTai.quyen==='thucTap'?'selected':''}>Thực tập</option>
            </select>
          </div>
        </div>`;
    } else {
      return `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
          <span style="font-size:20px">🔐</span>
          <span style="color:var(--text-muted);font-size:13px">Nhân viên này chưa có tài khoản đăng nhập.</span>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Tên đăng nhập mới</label>
            <input type="text" class="form-control" id="sua-tk-ten" placeholder="VD: ${nv.ma_nhan_vien.toLowerCase()}" autocomplete="off">
          </div>
          <div class="form-group">
            <label class="form-label">Mật khẩu <span style="color:var(--text-muted);font-size:11px">(≥ 6 ký tự)</span></label>
            <input type="password" class="form-control" id="sua-tk-mk" placeholder="Nhập mật khẩu..." autocomplete="new-password">
          </div>
          <div class="form-group col-span-2">
            <label class="form-label">Chức danh</label>
            <select class="form-control" id="sua-tk-quyen">
              ${window.trangThai.nguoiDung?.quyen === 'admin' ? `<option value="admin">🛡️ Quản trị viên (Toàn quyền)</option>` : ''}
              <option value="giamdoc">Giám đốc</option>
              <option value="truongphong">Trưởng phòng</option>
              <option value="nhanvien" selected>Nhân viên</option>
              <option value="thucTap">Thực tập</option>
            </select>
          </div>
        </div>`;
    }
  };

  window.moModal(`✏️ Điều chỉnh hồ sơ: ${nv.ho_ten}`, `
    <div class="form-grid">
      <div class="form-group">
        <label class="form-label">Mã nhân viên</label>
        <input type="text" class="form-control" value="${nv.ma_nhan_vien}" readonly>
      </div>
      <div class="form-group">
        <label class="form-label">Họ và tên <span style="color:var(--danger)">*</span></label>
        <input type="text" class="form-control" id="sua-nv-hoten" value="${nv.ho_ten}">
      </div>
      <div class="form-group">
        <label class="form-label">Ngày sinh</label>
        <input type="date" class="form-control" id="sua-nv-ngaysinh" value="${window.toInputDate(nv.ngay_sinh)}">
      </div>
      <div class="form-group">
        <label class="form-label">Số CCCD</label>
        <input type="text" class="form-control" id="sua-nv-cccd" value="${nv.so_cccd || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Giới tính</label>
        <select class="form-control" id="sua-nv-gioitinh">
          <option value="">-- Chọn --</option>
          <option value="Nam" ${nv.gioi_tinh==='Nam'?'selected':''}>Nam</option>
          <option value="Nu" ${nv.gioi_tinh==='Nu'?'selected':''}>Nữ</option>
          <option value="Khac" ${nv.gioi_tinh==='Khac'?'selected':''}>Khác</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Số điện thoại</label>
        <input type="tel" class="form-control" id="sua-nv-sdt" value="${nv.so_dien_thoai || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Email</label>
        <input type="email" class="form-control" id="sua-nv-email" value="${nv.email || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Phòng ban <span style="color:var(--danger)">*</span></label>
        <select class="form-control" id="sua-nv-phongban">
          <option value="">-- Chọn phòng ban --</option>
          ${dsPhongBan.map(pb => `<option value="${pb.id}" ${nv.phong_ban_id==pb.id?'selected':''}>${pb.ten_phong_ban}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Chức vụ <span style="color:var(--danger)">*</span></label>
        <select class="form-control" id="sua-nv-chucvu">
          <option value="">-- Chọn chức vụ --</option>
          ${dsChucVu.map(cv => `<option value="${cv.id}" ${nv.chuc_vu_id==cv.id?'selected':''}>${cv.ten_chuc_vu}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Loại hợp đồng</label>
        <select class="form-control" id="sua-nv-hopdong">
          <option value="Chính thức" ${nv.loai_hop_dong==='Chính thức'?'selected':''}>Chính thức</option>
          <option value="Thử việc" ${nv.loai_hop_dong==='Thử việc'?'selected':''}>Thử việc</option>
          <option value="Thực tập" ${nv.loai_hop_dong==='Thực tập'?'selected':''}>Thực tập</option>
          <option value="Thời vụ" ${nv.loai_hop_dong==='Thời vụ'?'selected':''}>Thời vụ</option>
        </select>
      </div>
      <div class="form-group col-span-2">
        <label class="form-label">Địa chỉ</label>
        <input type="text" class="form-control" id="sua-nv-diachi" value="${nv.dia_chi || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Số tài khoản</label>
        <input type="text" class="form-control" id="sua-nv-stk" value="${nv.so_tai_khoan || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Ngân hàng thụ hưởng</label>
        <input type="text" list="ds-ngan-hang-list" class="form-control" id="sua-nv-nganhang" value="${nv.ngan_hang || ''}" placeholder="VD: Vietcombank, MBBank...">
      </div>
      <div class="form-group">
        <label class="form-label">SĐT người thân (Khẩn cấp)</label>
        <input type="text" class="form-control" id="sua-nv-khan-cap" value="${nv.nguoi_lien_he_khan_cap || ''}" placeholder="Ví dụ: 0912345678">
      </div>
      <div class="form-group">
        <label class="form-label">Lương cơ bản (tùy chỉnh)</label>
        <input type="number" class="form-control" id="sua-nv-luong-cb" min="0" value="${nv.luong_co_ban || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Ngày vào làm</label>
        <input type="date" class="form-control" id="sua-nv-ngayvao" value="${window.toInputDate(nv.ngay_vao_lam)}">
      </div>
      <div class="form-group">
        <label class="form-label">Trạng thái</label>
        <select class="form-control" id="sua-nv-trangthai">
          <option value="dangLam" ${nv.trang_thai==='dangLam'?'selected':''}>Đang làm việc</option>
          <option value="tamNghi" ${nv.trang_thai==='tamNghi'?'selected':''}>Tạm nghỉ</option>
          <option value="nghiViec" ${nv.trang_thai==='nghiViec'?'selected':''}>Đã nghỉ việc</option>
        </select>
      </div>
    </div>

    <!-- SECTION TAI KHOAN DANG NHAP -->
    <div style="margin-top:20px;padding:16px;background:var(--bg-secondary,#f8fafc);border:1.5px dashed var(--border-color,#e2e8f0);border-radius:10px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">
        <span style="font-size:18px">${tkHienTai ? '🔐' : '➕'}</span>
        <strong style="color:var(--text-primary);font-size:14px">${tkHienTai ? 'Tài khoản đăng nhập' : 'Cấp tài khoản đăng nhập'}</strong>
      </div>
      ${renderTaiKhoan()}
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Quay lại</button>
    <button class="btn btn-primary" id="btn-cap-nhat-nv">💾 Cập nhật thay đổi</button>
  `);

  // Xu ly nut reset mat khau inline (neu co tai khoan)
  document.getElementById('btn-reset-mk-inline')?.addEventListener('click', () => {
    window.xacNhan(
      '🔑 Đặt lại mật khẩu?',
      `Mật khẩu của tài khoản "${tkHienTai.ten_dang_nhap}" sẽ được đặt về "123456".`,
      async () => {
        const kq = await window.api.taiKhoan.datLai(tkHienTai.id, '123456');
        window.hienToast(kq.ok ? 'Đã đặt lại mật khẩu về 123456' : kq.loi, kq.ok ? 'success' : 'error');
      }
    );
  });

  document.getElementById('btn-cap-nhat-nv').addEventListener('click', async () => {
    const data = {
      ho_ten:        document.getElementById('sua-nv-hoten').value.trim(),
      ngay_sinh:     document.getElementById('sua-nv-ngaysinh').value,
      so_cccd:       document.getElementById('sua-nv-cccd').value.trim(),
      gioi_tinh:     document.getElementById('sua-nv-gioitinh').value,
      so_dien_thoai: document.getElementById('sua-nv-sdt').value.trim(),
      email:         document.getElementById('sua-nv-email').value.trim(),
      phong_ban_id:  document.getElementById('sua-nv-phongban').value || null,
      chuc_vu_id:    document.getElementById('sua-nv-chucvu').value || null,
      ngay_vao_lam:  document.getElementById('sua-nv-ngayvao').value,
      trang_thai:    document.getElementById('sua-nv-trangthai').value,
      dia_chi:       document.getElementById('sua-nv-diachi').value,
      loai_hop_dong: document.getElementById('sua-nv-hopdong').value,
      so_tai_khoan:  document.getElementById('sua-nv-stk').value.trim(),
      ngan_hang:     document.getElementById('sua-nv-nganhang').value.trim(),
      nguoi_lien_he_khan_cap: document.getElementById('sua-nv-khan-cap').value.trim(),
      luong_co_ban:  document.getElementById('sua-nv-luong-cb').value || 0,
    };

    const loi = kiemTraDuLieuNV(data);
    if (loi) { window.hienToast(loi, 'error'); return; }

    const btn = document.getElementById('btn-cap-nhat-nv');
    btn.disabled = true;
    btn.textContent = '⏳ Đang lưu...';

    // Cap nhat ho so nhan vien
    const kq = await window.api.nhanVien.sua(id, data);
    if (!kq.ok) {
      btn.disabled = false;
      btn.innerHTML = '💾 Cập nhật thay đổi';
      window.hienToast(kq.loi, 'error');
      return;
    }

    // Xu ly tai khoan: neu da co tai khoan -> cap nhat quyen + doi mat khau neu co
    if (tkHienTai) {
      const quyenMoi  = document.getElementById('sua-tk-quyen')?.value;
      const mkMoi     = document.getElementById('sua-tk-mk-moi')?.value?.trim();

      if (quyenMoi && quyenMoi !== tkHienTai.quyen) {
        await window.api.taiKhoan.capNhat(tkHienTai.id, { quyen: quyenMoi });
      }
      if (mkMoi) {
        if (mkMoi.length < 6) {
          btn.disabled = false;
          btn.innerHTML = '💾 Cập nhật thay đổi';
          window.hienToast('Mật khẩu mới phải có ít nhất 6 ký tự', 'error');
          return;
        }
        await window.api.taiKhoan.datLai(tkHienTai.id, mkMoi);
      }
    } else {
      // Chua co tai khoan - tao moi neu user nhap
      const tkTen = document.getElementById('sua-tk-ten')?.value?.trim();
      const tkMk  = document.getElementById('sua-tk-mk')?.value?.trim();
      const tkQ   = document.getElementById('sua-tk-quyen')?.value;
      if (tkTen && tkMk) {
        if (tkMk.length < 6) {
          btn.disabled = false;
          btn.innerHTML = '💾 Cập nhật thay đổi';
          window.hienToast('Mật khẩu phải có ít nhất 6 ký tự', 'error');
          return;
        }
        const kqTK = await window.api.taiKhoan.tao(tkTen, tkMk, tkQ, id);
        if (!kqTK.ok) {
          window.hienToast(`Lưu hồ sơ thành công nhưng không tạo được tài khoản: ${kqTK.loi}`, 'warning');
          window.dongModal();
          taiDanhSachNV();
          return;
        }
      }
    }

    window.hienToast('Cập nhật nhân viên thành công!', 'success');
    window.dongModal();
    taiDanhSachNV();
  });
}

// === XEM CHI TIET ===
async function hienChiTietNV(id) {
  const nv = await window.api.nhanVien.layChiTiet(id);
  if (!nv) return;

  const isAdmin = ['admin', 'truongphong', 'giamdoc'].includes(window.trangThai.nguoiDung?.quyen);
  const hoTenEscape = (nv.ho_ten || '').replace(/'/g, "\\'");
  const maNVEscape = nv.ma_nhan_vien || '';

  window.moModal(`👤 Chi tiết: ${nv.ho_ten}`, `
    <div class="flex gap-16 mb-16" style="align-items:center">
      ${window.taoAvatarHTML(nv.ho_ten, 'xl')}
      <div>
        <h3 style="font-size:22px;font-weight:800;color:var(--text-primary);letter-spacing:-0.5px">${nv.ho_ten}</h3>
        <p class="text-muted mt-4">${nv.ma_nhan_vien} · <span class="badge badge-accent no-dot">${nv.ten_chuc_vu || 'Chưa có chức vụ'}</span></p>
        <div class="mt-8">
          ${nv.trang_thai === 'dangLam'
            ? '<span class="badge badge-success">Đang làm việc</span>'
            : (nv.trang_thai === 'tamNghi'
                ? '<span class="badge badge-warning">Tạm hoãn / Tạm nghỉ</span>'
                : '<span class="badge badge-danger">Đã nghỉ việc</span>')}
        </div>
      </div>
    </div>

    <div class="quick-actions mb-16" style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="quick-action-btn" onclick="window.dongModal(); window.chuyenTrang('cham-cong', {nhanVienId: ${nv.id}, hoTen: '${hoTenEscape}', maNV: '${maNVEscape}'})">📅 Xem chấm công</button>
      <button class="quick-action-btn" onclick="window.dongModal(); window.chuyenTrang('bang-luong', {nhanVienId: ${nv.id}, hoTen: '${hoTenEscape}', maNV: '${maNVEscape}'})">💰 Xem lương</button>
      <button class="quick-action-btn" onclick="window.dongModal(); window.chuyenTrang('nghi-phep', {nhanVienId: ${nv.id}, hoTen: '${hoTenEscape}', maNV: '${maNVEscape}'})">🏖️ Xem nghỉ phép</button>
      <button class="quick-action-btn" onclick="window.dongModal(); window.chuyenTrang('hop-dong', {nhanVienId: ${nv.id}, hoTen: '${hoTenEscape}', maNV: '${maNVEscape}'})">📑 Xem hợp đồng</button>
    </div>

    <hr class="divider">
    <div class="info-grid">
      <div class="info-item"><label>Phòng ban</label><span>${nv.ten_phong_ban || '-'}</span></div>
      <div class="info-item"><label>Chức vụ</label><span>${nv.ten_chuc_vu || '-'}</span></div>
      <div class="info-item"><label>Loại hợp đồng</label><span class="badge badge-gray no-dot">${nv.loai_hop_dong || '-'}</span></div>
      <div class="info-item"><label>Ngày vào làm</label><span>${window.dinhDangNgay(nv.ngay_vao_lam)}</span></div>
      <div class="info-item"><label>Ngày sinh</label><span>${window.dinhDangNgay(nv.ngay_sinh)}</span></div>
      <div class="info-item"><label>Số CCCD</label><span class="font-mono">${nv.so_cccd || '-'}</span></div>
      <div class="info-item"><label>Giới tính</label><span>${nv.gioi_tinh || '-'}</span></div>
      <div class="info-item"><label>Số điện thoại</label><span>${nv.so_dien_thoai || '-'}</span></div>
      <div class="info-item"><label>Email</label><span>${nv.email || '-'}</span></div>
      <div class="info-item"><label>Số tài khoản</label><span class="font-mono">${nv.so_tai_khoan || '-'}</span></div>
      <div class="info-item"><label>Ngân hàng</label><span>${nv.ngan_hang || '-'}</span></div>
      <div class="info-item"><label>Liên hệ khẩn cấp</label><span>${nv.nguoi_lien_he_khan_cap || '-'}</span></div>
      <div class="info-item"><label>Lương cơ bản</label>
        <span class="text-accent font-bold">${window.dinhDangTien(nv.luong_co_ban > 0 ? nv.luong_co_ban : nv.luong_chuc_vu)}</span>
      </div>
      <div class="info-item col-span-2"><label>Địa chỉ</label><span>${nv.dia_chi || '-'}</span></div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Đóng</button>
    ${isAdmin ? `<button class="btn btn-primary" onclick="window.dongModal();hienFormSuaNV(${nv.id})">✏️ Chỉnh sửa</button>` : ''}
  `);
}

// === XOA NV ===
function xoaYeuCauNV(id, tenNV) {
  window.xacNhan(
    'Gỡ bỏ hồ sơ nhân sự?',
    `Hồ sơ của "${tenNV}" sẽ được chuyển sang trạng thái "Ngưng công tác". Dữ liệu vẫn được lưu trữ trong hệ thống.`,
    async () => {
      const kq = await window.api.nhanVien.xoa(id);
      if (kq.ok) {
        window.hienToast('Đã xóa nhân viên thành công', 'success');
        taiDanhSachNV();
      } else {
        window.hienToast(kq.loi, 'error');
      }
    }
  );
}

// Helper kiem tra rang buoc du lieu NV
function kiemTraDuLieuNV(data) {
  if (!data.ho_ten) return 'Vui lòng nhập Họ và tên nhân viên';

  // Xác định chức vụ nếu là Giám đốc thì không bắt buộc chọn phòng ban
  const cvSel = document.getElementById('sua-nv-chucvu') || document.getElementById('nv-chucvu');
  const tenCV = cvSel?.options[cvSel.selectedIndex]?.text || '';
  const laGD = tenCV.includes('Giám đốc') || data.laGiamDoc;

  if (!data.phong_ban_id && !laGD) return 'Vui lòng chọn Phòng ban';
  if (!data.chuc_vu_id) return 'Vui lòng chọn Chức vụ';

  // SDT 10 so
  if (data.so_dien_thoai && !/^\d{10}$/.test(data.so_dien_thoai)) {
    return 'Số điện thoại phải gồm đúng 10 chữ số';
  }

  // Email @gmail.com
  if (data.email && !data.email.toLowerCase().endsWith('@gmail.com')) {
    return 'Email phải có định dạng @gmail.com';
  }

  // SĐT người thân nếu chỉ nhập số thì phải đúng 10 số
  if (data.nguoi_lien_he_khan_cap) {
    const rawThan = data.nguoi_lien_he_khan_cap.trim();
    if (/^\d+$/.test(rawThan) && !/^\d{10}$/.test(rawThan)) {
      return 'Số điện thoại người thân phải gồm đúng 10 chữ số';
    }
  }

  // Ràng buộc: SĐT người thân không được trùng với SĐT của chính nhân viên
  if (data.so_dien_thoai && data.nguoi_lien_he_khan_cap) {
    const sdtNV = data.so_dien_thoai.replace(/\D/g, '');
    const matchThan = data.nguoi_lien_he_khan_cap.match(/\d{9,11}/);
    const sdtThan = matchThan ? matchThan[0].replace(/\D/g, '') : data.nguoi_lien_he_khan_cap.replace(/\D/g, '');
    if (sdtNV && sdtThan && sdtNV === sdtThan) {
      return 'Số điện thoại người thân không được trùng với số điện thoại của nhân viên';
    }
  }

  // Ràng buộc: Lương cơ bản không được để giá trị âm
  if (data.luong_co_ban !== undefined && data.luong_co_ban !== null && data.luong_co_ban !== '') {
    const lcb = parseFloat(data.luong_co_ban);
    if (isNaN(lcb) || lcb < 0) {
      return 'Lương cơ bản không được để giá trị âm';
    }
  }

  return null;
}

// Helper phan trang chung
function hienPhanTrang(container, trangHT, tongTrang, callback) {
  if (tongTrang <= 1) { container.innerHTML = ''; return; }
  
  container.innerHTML = '';
  
  const createBtn = (text, targetTrang, active = false, disabled = false) => {
    const btn = document.createElement('button');
    btn.className = `page-btn ${active ? 'active' : ''}`;
    btn.innerHTML = text;
    btn.disabled = disabled;
    if (!disabled && !active) {
      btn.addEventListener('click', () => callback(targetTrang));
    }
    return btn;
  };

  container.appendChild(createBtn('‹', trangHT - 1, false, trangHT === 1));

  for (let i = 1; i <= tongTrang; i++) {
    if (i === 1 || i === tongTrang || Math.abs(i - trangHT) <= 2) {
      container.appendChild(createBtn(i, i, i === trangHT));
    } else if (Math.abs(i - trangHT) === 3) {
      const dot = document.createElement('span');
      dot.style.cssText = 'color:var(--text-muted);padding:4px';
      dot.textContent = '...';
      container.appendChild(dot);
    }
  }

  container.appendChild(createBtn('›', trangHT + 1, false, trangHT === tongTrang));
}

// Modal Nhập danh sách nhân viên từ CSV
async function hienModalNhapCSV() {
  const esc = window.escapeHTML || (s => (s == null ? '' : String(s)));

  const modalBody = `
    <div style="font-size:13.5px">
      <!-- Banner hướng dẫn & Tải mẫu -->
      <div style="background:var(--n-50, #f8fafc); border:1px solid var(--border); border-radius:var(--radius-lg); padding:16px 20px; margin-bottom:18px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:14px">
        <div style="display:flex; align-items:center; gap:14px">
          <div style="width:46px; height:46px; border-radius:12px; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:24px; flex-shrink:0">
            📄
          </div>
          <div>
            <div style="font-weight:700; font-size:15px; color:var(--n-900); margin-bottom:3px">
              Nhập danh sách nhân sự từ tệp CSV chuẩn (UTF-8)
            </div>
            <div style="color:var(--text-muted); font-size:13px; line-height:1.5">
              Hệ thống tự động kiểm tra cú pháp, khớp phòng ban, chức vụ và xác thực chống trùng lặp (CCCD, SĐT, Email, STK).
            </div>
          </div>
        </div>
        <button class="btn btn-secondary" id="btn-tai-csv-mau" style="height:38px; font-size:13px; font-weight:600; padding:0 16px; border-color:var(--accent); color:var(--accent)">
          📥 Tải tệp CSV mẫu chuẩn
        </button>
      </div>

      <!-- Chọn tệp CSV -->
      <div class="form-group mb-18" style="background:#fff; border:1px dashed var(--border); border-radius:var(--radius-lg); padding:16px 20px;">
        <label class="form-label required" style="font-size:14px; font-weight:700; margin-bottom:8px; display:block">
          📂 Chọn tệp CSV từ thiết bị của bạn:
        </label>
        <input type="file" class="form-control" id="input-file-csv" accept=".csv" required style="font-size:13.5px; padding:9px 12px; height:auto; cursor:pointer">
        <div class="form-hint" style="margin-top:6px; font-size:12.5px; color:var(--text-muted)">
          Hỗ trợ tệp <code>.csv</code> xuất từ Microsoft Excel, WPS Office hoặc Google Sheets có mã hóa UTF-8. Tự động nhận diện dấu phẩy (,) hoặc chấm phẩy (;).
        </div>
      </div>

      <!-- Khu vực xem trước dữ liệu -->
      <div id="csv-preview-container" style="display:none; margin-bottom:18px">
        <div class="flex-between mb-10" style="display:flex; align-items:center; justify-content:space-between">
          <div style="display:flex; align-items:center; gap:8px">
            <h4 id="csv-preview-title" style="margin:0; font-size:15px; font-weight:700; color:var(--n-900)">
              📋 Bản xem trước dữ liệu (Tối đa 10 dòng đầu)
            </h4>
          </div>
          <span class="badge badge-info" id="csv-stat-badge" style="font-size:13px; padding:5px 14px; border-radius:20px; font-weight:700">
            0 dòng
          </span>
        </div>

        <div class="csv-preview-wrap">
          <table class="csv-preview-table">
            <thead>
              <tr>
                <th style="width:55px; text-align:center">Dòng</th>
                <th style="min-width:170px">Họ và tên</th>
                <th style="width:85px; text-align:center">Giới tính</th>
                <th style="min-width:130px">Số CCCD</th>
                <th style="min-width:120px">Số ĐT</th>
                <th style="min-width:180px">Email liên hệ</th>
                <th style="min-width:160px">Phòng ban</th>
                <th style="min-width:150px">Chức vụ</th>
                <th style="min-width:130px; text-align:right">Lương cơ bản</th>
                <th style="min-width:170px">STK & Ngân hàng</th>
                <th style="min-width:150px">SĐT Người thân</th>
                <th style="min-width:110px; text-align:center">Trạng thái</th>
              </tr>
            </thead>
            <tbody id="csv-preview-tbody"></tbody>
          </table>
        </div>
      </div>

      <!-- Khu vực báo lỗi -->
      <div id="csv-error-container" style="display:none; margin-bottom:18px">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px">
          <span style="font-size:16px">⚠️</span>
          <h4 style="color:#b91c1c; margin:0; font-size:14.5px; font-weight:700">
            Phát hiện <span id="csv-error-count">0</span> dòng dữ liệu chưa hợp lệ:
          </h4>
        </div>
        <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:var(--radius-md); padding:12px 16px; max-height:180px; overflow-y:auto; font-size:13px; color:#991b1b" id="csv-error-list">
        </div>
      </div>
    </div>
  `;

  hienModal('📥 Nhập Danh Sách Nhân Viên Từ CSV', modalBody, `
    <button class="btn btn-secondary" onclick="dongModal()" style="min-width:100px; height:40px; font-size:13.5px">Đóng</button>
    <button class="btn btn-primary" id="btn-thuc-hien-nhap-csv" disabled style="min-width:190px; height:40px; font-size:13.5px">📥 Tiến hành nhập (0)</button>
  `, 'modal-xl');

  // Tải CSV mẫu
  document.getElementById('btn-tai-csv-mau').addEventListener('click', async () => {
    const csvContent = await window.api.nhapDuLieu.layCSVMau();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'nhan_vien_mau.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    hienToast('Đã tải xuống tệp nhan_vien_mau.csv', 'success');
  });

  let danhSachHopLeToImport = [];

  // Đọc file CSV khi chọn
  document.getElementById('input-file-csv').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const text = reader.result;
      const res = await window.api.nhapDuLieu.kiemTraCSV(text);

      if (!res.ok) {
        hienToast(res.loi || 'Lỗi đọc tệp CSV', 'error');
        return;
      }

      danhSachHopLeToImport = res.duLieuHopLe || [];

      // Hiển thị preview
      const prevContainer = document.getElementById('csv-preview-container');
      const prevTbody = document.getElementById('csv-preview-tbody');
      const statBadge = document.getElementById('csv-stat-badge');
      prevContainer.style.display = 'block';

      statBadge.className = res.soDongHopLe > 0 ? 'badge badge-success' : 'badge badge-danger';
      statBadge.textContent = `${res.soDongHopLe} hợp lệ / ${res.tongSoDong} dòng`;

      prevTbody.innerHTML = res.previewRows.map(r => {
        const coLoi = r.loi && r.loi.length > 0;
        const rowClass = coLoi ? 'row-error' : 'row-valid';
        const formattedLuong = r.luong_co_ban ? Number(r.luong_co_ban).toLocaleString('vi-VN') + ' đ' : '—';
        const taiKhoanNH = r.so_tai_khoan ? `${esc(r.so_tai_khoan)}${r.ngan_hang ? ' (' + esc(r.ngan_hang) + ')' : ''}` : '—';

        return `
          <tr class="${rowClass}">
            <td style="text-align:center; font-weight:700">${r.dongSo}</td>
            <td><strong style="color:var(--n-900)">${esc(r.ho_ten || '—')}</strong></td>
            <td style="text-align:center">${esc(r.gioi_tinh || '—')}</td>
            <td><code style="background:#f1f5f9; padding:2px 6px; border-radius:4px; font-weight:600">${esc(r.so_cccd || '—')}</code></td>
            <td><span style="font-weight:600">${esc(r.so_dien_thoai || '—')}</span></td>
            <td><span style="color:#0284c7">${esc(r.email || '—')}</span></td>
            <td>${esc(r.ten_phong_ban || '—')}</td>
            <td>${esc(r.ten_chuc_vu || '—')}</td>
            <td style="text-align:right; font-weight:600; color:var(--primary)">${formattedLuong}</td>
            <td>${taiKhoanNH}</td>
            <td>${esc(r.nguoi_lien_he_khan_cap || '—')}</td>
            <td style="text-align:center">
              ${coLoi 
                ? '<span class="badge badge-danger" title="' + esc(r.loi.join('; ')) + '">● Lỗi</span>' 
                : '<span class="badge badge-success">✓ Hợp lệ</span>'}
            </td>
          </tr>
        `;
      }).join('');

      // Hiển thị danh sách lỗi nếu có
      const errContainer = document.getElementById('csv-error-container');
      const errCount = document.getElementById('csv-error-count');
      const errList = document.getElementById('csv-error-list');

      if (res.soDongLoi > 0) {
        errContainer.style.display = 'block';
        errCount.textContent = res.soDongLoi;
        errList.innerHTML = res.danhSachLoi.map(err => `
          <div style="padding: 6px 0; border-bottom: 1px dashed rgba(239, 68, 68, 0.2); display: flex; align-items: flex-start; gap: 8px">
            <span style="background:#fee2e2; color:#b91c1c; font-weight:700; padding:2px 7px; border-radius:4px; font-size:12px; flex-shrink:0">
              Dòng ${err.dongSo}
            </span>
            <div style="flex:1">
              <strong style="color:#7f1d1d">${esc(err.hoTen || 'Dòng trống / Lỗi')}:</strong>
              <span style="color:#991b1b; margin-left:4px">${esc(err.lyDo)}</span>
            </div>
          </div>
        `).join('');
      } else {
        errContainer.style.display = 'none';
      }

      const btnImport = document.getElementById('btn-thuc-hien-nhap-csv');
      if (res.soDongHopLe > 0) {
        btnImport.disabled = false;
        btnImport.textContent = `📥 Tiến hành nhập (${res.soDongHopLe} nhân viên)`;
      } else {
        btnImport.disabled = true;
        btnImport.textContent = 'Không có dòng hợp lệ để nhập';
      }
    };
    reader.readAsText(file, 'UTF-8');
  });

  // Xác nhận nhập dữ liệu
  document.getElementById('btn-thuc-hien-nhap-csv').addEventListener('click', async () => {
    if (danhSachHopLeToImport.length === 0) return;

    hienXacNhan(`Nhập ${danhSachHopLeToImport.length} nhân viên vào hệ thống?`, 'Dữ liệu sẽ được tự động lưu vào cơ sở dữ liệu và sinh mã nhân viên mới.', async () => {
      const res = await window.api.nhapDuLieu.thucHienNhap(danhSachHopLeToImport);
      if (res.ok) {
        hienToast(`Đã nhập thành công ${res.soLuongNhap} nhân viên mới!`, 'success');
        dongModal();
        taiDanhSachNV();
      } else {
        hienToast(res.loi || 'Nhập dữ liệu thất bại', 'error');
      }
    });
  });
}

// Expose global
window.hienChiTietNV  = hienChiTietNV;
window.hienFormThemNV = hienFormThemNV;
window.hienFormSuaNV  = hienFormSuaNV;
window.xoaYeuCauNV    = xoaYeuCauNV;
window.hienPhanTrang  = hienPhanTrang;
window.hienModalNhapCSV = hienModalNhapCSV;
window.debounce       = debounce;

