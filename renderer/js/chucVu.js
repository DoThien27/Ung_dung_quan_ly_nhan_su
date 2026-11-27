/**
 * chucVu.js - Trang Quản lý Danh mục Chức danh
 * - Thống kê KPI: Tổng chức danh, Lương cơ sở trung bình, Vị trí phổ biến
 * - Bộ lọc & tìm kiếm nhanh
 * - Liên kết trực tiếp sang phân hệ Nhân sự theo chức danh
 */

let dsChucVuGoc = [];
let tuKhoaChucVu = '';

async function taiTrangChucVu() {
  const container = document.getElementById('chuc-vu-page');
  const user = window.trangThai?.nguoiDung;
  const canManage = ['admin', 'truongphong'].includes(user?.quyen);

  container.innerHTML = `
    <!-- Main Card -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#f5f3ff; color:#7c3aed">🎯</div>
            Danh mục Chức danh & Vị trí công tác
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px">
            Quy định các vị trí việc làm, bậc lương cơ sở và khung năng lực chuyên môn
          </div>
        </div>
        ${canManage ? `
          <button class="btn btn-primary" id="btn-them-cv" style="border-radius:10px; font-weight:700; height:38px">
            <span>➕</span> Thêm chức danh mới
          </button>
        ` : ''}
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid">
        <div class="toolbar-search-wrap">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="cv-search" placeholder="Tìm theo mã chức vụ, tên vị trí, mô tả công việc...">
        </div>
        <button class="toolbar-btn-refresh" id="btn-cv-lam-moi" title="Làm mới danh sách">
          <span>🔄</span> Làm mới
        </button>
      </div>

      <!-- Table Wrap -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:hidden">
        <table class="data-table" style="width:100%; table-layout:fixed">
          <thead>
            <tr>
              <th style="width:48px; text-align:center">STT</th>
              <th style="width:14%; text-align:left">Mã chức vụ</th>
              <th style="width:22%; text-align:left">Tên chức danh / Vị trí</th>
              <th style="width:15%; text-align:right">Mức lương cơ sở</th>
              <th style="width:26%; text-align:left">Mô tả chuyên môn</th>
              <th style="width:10%; text-align:center">Nhân sự</th>
              <th style="width:195px; text-align:center">Thao tác</th>
            </tr>
          </thead>
          <tbody id="cv-table-body">
            <tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16">
        <div class="text-muted" id="cv-summary" style="font-size:12.5px; font-weight:500">Đang tải...</div>
      </div>
    </div>
  `;

  // Sự kiện
  document.getElementById('btn-them-cv')?.addEventListener('click', hienFormThemCV);
  document.getElementById('btn-cv-lam-moi')?.addEventListener('click', () => {
    document.getElementById('cv-search').value = '';
    tuKhoaChucVu = '';
    taiDanhSachCV();
  });
  document.getElementById('cv-search')?.addEventListener('input', window.debounce((e) => {
    tuKhoaChucVu = (e.target.value || '').trim().toLowerCase();
    renderDanhSachCV();
  }, 300));

  await taiDanhSachCV();
}

