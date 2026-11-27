/**
 * lichSu.js - Trang xem Nhật ký Hoạt động & Vận hành Hệ thống
 * - Thống kê KPI: Tổng số ghi nhận, Thao tác tạo mới, Cập nhật, Thao tác xóa/cảnh báo
 * - Bộ lọc & tìm kiếm thông minh theo tác nhân, thời gian, đối tượng
 * - Phân trang dữ liệu audit log chuẩn
 */

let boLocLichSu = { tuKhoa: '', tacNhan: '', ngay: '', doiTuong: '', page: 1, pageSize: 20 };

async function taiTrangLichSu() {
  const container = document.getElementById('lich-su-page');
  if (!container) return;

  container.innerHTML = `
    <!-- Top KPI Cards -->
    <div class="kpi-stats-grid" id="ls-kpi-cards">
      <div class="kpi-stat-card blue" onclick="locTheoCardLichSu('')" title="Toàn bộ nhật ký hệ thống">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng số nhật ký</div>
          <div class="kpi-stat-num" id="ls-kpi-tong" style="color:#0284c7">0</div>
          <div class="kpi-stat-sub">Sự kiện đã được lưu vết</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">📜</div>
      </div>

      <div class="kpi-stat-card green" onclick="locTheoCardLichSu('them')" title="Lọc các thao tác thêm mới dữ liệu">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Thêm mới</div>
          <div class="kpi-stat-num" id="ls-kpi-them" style="color:#16a34a">0</div>
          <div class="kpi-stat-sub">Tạo mới nhân sự, tài khoản...</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">➕</div>
      </div>

      <div class="kpi-stat-card amber" onclick="locTheoCardLichSu('sua')" title="Lọc các thao tác chỉnh sửa/cập nhật">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Cập nhật / Điều chỉnh</div>
          <div class="kpi-stat-num" id="ls-kpi-sua" style="color:#d97706">0</div>
          <div class="kpi-stat-sub">Chỉnh sửa thông tin, hồ sơ</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">✏️</div>
      </div>

      <div class="kpi-stat-card red" onclick="locTheoCardLichSu('xoa')" title="Lọc các thao tác xóa hoặc cảnh báo">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Xóa & Cảnh báo</div>
          <div class="kpi-stat-num" id="ls-kpi-xoa" style="color:#dc2626">0</div>
          <div class="kpi-stat-sub">Thao tác có nguy cơ dữ liệu</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fee2e2; color:#dc2626">🗑️</div>
      </div>
    </div>

    <!-- Main Card -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">📜</div>
            Nhật ký Vận hành & Giám sát Hệ thống (Audit Log)
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px">
            Lưu vết chi tiết người dùng, thời điểm, hành vi và đối tượng can thiệp để bảo đảm tính toàn vẹn dữ liệu
          </div>
        </div>
        <button class="btn btn-secondary" id="btn-lam-moi-ls" style="border-radius:10px; font-weight:700; height:38px">
          <span>🔄</span> Làm mới
        </button>
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid">
        <div class="toolbar-search-wrap">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="ls-search" placeholder="Tìm theo nội dung, thao tác..." value="${boLocLichSu.tuKhoa}">
        </div>
        <input type="text" class="toolbar-select" id="ls-filter-tacnhan" placeholder="👤 Tác nhân..." style="min-width:140px" value="${boLocLichSu.tacNhan}">
        <input type="date" class="toolbar-select" id="ls-filter-ngay" style="min-width:140px" value="${boLocLichSu.ngay}">
        <select class="toolbar-select" id="ls-filter-dt" style="min-width:190px">
          <option value="">📁 Tất cả phân hệ</option>
          <option value="Tài khoản" ${boLocLichSu.doiTuong==='Tài khoản'?'selected':''}>Quản trị truy cập (Tài khoản)</option>
          <option value="Nhân viên" ${boLocLichSu.doiTuong==='Nhân viên'?'selected':''}>Hồ sơ nhân sự</option>
          <option value="Chấm công" ${boLocLichSu.doiTuong==='Chấm công'?'selected':''}>Dữ liệu công nhật</option>
          <option value="Bảng lương" ${boLocLichSu.doiTuong==='Bảng lương'?'selected':''}>Hồ sơ thu nhập</option>
          <option value="Phòng ban" ${boLocLichSu.doiTuong==='Phòng ban'?'selected':''}>Phòng ban</option>
          <option value="Chức danh" ${boLocLichSu.doiTuong==='Chức danh'?'selected':''}>Chức danh</option>
          <option value="Hợp đồng" ${boLocLichSu.doiTuong==='Hợp đồng'?'selected':''}>Hợp đồng lao động</option>
          <option value="Nghỉ phép" ${boLocLichSu.doiTuong==='Nghỉ phép'?'selected':''}>Đơn nghỉ phép</option>
        </select>
        <button class="toolbar-btn-refresh" id="btn-reset-bo-loc-ls" title="Đặt lại bộ lọc">
          <span>↺</span> Đặt lại
        </button>
      </div>

      <!-- Table Wrap -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:hidden">
        <table class="data-table" style="width:100%; table-layout:fixed">
          <thead>
            <tr>
              <th style="width:14%; text-align:left">Thời điểm</th>
              <th style="width:14%; text-align:left">Tác nhân</th>
              <th style="width:16%; text-align:left">Thao tác</th>
              <th style="width:13%; text-align:center">Đối tượng</th>
              <th style="width:43%; text-align:left">Chi tiết hoạt động</th>
            </tr>
          </thead>
          <tbody id="ls-table-body">
            <tr><td colspan="5" style="text-align:center;padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16" id="ls-pagination-wrap">
        <div class="text-muted" id="ls-summary" style="font-size:12.5px; font-weight:500">Đang tải...</div>
        <div id="ls-pagination"></div>
      </div>
    </div>
  `;

  // Event listeners
  document.getElementById('ls-search')?.addEventListener('input', window.debounce(locLichSu, 500));
  document.getElementById('ls-filter-tacnhan')?.addEventListener('input', window.debounce(locLichSu, 500));
  document.getElementById('ls-filter-ngay')?.addEventListener('change', locLichSu);
  document.getElementById('ls-filter-dt')?.addEventListener('change', locLichSu);
  document.getElementById('btn-lam-moi-ls')?.addEventListener('click', taiDanhSachLichSu);
  document.getElementById('btn-reset-bo-loc-ls')?.addEventListener('click', () => {
    boLocLichSu = { tuKhoa: '', tacNhan: '', ngay: '', doiTuong: '', page: 1, pageSize: 20 };
    taiTrangLichSu();
  });

  await taiDanhSachLichSu();
}

