/**
 * phongBan.js - Trang quản lý phòng ban
 * - Thống kê KPI tổng quan: số phòng ban, tổng nhân sự, phòng quy mô lớn nhất
 * - Bộ lọc & tìm kiếm nhanh phòng ban
 * - Bảng danh sách với các nút thao tác chuẩn, liên kết trực tiếp sang phân hệ Nhân sự
 */

let dsPhongBanGoc = [];
let tuKhoaPhongBan = '';

async function taiTrangPhongBan() {
  const container = document.getElementById('phong-ban-page');
  const user = window.trangThai?.nguoiDung;
  const canManage = ['admin', 'truongphong'].includes(user?.quyen);

  container.innerHTML = `
    <!-- Top KPI Cards -->
    <div class="kpi-stats-grid" id="pb-kpi-cards">
      <div class="kpi-stat-card blue" title="Tổng số phòng ban đang hoạt động">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng số phòng ban</div>
          <div class="kpi-stat-num" id="pb-kpi-tong-pb" style="color:#0284c7">0</div>
          <div class="kpi-stat-sub">Đơn vị cơ cấu tổ chức</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">🏢</div>
      </div>

      <div class="kpi-stat-card green" title="Tổng nhân sự đang làm việc tại các phòng ban">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng nhân sự phân bổ</div>
          <div class="kpi-stat-num" id="pb-kpi-tong-nv" style="color:#16a34a">0</div>
          <div class="kpi-stat-sub">Cán bộ, công nhân viên</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">👥</div>
      </div>

      <div class="kpi-stat-card amber" title="Đơn vị có số lượng nhân sự lớn nhất">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Quy mô lớn nhất</div>
          <div class="kpi-stat-num" id="pb-kpi-pb-max" style="color:#d97706; font-size:18px; line-height:1.3; margin-top:4px">—</div>
          <div class="kpi-stat-sub" id="pb-kpi-pb-max-sub">0 nhân sự</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">🏆</div>
      </div>
    </div>

    <!-- Main Card -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">🏢</div>
            Danh mục Phòng ban & Bộ phận
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px">
            Quản trị cơ cấu tổ chức, quản lý phân bổ nhân lực và chức năng các phòng ban
          </div>
        </div>
        ${canManage ? `
          <button class="btn btn-primary" id="btn-them-pb" style="border-radius:10px; font-weight:700; height:38px">
            <span>➕</span> Thiết lập đơn vị mới
          </button>
        ` : ''}
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid">
        <div class="toolbar-search-wrap">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="pb-search" placeholder="Tìm theo mã phòng ban, tên bộ phận, mô tả chức năng...">
        </div>
        <button class="toolbar-btn-refresh" id="btn-pb-lam-moi" title="Làm mới danh sách">
          <span>🔄</span> Làm mới
        </button>
      </div>

      <!-- Table Wrap -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:hidden">
        <table class="data-table" style="width:100%; table-layout:fixed">
          <thead>
            <tr>
              <th style="width:48px; text-align:center">STT</th>
              <th style="width:13%; text-align:left">Mã đơn vị</th>
              <th style="width:23%; text-align:left">Tên phòng ban / Bộ phận</th>
              <th style="width:27%; text-align:left">Mô tả chức năng</th>
              <th style="width:12%; text-align:center">Quy mô nhân sự</th>
              <th style="width:12%; text-align:left">Ngày thiết lập</th>
              <th style="width:195px; text-align:center">Thao tác</th>
            </tr>
          </thead>
          <tbody id="pb-table-body">
            <tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16">
        <div class="text-muted" id="pb-summary" style="font-size:12.5px; font-weight:500">Đang tải...</div>
      </div>
    </div>
  `;

  // Sự kiện
  document.getElementById('btn-them-pb')?.addEventListener('click', hienFormThemPB);
  document.getElementById('btn-pb-lam-moi')?.addEventListener('click', () => {
    document.getElementById('pb-search').value = '';
    tuKhoaPhongBan = '';
    taiDanhSachPB();
  });
  document.getElementById('pb-search')?.addEventListener('input', window.debounce((e) => {
    tuKhoaPhongBan = (e.target.value || '').trim().toLowerCase();
    renderDanhSachPB();
  }, 300));

  await taiDanhSachPB();
}