async function taiDanhSachCV() {
  const body = document.getElementById('cv-table-body');
  if (!body) return;
  body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const ds = await window.api.chucVu.layDanhSach();
    dsChucVuGoc = Array.isArray(ds) ? ds : [];

    renderDanhSachCV();
  } catch (err) {
    body.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

function renderDanhSachCV() {
  const body = document.getElementById('cv-table-body');
  const summary = document.getElementById('cv-summary');
  if (!body) return;

  const canDelete = window.trangThai?.nguoiDung?.quyen === 'admin';
  const canEdit = ['admin', 'truongphong'].includes(window.trangThai?.nguoiDung?.quyen);

  let filtered = dsChucVuGoc;
  if (tuKhoaChucVu) {
    filtered = dsChucVuGoc.filter(cv =>
      (cv.ten_chuc_vu || '').toLowerCase().includes(tuKhoaChucVu) ||
      (cv.ma_chuc_vu || '').toLowerCase().includes(tuKhoaChucVu) ||
      (cv.mo_ta || '').toLowerCase().includes(tuKhoaChucVu)
    );
  }

  if (summary) {
    summary.textContent = `Hiển thị ${filtered.length} trên tổng số ${dsChucVuGoc.length} chức danh`;
  }

  if (filtered.length === 0) {
    body.innerHTML = `
      <tr><td colspan="7">
        <div class="empty-state" style="padding:40px 16px">
          <div class="empty-icon">🎯</div>
          <h3>Không tìm thấy chức danh nào</h3>
          <p>Không có kết quả nào phù hợp với từ khóa "${window.escapeHTML(tuKhoaChucVu)}".</p>
        </div>
      </td></tr>
    `;
    return;
  }

  body.innerHTML = filtered.map((cv, idx) => `
    <tr>
      <td style="text-align:center; color:var(--n-400); font-weight:600">${idx + 1}</td>
      <td>
        <span style="display:inline-block; padding:3px 9px; border-radius:6px; font-size:12px; font-weight:700; font-family:monospace; background:#f5f3ff; color:#7c3aed; border:1px solid #ddd6fe">
          ${window.escapeHTML(cv.ma_chuc_vu)}
        </span>
      </td>
      <td>
        <div style="font-weight:700; color:var(--n-900); font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${window.escapeHTML(cv.ten_chuc_vu)}">${window.escapeHTML(cv.ten_chuc_vu)}</div>
      </td>
      <td style="text-align:right">
        <div style="font-weight:800; color:var(--p-700); font-size:13px; white-space:nowrap">
          ${window.dinhDangTien(cv.luong_co_ban)}
        </div>
      </td>
      <td>
        <div style="color:var(--n-600); font-size:12px; width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap" title="${window.escapeHTML(cv.mo_ta || '')}">
          ${window.escapeHTML(cv.mo_ta || '—')}
        </div>
      </td>
      <td style="text-align:center">
        <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:20px; font-size:11.5px; font-weight:700; background:#e0f2fe; color:#0284c7">
          ${cv.so_nhan_vien || 0} người
        </span>
      </td>
      <td style="text-align:center; padding:6px 4px">
        <div class="table-actions">
          <button class="btn-action-table members" onclick="xemNhanSuChucVu(${cv.id})" title="Xem danh sách nhân sự giữ chức danh này">
            👥 Nhân sự
          </button>
          ${canEdit ? `
            <button class="btn-action-table edit" onclick="hienFormSuaCV(${cv.id})" title="Chỉnh sửa chức danh">
              ✏️ Sửa
            </button>
          ` : ''}
          ${canDelete ? `
            <button class="btn-action-table delete" onclick="xoaYeuCauCV(${cv.id}, '${window.escapeHTML(cv.ten_chuc_vu)}')" title="Xóa chức danh">
              🗑️ Xóa
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

// Chức năng liên kết: Chuyển sang trang Nhân sự và lọc theo chức vụ
function xemNhanSuChucVu(cvId) {
  if (typeof chuyenTrang === 'function') {
    chuyenTrang('nhan-vien');
    setTimeout(() => {
      const selCV = document.getElementById('nv-filter-cv');
      if (selCV) {
        selCV.value = cvId;
        selCV.dispatchEvent(new Event('change'));
      }
    }, 200);
  }
}

function hienFormThemCV() {
  window.moModal('➕ Thêm chức danh mới', `
    <datalist id="goi-y-chuc-danh">
      <option value="Giám đốc">
      <option value="Phó Giám đốc">
      <option value="Trưởng phòng">
      <option value="Phó Trưởng phòng">
      <option value="Trưởng nhóm (Team Leader)">
      <option value="Chuyên viên chính">
      <option value="Chuyên viên">
      <option value="Nhân viên">
      <option value="Thực tập sinh">
    </datalist>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mã chức vụ <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="cv-ma" placeholder="VD: GD01, TP02, NV03..." style="text-transform:uppercase">
      <div style="font-size:11.5px; color:var(--n-400); margin-top:3px">Mã ký hiệu vị trí (VD: GD, TP, NV, DEV, HR)</div>
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Tên chức danh / Vị trí <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="cv-ten" placeholder="Nhập hoặc chọn gợi ý..." list="goi-y-chuc-danh">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mức lương cơ sở (VNĐ)</label>
      <input type="number" class="form-control" id="cv-luong" placeholder="VD: 15000000" min="0" step="500000">
      <div style="font-size:11.5px; color:var(--n-400); margin-top:3px">Mức lương cơ sở dùng làm mốc tính lương và phụ cấp</div>
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mô tả chuyên môn</label>
      <textarea class="form-control" id="cv-mota" rows="3" placeholder="Mô tả tiêu chuẩn, nhiệm vụ của chức danh..."></textarea>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Quay lại</button>
    <button class="btn btn-primary" id="btn-luu-cv">💾 Xác nhận thêm</button>
  `);

  document.getElementById('btn-luu-cv').addEventListener('click', async () => {
    const maCV    = document.getElementById('cv-ma').value.trim().toUpperCase();
    const tenCV   = document.getElementById('cv-ten').value.trim();
    const luongCB = parseFloat(document.getElementById('cv-luong').value) || 0;
    const moTa    = document.getElementById('cv-mota').value.trim();

    if (!maCV) { window.hienToast('Vui lòng nhập Mã chức vụ', 'error'); return; }
    if (!tenCV) { window.hienToast('Vui lòng nhập Tên chức vụ', 'error'); return; }
    if (luongCB < 0) { window.hienToast('Lương cơ bản không được âm', 'error'); return; }

    const kq = await window.api.chucVu.them({ ma_chuc_vu: maCV, ten_chuc_vu: tenCV, luong_co_ban: luongCB, mo_ta: moTa });
    if (kq.ok) {
      window.hienToast('Đã thêm chức danh thành công!', 'success');
      window.dongModal();
      taiDanhSachCV();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

async function hienFormSuaCV(id) {
  const cv = await window.api.chucVu.layChiTiet(id);
  if (!cv) return;

  window.moModal(`✏️ Chỉnh sửa: ${cv.ten_chuc_vu}`, `
    <datalist id="goi-y-chuc-danh-sua">
      <option value="Giám đốc">
      <option value="Phó Giám đốc">
      <option value="Trưởng phòng">
      <option value="Phó Trưởng phòng">
      <option value="Trưởng nhóm (Team Leader)">
      <option value="Chuyên viên chính">
      <option value="Chuyên viên">
      <option value="Nhân viên">
      <option value="Thực tập sinh">
    </datalist>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mã chức vụ</label>
      <input type="text" class="form-control" value="${cv.ma_chuc_vu}" readonly style="background:var(--n-100); color:var(--n-600)">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Tên chức vụ <span style="color:var(--danger)">*</span></label>
      <input type="text" class="form-control" id="sua-cv-ten" value="${window.escapeHTML(cv.ten_chuc_vu)}" list="goi-y-chuc-danh-sua">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mức lương cơ sở (VNĐ) <span style="color:var(--danger)">*</span></label>
      <input type="number" class="form-control" id="sua-cv-luong" value="${cv.luong_co_ban || 0}" min="0" step="500000">
    </div>
    <div class="form-group mb-12">
      <label class="form-label" style="font-weight:700">Mô tả</label>
      <textarea class="form-control" id="sua-cv-mota" rows="3">${window.escapeHTML(cv.mo_ta || '')}</textarea>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Quay lại</button>
    <button class="btn btn-primary" id="btn-cap-nhat-cv">💾 Lưu thay đổi</button>
  `);

  document.getElementById('btn-cap-nhat-cv').addEventListener('click', async () => {
    const tenCV   = document.getElementById('sua-cv-ten').value.trim();
    const luongCB = parseFloat(document.getElementById('sua-cv-luong').value) || 0;
    if (!tenCV) { window.hienToast('Vui lòng nhập tên chức vụ', 'error'); return; }
    if (luongCB < 0) { window.hienToast('Lương cơ bản không được âm', 'error'); return; }

    const kq = await window.api.chucVu.sua(id, {
      ten_chuc_vu:  tenCV,
      luong_co_ban: luongCB,
      mo_ta:        document.getElementById('sua-cv-mota').value.trim(),
    });
    if (kq.ok) {
      window.hienToast('Cập nhật chức vụ thành công!', 'success');
      window.dongModal();
      taiDanhSachCV();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

function xoaYeuCauCV(id, ten) {
  window.xacNhan('Xóa chức danh?', `Bạn có chắc muốn xóa chức danh "${ten}"? Thao tác này không thể hoàn tác.`, async () => {
    const kq = await window.api.chucVu.xoa(id);
    if (kq.ok) {
      window.hienToast('Đã xóa chức vụ thành công!', 'success');
      taiDanhSachCV();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

window.hienFormSuaCV    = hienFormSuaCV;
window.xoaYeuCauCV      = xoaYeuCauCV;
window.xemNhanSuChucVu  = xemNhanSuChucVu;