function locTheoCardLichSu(kieu) {
  const searchInput = document.getElementById('ls-search');
  if (kieu === '') {
    boLocLichSu.tuKhoa = '';
  } else if (kieu === 'them') {
    boLocLichSu.tuKhoa = 'Thêm';
  } else if (kieu === 'sua') {
    boLocLichSu.tuKhoa = 'Cập nhật';
  } else if (kieu === 'xoa') {
    boLocLichSu.tuKhoa = 'Xóa';
  }
  if (searchInput) searchInput.value = boLocLichSu.tuKhoa;
  boLocLichSu.page = 1;
  taiDanhSachLichSu();
}

async function taiDanhSachLichSu() {
  const body = document.getElementById('ls-table-body');
  const summary = document.getElementById('ls-summary');
  if (!body) return;

  try {
    const [result, allResult] = await Promise.all([
      window.api.lichSu.layDanhSach(boLocLichSu),
      window.api.lichSu.layDanhSach({ page: 1, pageSize: 100 })
    ]);

    const data = result.rows || [];
    const allData = allResult.rows || [];

    // Tính toán KPI nhanh
    const tong = result.total || data.length;
    let soThem = 0;
    let soSua = 0;
    let soXoa = 0;

    allData.forEach(l => {
      const hd = (l.hanh_dong || '').toLowerCase();
      if (hd.includes('thêm') || hd.includes('tao') || hd.includes('tạo')) soThem++;
      else if (hd.includes('sửa') || hd.includes('cập nhật') || hd.includes('ghi')) soSua++;
      else if (hd.includes('xóa') || hd.includes('xoa') || hd.includes('khóa')) soXoa++;
    });

    if (document.getElementById('ls-kpi-tong')) document.getElementById('ls-kpi-tong').textContent = tong;
    if (document.getElementById('ls-kpi-them')) document.getElementById('ls-kpi-them').textContent = soThem;
    if (document.getElementById('ls-kpi-sua')) document.getElementById('ls-kpi-sua').textContent = soSua;
    if (document.getElementById('ls-kpi-xoa')) document.getElementById('ls-kpi-xoa').textContent = soXoa;

    if (summary) {
      summary.textContent = `Hiển thị ${(boLocLichSu.page - 1) * boLocLichSu.pageSize + 1} - ${Math.min(boLocLichSu.page * boLocLichSu.pageSize, tong)} trên tổng số ${tong} sự kiện`;
    }

    if (!data || data.length === 0) {
      body.innerHTML = `
        <tr><td colspan="5">
          <div class="empty-state" style="padding:40px 16px">
            <div class="empty-icon">📜</div>
            <h3>Không có sự kiện nào</h3>
            <p>Chưa có bản ghi nhật ký phù hợp với bộ lọc hiện tại.</p>
          </div>
        </td></tr>
      `;
      renderPagination('ls-pagination', null);
      return;
    }

    body.innerHTML = data.map(log => {
      let hd = log.hanh_dong || '';
      if (hd === hd.toUpperCase()) {
        hd = hd.charAt(0).toUpperCase() + hd.slice(1).toLowerCase();
      }
      let icon = '🔹';
      let colorClass = '#334155';
      const hStr = hd.toLowerCase();
      if (hStr.includes('xóa') || hStr.includes('xoa')) { icon = '🗑️'; colorClass = '#dc2626'; }
      else if (hStr.includes('thêm') || hStr.includes('them')) { icon = '➕'; colorClass = '#16a34a'; }
      else if (hStr.includes('sửa') || hStr.includes('cập nhật') || hStr.includes('cap nhat') || hStr.includes('ghi')) { icon = '✏️'; colorClass = '#d97706'; }
      else if (hStr.includes('đăng nhập') || hStr.includes('dang nhap')) { icon = '🔑'; colorClass = '#0284c7'; }
      else if (hStr.includes('chốt') || hStr.includes('chot')) { icon = '🔒'; colorClass = '#7c3aed'; }

      let dt = log.doi_tuong || '';
      const dtLow = dt.toLowerCase();
      let badgeStyle = 'background:#f1f5f9; color:#475569; border:1px solid #e2e8f0';

      if (dtLow.includes('taikhoan') || dtLow.includes('tai khoan')) { dt = 'Tài khoản'; badgeStyle = 'background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe'; }
      else if (dtLow.includes('nhanvien') || dtLow.includes('nhan vien')) { dt = 'Nhân viên'; badgeStyle = 'background:#f0fdf4; color:#15803d; border:1px solid #bbf7d0'; }
      else if (dtLow.includes('chamcong') || dtLow.includes('cham cong')) { dt = 'Chấm công'; badgeStyle = 'background:#fffbeb; color:#b45309; border:1px solid #fde68a'; }
      else if (dtLow.includes('bangluong') || dtLow.includes('bang luong')) { dt = 'Bảng lương'; badgeStyle = 'background:#fef2f2; color:#b91c1c; border:1px solid #fecaca'; }
      else if (dtLow.includes('phongban') || dtLow.includes('phong ban')) { dt = 'Phòng ban'; badgeStyle = 'background:#eff6ff; color:#0284c7; border:1px solid #bfdbfe'; }
      else if (dtLow.includes('chucvu') || dtLow.includes('chuc vu') || dtLow.includes('chuc danh')) { dt = 'Chức danh'; badgeStyle = 'background:#f5f3ff; color:#7c3aed; border:1px solid #ddd6fe'; }
      else if (dtLow.includes('hopdong') || dtLow.includes('hop dong')) { dt = 'Hợp đồng'; badgeStyle = 'background:#eff6ff; color:#0369a1; border:1px solid #bae6fd'; }
      else if (dtLow.includes('nghiphep') || dtLow.includes('nghi phep')) { dt = 'Nghỉ phép'; badgeStyle = 'background:#f0fdf4; color:#16a34a; border:1px solid #bbf7d0'; }

      const dateTime = window.dinhDangNgayGio(log.ngay_tao).split(' ');
      const time = dateTime[0] || '';
      const date = dateTime[1] || '';

      return `
        <tr>
          <td>
            <div style="font-weight:700; color:var(--n-900); font-size:13px; font-family:monospace">${time}</div>
            <div style="font-size:11px; color:var(--n-400); margin-top:2px">${date}</div>
          </td>
          <td>
            <div style="display:flex; align-items:center; gap:6px">
              <span style="display:inline-block; padding:3px 9px; border-radius:6px; font-size:12px; font-weight:700; font-family:monospace; background:#f1f5f9; color:var(--n-700)">
                ${window.escapeHTML(log.ten_dang_nhap || 'Hệ thống')}
              </span>
            </div>
          </td>
          <td>
            <div style="display:flex; align-items:center; gap:6px">
              <span style="font-size:14px">${icon}</span>
              <span style="font-weight:700; font-size:13px; color:${colorClass}">${hd}</span>
            </div>
          </td>
          <td style="text-align:center">
            <span style="display:inline-block; padding:3px 10px; border-radius:20px; font-size:11.5px; font-weight:700; ${badgeStyle}; white-space:nowrap">
              ${dt}
            </span>
          </td>
          <td style="color:var(--n-700); font-size:12.5px; line-height:1.4; word-break:break-word">
            ${window.escapeHTML(log.noi_dung)}
          </td>
        </tr>
      `;
    }).join('');

    renderPagination('ls-pagination', result, (newPage) => {
      boLocLichSu.page = newPage;
      taiDanhSachLichSu();
    });

  } catch (err) {
    body.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--danger)">Lỗi: ${err.message}</td></tr>`;
  }
}

function locLichSu() {
  boLocLichSu.tuKhoa = document.getElementById('ls-search')?.value.trim() || '';
  boLocLichSu.tacNhan = document.getElementById('ls-filter-tacnhan')?.value.trim() || '';
  boLocLichSu.ngay = document.getElementById('ls-filter-ngay')?.value || '';
  boLocLichSu.doiTuong = document.getElementById('ls-filter-dt')?.value || '';
  boLocLichSu.page = 1;
  taiDanhSachLichSu();
}

// Global expose
window.taiTrangLichSu    = taiTrangLichSu;
window.locTheoCardLichSu = locTheoCardLichSu;