async function taiDanhSachPB() {
  const body = document.getElementById('pb-table-body');
  if (!body) return;
  body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const ds = await window.api.phongBan.layDanhSach();
    dsPhongBanGoc = Array.isArray(ds) ? ds : [];

    // Cập nhật thống kê KPI
    const tongPB = dsPhongBanGoc.length;
    let tongNV = 0;
    let maxPB = null;

    dsPhongBanGoc.forEach(pb => {
      const soNV = parseInt(pb.so_nhan_vien) || 0;
      tongNV += soNV;
      if (!maxPB || soNV > (parseInt(maxPB.so_nhan_vien) || 0)) {
        maxPB = pb;
      }
    });

    const elTongPB = document.getElementById('pb-kpi-tong-pb');
    const elTongNV = document.getElementById('pb-kpi-tong-nv');
    const elMaxPB = document.getElementById('pb-kpi-pb-max');
    const elMaxSub = document.getElementById('pb-kpi-pb-max-sub');

    if (elTongPB) elTongPB.textContent = tongPB;
    if (elTongNV) elTongNV.textContent = tongNV;
    if (elMaxPB && maxPB) {
      elMaxPB.textContent = maxPB.ten_phong_ban;
      if (elMaxSub) elMaxSub.textContent = `${maxPB.so_nhan_vien || 0} nhân sự`;
    }

    renderDanhSachPB();
  } catch (err) {
    body.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

function renderDanhSachPB() {
  const body = document.getElementById('pb-table-body');
  const summary = document.getElementById('pb-summary');
  if (!body) return;

  const canDelete = window.trangThai?.nguoiDung?.quyen === 'admin';
  const canEdit = ['admin', 'truongphong'].includes(window.trangThai?.nguoiDung?.quyen);

  let filtered = dsPhongBanGoc;
  if (tuKhoaPhongBan) {
    filtered = dsPhongBanGoc.filter(pb => 
      (pb.ten_phong_ban || '').toLowerCase().includes(tuKhoaPhongBan) ||
      (pb.ma_phong_ban || '').toLowerCase().includes(tuKhoaPhongBan) ||
      (pb.mo_ta || '').toLowerCase().includes(tuKhoaPhongBan)
    );
  }

  if (summary) {
    summary.textContent = `Hiển thị ${filtered.length} trên tổng số ${dsPhongBanGoc.length} phòng ban`;
  }

  if (filtered.length === 0) {
    body.innerHTML = `
      <tr><td colspan="7">
        <div class="empty-state" style="padding:40px 16px">
          <div class="empty-icon">🏢</div>
          <h3>Không tìm thấy phòng ban nào</h3>
          <p>Không có dữ liệu phù hợp với từ khóa "${window.escapeHTML(tuKhoaPhongBan)}".</p>
        </div>
      </td></tr>
    `;
    return;
  }

  body.innerHTML = filtered.map((pb, idx) => `
    <tr>
      <td style="text-align:center; color:var(--n-400); font-weight:600">${idx + 1}</td>
      <td>
        <span style="display:inline-block; padding:3px 9px; border-radius:6px; font-size:12px; font-weight:700; font-family:monospace; background:#eff6ff; color:#0284c7; border:1px solid #bfdbfe">
          ${window.escapeHTML(pb.ma_phong_ban)}
        </span>
      </td>
      <td>
        <div style="font-weight:700; color:var(--n-900); font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${window.escapeHTML(pb.ten_phong_ban)}">${window.escapeHTML(pb.ten_phong_ban)}</div>
      </td>
      <td>
        <div style="color:var(--n-600); font-size:12px; width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap" title="${window.escapeHTML(pb.mo_ta || '')}">
          ${window.escapeHTML(pb.mo_ta || '—')}
        </div>
      </td>
      <td style="text-align:center">
        <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:20px; font-size:11.5px; font-weight:700; background:#dcfce7; color:#15803d">
          <span style="width:5px; height:5px; border-radius:50%; background:#16a34a"></span>
          ${pb.so_nhan_vien || 0} nhân sự
        </span>
      </td>
      <td style="color:var(--n-500); font-size:12px; white-space:nowrap">
        ${pb.ngay_tao ? window.dinhDangNgay(pb.ngay_tao) : '—'}
      </td>
      <td style="text-align:center; padding:6px 4px">
        <div class="table-actions">
          <button class="btn-action-table members" onclick="xemNhanSuPhongBan(${pb.id})" title="Xem danh sách nhân sự phòng này">
            👥 Nhân sự
          </button>
          ${canEdit ? `
            <button class="btn-action-table edit" onclick="hienFormSuaPB(${pb.id})" title="Chỉnh sửa thông tin phòng ban">
              ✏️ Sửa
            </button>
          ` : ''}
          ${canDelete ? `
            <button class="btn-action-table delete" onclick="xoaYeuCauPB(${pb.id}, '${window.escapeHTML(pb.ten_phong_ban)}')" title="Xóa phòng ban">
              🗑️ Xóa
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

// Chức năng liên kết: Chuyển sang trang Nhân sự và tự động lọc phòng ban này
function xemNhanSuPhongBan(pbId) {
  if (typeof chuyenTrang === 'function') {
    chuyenTrang('nhan-vien');
    setTimeout(() => {
      const selPB = document.getElementById('nv-filter-pb');
      if (selPB) {
        selPB.value = pbId;
        selPB.dispatchEvent(new Event('change'));
      }
    }, 200);
  }
}

function hienFormThemPB() {
  const soMoi = Math.floor(Math.random() * 900 + 100);
  window.moModal('➕ Thiết lập đơn vị mới', `
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mã phòng ban <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="pb-ma" placeholder="VD: PB${soMoi}" style="text-transform:uppercase">
      <div style="font-size:11.5px; color:var(--n-400); margin-top:3px">Mã định danh duy nhất (VD: PB001, IT, HR, KT)</div>
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Tên phòng ban <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="pb-ten" placeholder="VD: Phòng Kế toán & Tài chính">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mô tả chức năng</label>
      <textarea class="form-control" id="pb-mota" rows="3" placeholder="Mô tả chức năng, nhiệm vụ chính của phòng ban..."></textarea>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Quay lại</button>
    <button class="btn btn-primary" id="btn-luu-pb">💾 Xác nhận thiết lập</button>
  `);

  document.getElementById('btn-luu-pb').addEventListener('click', async () => {
    const maPB  = document.getElementById('pb-ma').value.trim();
    const tenPB = document.getElementById('pb-ten').value.trim();

    if (!maPB) {
      window.hienToast('Vui lòng nhập Mã phòng ban', 'error');
      document.getElementById('pb-ma').focus();
      return;
    }
    if (!tenPB) {
      window.hienToast('Vui lòng nhập Tên phòng ban', 'error');
      document.getElementById('pb-ten').focus();
      return;
    }

    // Kiểm tra trùng tên phòng ban phía client
    const daCoTen = dsPhongBanGoc.find(p => (p.ten_phong_ban || '').trim().toLowerCase() === tenPB.toLowerCase());
    if (daCoTen) {
      window.hienToast(`Tên phòng ban "${tenPB}" đã tồn tại (${daCoTen.ma_phong_ban}). Không thể tạo 2 phòng ban cùng tên!`, 'warning');
      document.getElementById('pb-ten').focus();
      return;
    }

    const data = {
      ma_phong_ban:  maPB,
      ten_phong_ban: tenPB,
      mo_ta:         document.getElementById('pb-mota').value.trim(),
    };
    const kq = await window.api.phongBan.them(data);
    if (kq.ok) {
      window.hienToast('Đã thêm phòng ban thành công!', 'success');
      window.dongModal();
      taiDanhSachPB();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

async function hienFormSuaPB(id) {
  const pb = await window.api.phongBan.layChiTiet(id);
  if (!pb) return;

  window.moModal(`✏️ Điều chỉnh đơn vị: ${pb.ten_phong_ban}`, `
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mã phòng ban</label>
      <input type="text" class="form-control" value="${pb.ma_phong_ban}" readonly style="background:var(--n-100); color:var(--n-600)">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Tên phòng ban <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="sua-pb-ten" value="${window.escapeHTML(pb.ten_phong_ban)}">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mô tả chức năng</label>
      <textarea class="form-control" id="sua-pb-mota" rows="3">${window.escapeHTML(pb.mo_ta || '')}</textarea>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Quay lại</button>
    <button class="btn btn-primary" id="btn-cap-nhat-pb">💾 Lưu thay đổi</button>
  `);

  document.getElementById('btn-cap-nhat-pb').addEventListener('click', async () => {
    const tenPB = document.getElementById('sua-pb-ten').value.trim();
    if (!tenPB) {
      window.hienToast('Tên phòng ban không được để trống', 'error');
      document.getElementById('sua-pb-ten').focus();
      return;
    }

    // RÀNG BUỘC NGHIỆP VỤ BẮT BUỘC: Không thể sửa thành 2 phòng ban cùng tên
    const daCoTen = dsPhongBanGoc.find(p => p.id !== id && (p.ten_phong_ban || '').trim().toLowerCase() === tenPB.toLowerCase());
    if (daCoTen) {
      window.hienToast(`Tên phòng ban "${tenPB}" đã trùng với phòng ban "${daCoTen.ten_phong_ban}" (${daCoTen.ma_phong_ban}). Không thể đặt 2 phòng ban cùng tên!`, 'warning');
      document.getElementById('sua-pb-ten').focus();
      return;
    }

    const kq = await window.api.phongBan.sua(id, {
      ten_phong_ban: tenPB,
      mo_ta: document.getElementById('sua-pb-mota').value.trim(),
    });
    if (kq.ok) {
      window.hienToast('Cập nhật phòng ban thành công!', 'success');
      window.dongModal();
      taiDanhSachPB();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

function xoaYeuCauPB(id, ten) {
  window.xacNhan('Gỡ bỏ đơn vị?', `Hệ thống sẽ gỡ bỏ đơn vị "${ten}". Bạn có chắc chắn muốn thực hiện?`, async () => {
    const kq = await window.api.phongBan.xoa(id);
    if (kq.ok) {
      window.hienToast('Đã xóa phòng ban!', 'success');
      taiDanhSachPB();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

window.hienFormSuaPB     = hienFormSuaPB;
window.xoaYeuCauPB       = xoaYeuCauPB;
window.xemNhanSuPhongBan = xemNhanSuPhongBan;
