/**
 * nghiPhep.js - Giao diện Quản lý Đơn nghỉ phép
 * - Nhân viên: xem đơn bản thân, xem hạn mức phép năm, tạo đơn mới, hủy đơn chờ duyệt
 * - Trưởng phòng / Admin: xem danh sách đơn chờ duyệt, lọc theo phòng ban/trạng thái, xem chi tiết, duyệt đơn, từ chối đơn có lý do
 */

let boLocNghiPhep = {
  tuKhoa: '',
  phongBanId: '',
  loaiNghi: '',
  trangThai: '',
  nhanVienId: '',
  page: 1,
  pageSize: 10
};

let duLieuNghiPhep = null;
let nhanVienDangLocNghiPhep = null;

function layTenLoaiNghiPhep(loai) {
  const map = {
    phepNam: 'Phép năm',
    nghiOm: 'Nghỉ ốm',
    viecRieng: 'Việc riêng',
    khongLuong: 'Nghỉ không lương',
    thaiSan: 'Thai sản',
    khac: 'Khác'
  };
  return map[loai] || loai;
}

function layBadgeLoaiNghiPhep(loai) {
  const map = {
    phepNam: '<span class="badge badge-info no-dot" style="font-weight:600">Phép năm</span>',
    nghiOm: '<span class="badge badge-purple no-dot" style="font-weight:600">Nghỉ ốm</span>',
    viecRieng: '<span class="badge badge-warning no-dot" style="font-weight:600">Việc riêng</span>',
    khongLuong: '<span class="badge badge-gray no-dot" style="font-weight:600">Không lương</span>',
    thaiSan: '<span class="badge badge-accent no-dot" style="font-weight:600">Thai sản</span>',
    khac: '<span class="badge badge-secondary no-dot" style="font-weight:600">Khác</span>'
  };
  return map[loai] || `<span class="badge badge-info no-dot">${escapeHTML(loai || 'Nghỉ phép')}</span>`;
}

function layBadgeTrangThaiNghiPhep(stt) {
  const map = {
    choDuyet: '<span class="badge badge-warning no-dot" style="font-weight:700;font-size:12px">⏳ Đang chờ duyệt</span>',
    daDuyet: '<span class="badge badge-success no-dot" style="font-weight:700;font-size:12px">✅ Đã phê duyệt</span>',
    tuChoi: '<span class="badge badge-danger no-dot" style="font-weight:700;font-size:12px">❌ Đã từ chối</span>',
    daHuy: '<span class="badge badge-secondary no-dot" style="font-weight:700;font-size:12px">⚪ Đã hủy đơn</span>'
  };
  return map[stt] || `<span class="badge badge-secondary no-dot">${stt}</span>`;
}

async function taiTrangNghiPhep(params = {}) {
  const container = document.getElementById('nghi-phep-page');
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const canViewList = ['admin', 'truongphong', 'giamdoc'].includes(quyen);

  if (params.nhanVienId) {
    boLocNghiPhep.nhanVienId = params.nhanVienId;
    nhanVienDangLocNghiPhep = {
      id: params.nhanVienId,
      hoTen: params.hoTen || '',
      maNV: params.maNV || ''
    };
  } else {
    boLocNghiPhep.nhanVienId = '';
    nhanVienDangLocNghiPhep = null;
  }

  if (params.trangThai) {
    boLocNghiPhep.trangThai = params.trangThai;
  }
  boLocNghiPhep.page = 1;

  if (nhanVienDangLocNghiPhep && (!nhanVienDangLocNghiPhep.hoTen || !nhanVienDangLocNghiPhep.maNV)) {
    try {
      const nvDetail = await window.api.nhanVien.layChiTiet(params.nhanVienId);
      if (nvDetail) {
        nhanVienDangLocNghiPhep.hoTen = nvDetail.ho_ten || '';
        nhanVienDangLocNghiPhep.maNV = nvDetail.ma_nhan_vien || '';
      }
    } catch (e) {}
  }

  container.innerHTML = `
    <!-- Top KPI Cards -->
    <div class="kpi-stats-grid" id="np-stats-cards">
      <div class="kpi-stat-card amber" onclick="locTheoCardNghiPhep('choDuyet')" title="Lọc các đơn đang chờ phê duyệt">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đang chờ duyệt</div>
          <div class="kpi-stat-num" id="np-stat-cho" style="color:#d97706">0</div>
          <div class="kpi-stat-sub">Cần cấp quản lý xử lý</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">⏳</div>
      </div>

      <div class="kpi-stat-card green" onclick="locTheoCardNghiPhep('daDuyet')" title="Lọc các đơn đã được phê duyệt">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đã phê duyệt</div>
          <div class="kpi-stat-num" id="np-stat-duyet" style="color:#16a34a">0</div>
          <div class="kpi-stat-sub">Được chấp thuận nghỉ</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">✅</div>
      </div>

      <div class="kpi-stat-card red" onclick="locTheoCardNghiPhep('tuChoi')" title="Lọc các đơn bị từ chối">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đã từ chối</div>
          <div class="kpi-stat-num" id="np-stat-tuchoi" style="color:#dc2626">0</div>
          <div class="kpi-stat-sub">Không được phê duyệt</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fee2e2; color:#dc2626">❌</div>
      </div>

      <div class="kpi-stat-card blue" id="np-stat-card-phepnam" title="Hạn mức phép năm">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label" id="np-stat-label-phepnam">Phép năm khả dụng</div>
          <div class="kpi-stat-num" id="np-stat-phepnam" style="color:#0284c7">12</div>
          <div class="kpi-stat-sub" id="np-stat-sub-phepnam">Ngày phép còn lại trong năm</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">🏖️</div>
      </div>
    </div>

    <!-- Main Card -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">🏖️</div>
            Danh mục Đơn xin nghỉ phép
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px">
            Quy trình tạo đơn, duyệt phép, theo dõi quỹ phép năm và các chế độ nghỉ phép theo luật
          </div>
        </div>
        <button class="btn btn-primary" id="btn-tao-don-nghi" style="border-radius:10px; font-weight:700; height:38px">
          <span>➕</span> Tạo đơn xin nghỉ phép
        </button>
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid">
        ${canViewList ? `
        <div class="toolbar-search-wrap">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="np-search" placeholder="Tìm theo mã đơn, họ tên nhân viên, lý do nghỉ...">
        </div>
        ` : ''}
        ${quyen !== 'nhanvien' ? `
          <select class="toolbar-select" id="np-filter-pb" style="min-width:180px">
            <option value="">🏢 Tất cả phòng ban</option>
          </select>
        ` : ''}
        <select class="toolbar-select" id="np-filter-loai" style="min-width:170px">
          <option value="">🏖️ Tất cả loại nghỉ</option>
          <option value="phepNam">Nghỉ phép năm</option>
          <option value="nghiOm">Nghỉ ốm đau</option>
          <option value="viecRieng">Việc riêng có lương</option>
          <option value="khac">Nghỉ không lương / Khác</option>
        </select>
        <select class="toolbar-select" id="np-filter-tt" style="min-width:160px">
          <option value="">⚡ Tất cả trạng thái</option>
          <option value="choDuyet">⏳ Chờ duyệt</option>
          <option value="daDuyet">✅ Đã duyệt</option>
          <option value="tuChoi">❌ Từ chối</option>
          <option value="daHuy">⚪ Đã hủy</option>
        </select>
        <button class="toolbar-btn-refresh" id="btn-np-lam-moi" title="Làm mới danh sách">
          <span>🔄</span> Làm mới
        </button>
      </div>

      <!-- Chip thông báo khi đang lọc theo 1 nhân viên cụ thể -->
      <div id="np-filter-nv-tag" style="display:${nhanVienDangLocNghiPhep ? 'flex' : 'none'}; align-items:center; gap:8px; margin: 0 0 16px 0; background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; padding:10px 16px; border-radius:10px; font-size:13px; font-weight:600">
        <span>👤 Đang lọc danh sách theo nhân viên: <strong id="np-filter-nv-name">${nhanVienDangLocNghiPhep ? `${window.escapeHTML(nhanVienDangLocNghiPhep.hoTen)} (${window.escapeHTML(nhanVienDangLocNghiPhep.maNV)})` : ''}</strong></span>
        <button id="btn-bo-loc-nv-np" class="btn btn-sm btn-outline" style="margin-left:auto; padding:4px 12px; font-size:12px; height:auto; border-radius:6px; background:#fff; color:#dc2626; border-color:#fca5a5; font-weight:700; cursor:pointer" title="Bỏ lọc nhân viên để xem toàn bộ danh sách">✕ Xem tất cả nhân sự</button>
      </div>

      <!-- Data Table -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:auto">
        <table class="data-table" style="width:100%; min-width:1080px; table-layout:fixed">
          <thead>
            <tr>
              <th class="np-col-madon">Mã đơn</th>
              <th class="np-col-nhanvien">Nhân viên</th>
              <th class="np-col-phongban">Phòng ban</th>
              <th class="np-col-loainghi">Loại nghỉ</th>
              <th class="np-col-thoigian">Thời gian nghỉ</th>
              <th class="np-col-songay">Số ngày</th>
              <th class="np-col-trangthai">Trạng thái</th>
              <th class="np-col-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody id="np-table-body">
            <tr><td colspan="8" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16" id="np-pagination-wrap">
        <div class="text-muted" id="np-summary">Đang tải...</div>
        <div class="pagination" id="np-pagination"></div>
      </div>
    </div>
  `;

  // Nạp danh mục phòng ban vào filter nếu là Admin
  if (quyen !== 'nhanvien') {
    const dsPB = await window.api.phongBan.layDanhSach();
    const selPB = document.getElementById('np-filter-pb');
    if (selPB && Array.isArray(dsPB)) {
      dsPB.forEach(pb => {
        selPB.innerHTML += `<option value="${pb.id}">${escapeHTML(pb.ten_phong_ban)}</option>`;
      });
    }
  }

  // Hàm cập nhật hạn mức phép năm
  async function capNhatHanMucPhepNam() {
    const targetNvId = boLocNghiPhep.nhanVienId || user?.nhan_vien_id;
    if (targetNvId) {
      try {
        const hm = await window.api.nghiPhep.layHanMuc(targetNvId, new Date().getFullYear());
        const phepNamEl = document.getElementById('np-stat-phepnam');
        const subEl = document.getElementById('np-stat-sub-phepnam');
        const labelEl = document.getElementById('np-stat-label-phepnam');
        if (phepNamEl) phepNamEl.textContent = `${hm.conLai} / ${hm.tongCap}`;
        if (subEl) {
          if (boLocNghiPhep.nhanVienId && nhanVienDangLocNghiPhep?.hoTen) {
            subEl.textContent = `Hạn mức của ${nhanVienDangLocNghiPhep.hoTen}`;
            if (labelEl) labelEl.textContent = `Phép năm nhân viên`;
          } else {
            subEl.textContent = 'Ngày phép còn lại trong năm';
            if (labelEl) labelEl.textContent = 'Phép năm khả dụng';
          }
        }
      } catch (e) {}
    }
  }

  await capNhatHanMucPhepNam();

  // Khôi phục giá trị trạng thái nếu có
  if (boLocNghiPhep.trangThai && document.getElementById('np-filter-tt')) {
    document.getElementById('np-filter-tt').value = boLocNghiPhep.trangThai;
  }

  // Gắn sự kiện nút bỏ lọc nhân viên
  document.getElementById('btn-bo-loc-nv-np')?.addEventListener('click', () => {
    boLocNghiPhep.nhanVienId = '';
    nhanVienDangLocNghiPhep = null;
    const tag = document.getElementById('np-filter-nv-tag');
    if (tag) tag.style.display = 'none';
    boLocNghiPhep.page = 1;
    taiDanhSachDonNghi();
    capNhatHanMucPhepNam();
  });

  // Gắn sự kiện
  document.getElementById('btn-tao-don-nghi').addEventListener('click', () => hienModalTaoDonNghi());
  document.getElementById('btn-np-lam-moi').addEventListener('click', () => {
    boLocNghiPhep.tuKhoa = '';
    boLocNghiPhep.phongBanId = '';
    boLocNghiPhep.loaiNghi = '';
    boLocNghiPhep.trangThai = '';
    boLocNghiPhep.nhanVienId = '';
    nhanVienDangLocNghiPhep = null;
    const tag = document.getElementById('np-filter-nv-tag');
    if (tag) tag.style.display = 'none';
    boLocNghiPhep.page = 1;
    if (document.getElementById('np-search')) document.getElementById('np-search').value = '';
    if (document.getElementById('np-filter-pb')) document.getElementById('np-filter-pb').value = '';
    document.getElementById('np-filter-loai').value = '';
    document.getElementById('np-filter-tt').value = '';
    taiDanhSachDonNghi();
    capNhatHanMucPhepNam();
  });

  document.getElementById('np-search')?.addEventListener('input', debounce(() => {
    boLocNghiPhep.tuKhoa = document.getElementById('np-search')?.value.trim() || '';
    boLocNghiPhep.page = 1;
    taiDanhSachDonNghi();
  }, 350));

  if (document.getElementById('np-filter-pb')) {
    document.getElementById('np-filter-pb').addEventListener('change', (e) => {
      boLocNghiPhep.phongBanId = e.target.value;
      boLocNghiPhep.page = 1;
      taiDanhSachDonNghi();
    });
  }

  document.getElementById('np-filter-loai').addEventListener('change', (e) => {
    boLocNghiPhep.loaiNghi = e.target.value;
    boLocNghiPhep.page = 1;
    taiDanhSachDonNghi();
  });

  document.getElementById('np-filter-tt').addEventListener('change', (e) => {
    boLocNghiPhep.trangThai = e.target.value;
    boLocNghiPhep.page = 1;
    taiDanhSachDonNghi();
  });

  await taiDanhSachDonNghi();
}

function locTheoCardNghiPhep(trangThai) {
  const sel = document.getElementById('np-filter-tt');
  if (sel) sel.value = trangThai;
  boLocNghiPhep.trangThai = trangThai;
  boLocNghiPhep.page = 1;
  taiDanhSachDonNghi();
}

async function taiDanhSachDonNghi() {
  const tbody = document.getElementById('np-table-body');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const res = await window.api.nghiPhep.layDanhSach(boLocNghiPhep);
    duLieuNghiPhep = res;

    // Cập nhật thống kê
    if (res.stats) {
      if (document.getElementById('np-stat-cho')) document.getElementById('np-stat-cho').textContent = res.stats.choDuyet || 0;
      if (document.getElementById('np-stat-duyet')) document.getElementById('np-stat-duyet').textContent = res.stats.daDuyet || 0;
      if (document.getElementById('np-stat-tuchoi')) document.getElementById('np-stat-tuchoi').textContent = res.stats.tuChoi || 0;
    }

    if (!res.rows || res.rows.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="8">
          <div class="empty-state">
            <div class="empty-icon">🏖️</div>
            <h3>Không có đơn nghỉ phép nào</h3>
            <p>Chưa có đơn xin nghỉ phép trong danh sách tìm kiếm.</p>
          </div>
        </td></tr>
      `;
      document.getElementById('np-summary').textContent = 'Hiển thị 0 đơn';
      document.getElementById('np-pagination').innerHTML = '';
      return;
    }

    const loaiNghiText = {
      phepNam: 'Phép năm',
      nghiOm: 'Nghỉ ốm',
      viecRieng: 'Việc riêng',
      khac: 'Khác'
    };

    const trangThaiBadge = {
      choDuyet: '<span class="badge badge-warning no-dot" style="font-weight:700">⏳ Chờ duyệt</span>',
      daDuyet: '<span class="badge badge-success no-dot" style="font-weight:700">✅ Đã duyệt</span>',
      tuChoi: '<span class="badge badge-danger no-dot" style="font-weight:700">❌ Từ chối</span>',
      daHuy: '<span class="badge badge-secondary no-dot" style="font-weight:700">⚪ Đã hủy</span>'
    };

    const user = window.trangThai?.nguoiDung;
    const quyen = user?.quyen || 'nhanvien';

    tbody.innerHTML = res.rows.map(np => {
      const isOwner = user?.nhan_vien_id === np.nhan_vien_id;

      // Nhận diện nhân sự làm đơn có phải là Trưởng phòng hay không
      const tenCV = String(np.ten_chuc_vu || '').toLowerCase();
      const maCV = String(np.ma_chuc_vu || '').toUpperCase();
      const capBac = String(np.cap_bac || '').toLowerCase();
      const tkQuyen = String(np.tai_khoan_quyen || '').toLowerCase();
      const isTruongPhong = (
        tenCV.includes('trưởng phòng') || 
        tenCV.includes('truong phong') || 
        maCV === 'CV001' || 
        capBac === 'quanly' || 
        tkQuyen === 'truongphong'
      );

      // Phân quyền phê duyệt / từ chối đơn nghỉ phép:
      // - Admin: Toàn quyền duyệt mọi đơn (trừ đơn của chính mình)
      // - Giám đốc: Có thẩm quyền phê duyệt / từ chối đơn của các Trưởng phòng
      // - Trưởng phòng: Phê duyệt đơn của nhân viên cấp dưới trong phòng ban
      let canApprove = false;
      if (!isOwner && np.trang_thai === 'choDuyet') {
        if (quyen === 'admin') {
          canApprove = true;
        } else if (quyen === 'giamdoc') {
          canApprove = isTruongPhong;
        } else if (quyen === 'truongphong') {
          canApprove = !isTruongPhong;
        }
      }

      const canCancel = (isOwner || quyen === 'admin') && np.trang_thai === 'choDuyet';

      return `
        <tr>
          <td class="np-col-madon"><strong style="color:var(--p-700)">${escapeHTML(np.ma_don)}</strong></td>
          <td class="np-col-nhanvien">
            <div style="display:flex; align-items:center; gap:8px; min-width:0; overflow:hidden">
              ${taoAvatarHTML(np.ho_ten, 'sm')}
              <div style="min-width:0; flex:1">
                <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${escapeHTML(np.ho_ten)}">
                  ${escapeHTML(np.ho_ten)}
                  ${isTruongPhong ? `<span class="badge badge-purple no-dot" style="font-size:10px; font-weight:700; padding:1px 5px; margin-left:4px; vertical-align:middle" title="Cán bộ Quản lý / Trưởng phòng">Trưởng phòng</span>` : ''}
                </div>
                <div class="text-muted" style="font-size:11px">${escapeHTML(np.ma_nhan_vien)}${np.ten_chuc_vu ? ` • ${escapeHTML(np.ten_chuc_vu)}` : ''}</div>
              </div>
            </div>
          </td>
          <td class="np-col-phongban"><div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:600" title="${escapeHTML(np.ten_phong_ban || '')}">${escapeHTML(np.ten_phong_ban || '—')}</div></td>
          <td class="np-col-loainghi">${layBadgeLoaiNghiPhep(np.loai_nghi)}</td>
          <td class="np-col-thoigian">
            <div style="white-space:nowrap; font-size:12px; font-weight:600; text-align:center">${dinhDangNgay(np.ngay_bat_dau)} <span style="color:var(--n-400); margin:0 1px">➔</span> ${dinhDangNgay(np.ngay_ket_thuc)}</div>
          </td>
          <td class="np-col-songay"><strong style="font-size:12.5px">${np.so_ngay_nghi}</strong> <span style="font-size:11px; color:var(--n-500)">ngày</span></td>
          <td class="np-col-trangthai">${trangThaiBadge[np.trang_thai] || np.trang_thai}</td>
          <td class="np-col-actions">
            <div class="table-actions">
              <button class="btn-action-table view" onclick="xemChiTietDonNghi(${np.id})" title="Xem chi tiết đơn">
                👁️ Xem
              </button>
              ${canApprove ? `
                <button class="btn-action-table approve" onclick="duyetDonNghi(${np.id})" title="Phê duyệt đơn nghỉ phép">
                  ✅ Duyệt
                </button>
                <button class="btn-action-table terminate" onclick="hienModalTuChoiDon(${np.id})" title="Từ chối đơn">
                  ❌ Từ chối
                </button>
              ` : ''}
              ${canCancel ? `
                <button class="btn-action-table cancel" onclick="huyDonNghi(${np.id})" title="Hủy đơn xin nghỉ">
                  🚫 Hủy
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Pagination
    document.getElementById('np-summary').textContent = `Hiển thị ${(res.page - 1) * res.pageSize + 1} - ${Math.min(res.page * res.pageSize, res.total)} trên tổng số ${res.total} đơn`;
    renderPagination(res.page, res.totalPages, (newPage) => {
      boLocNghiPhep.page = newPage;
      taiDanhSachDonNghi();
    }, 'np-pagination');

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

// Modal tạo đơn nghỉ phép mới
async function hienModalTaoDonNghi() {
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';

  let selectNhanVienHTML = '';
  if (['admin', 'truongphong'].includes(quyen)) {
    const dsNV = await window.api.nhanVien.layDanhSach({ trangThai: 'dangLam' });
    selectNhanVienHTML = `
      <div class="form-group mb-16">
        <label class="form-label required">Nhân viên gửi đơn</label>
        <select class="form-control" id="don-nv-id" required>
          <option value="">-- Chọn nhân viên --</option>
          ${dsNV.map(nv => `<option value="${nv.id}" ${nv.id === user.nhan_vien_id ? 'selected' : ''}>${escapeHTML(nv.ma_nhan_vien)} - ${escapeHTML(nv.ho_ten)}</option>`).join('')}
        </select>
      </div>
    `;
  } else {
    selectNhanVienHTML = `
      <input type="hidden" id="don-nv-id" value="${user?.nhan_vien_id || ''}">
      <div class="form-group mb-16">
        <label class="form-label">Người làm đơn</label>
        <input type="text" class="form-control" value="${escapeHTML(user?.ho_ten || user?.ten_dang_nhap)}" disabled>
      </div>
    `;
  }

  const homNay = toInputDate(new Date());
  const dMai = new Date();
  dMai.setDate(dMai.getDate() + 1);
  const ngayMai = toInputDate(dMai);

  const modalBody = `
    <form id="form-tao-don-nghi">
      ${selectNhanVienHTML}
      <div class="form-row mb-16">
        <div class="form-group">
          <label class="form-label required">Loại nghỉ phép</label>
          <select class="form-control" id="don-loai-nghi" required>
            <option value="phepNam">Nghỉ phép năm (Trừ vào quỹ 12 ngày/năm)</option>
            <option value="nghiOm">Nghỉ ốm đau / Khám bệnh</option>
            <option value="viecRieng">Nghỉ việc riêng hưởng nguyên lương</option>
            <option value="khac">Nghỉ không lương / Nghỉ khác</option>
          </select>
        </div>
      </div>
      <div class="form-row mb-16">
        <div class="form-group">
          <label class="form-label required">Từ ngày</label>
          <input type="date" class="form-control" id="don-ngay-bd" value="${ngayMai}" min="${ngayMai}" required>
          <div style="font-size:11px;color:var(--n-500);margin-top:3px">⚠️ Chỉ đăng ký từ ngày mai trở đi (không tạo ngày hôm nay)</div>
        </div>
        <div class="form-group">
          <label class="form-label required">Đến ngày</label>
          <input type="date" class="form-control" id="don-ngay-kt" value="${ngayMai}" min="${ngayMai}" required>
        </div>
      </div>
      <div class="form-group mb-16">
        <div class="badge badge-info" id="don-so-ngay-tinh" style="padding:8px 12px;font-size:13px">
          Dự kiến nghỉ: 1 ngày (không tính Chủ Nhật)
        </div>
      </div>
      <div class="form-group mb-16">
        <label class="form-label required">Lý do xin nghỉ</label>
        <textarea class="form-control" id="don-ly-do" rows="3" placeholder="Ghi rõ lý do nghỉ, công việc bàn giao..." required></textarea>
      </div>
    </form>
  `;

  hienModal('Tạo Đơn Xin Nghỉ Phép', modalBody, `
    <button class="btn btn-secondary" onclick="dongModal()">Hủy bỏ</button>
    <button class="btn btn-primary" id="btn-submit-don-nghi">📤 Gửi đơn chờ duyệt</button>
  `);

  // Tính số ngày động
  const tinhNgay = () => {
    const bd = document.getElementById('don-ngay-bd').value;
    const kt = document.getElementById('don-ngay-kt').value;
    if (bd && kt && bd <= kt) {
      let count = 0;
      const cur = new Date(bd);
      const end = new Date(kt);
      while (cur <= end) {
        if (cur.getDay() !== 0) count++;
        cur.setDate(cur.getDate() + 1);
      }
      document.getElementById('don-so-ngay-tinh').textContent = `Dự kiến nghỉ: ${count > 0 ? count : 1} ngày (không tính Chủ Nhật)`;
    } else {
      document.getElementById('don-so-ngay-tinh').textContent = 'Ngày không hợp lệ';
    }
  };

  document.getElementById('don-ngay-bd').addEventListener('change', tinhNgay);
  document.getElementById('don-ngay-kt').addEventListener('change', tinhNgay);

  document.getElementById('btn-submit-don-nghi').addEventListener('click', async () => {
    const nvId = document.getElementById('don-nv-id').value;
    const loaiNghi = document.getElementById('don-loai-nghi').value;
    const ngayBD = document.getElementById('don-ngay-bd').value;
    const ngayKT = document.getElementById('don-ngay-kt').value;
    const lyDo = document.getElementById('don-ly-do').value.trim();

    if (!nvId) return hienToast('Vui lòng chọn nhân viên', 'warning');
    if (!ngayBD || !ngayKT) return hienToast('Vui lòng chọn đủ thời gian nghỉ', 'warning');
    if (ngayBD <= homNay) {
      return hienToast('Quy định: Không được phép tạo đơn xin nghỉ phép cho ngày hôm nay hoặc ngày trong quá khứ. Đơn nghỉ phép phải đăng ký trước từ ngày mai trở đi!', 'warning');
    }
    if (ngayBD > ngayKT) return hienToast('Ngày bắt đầu không được sau ngày kết thúc', 'warning');
    if (!lyDo) return hienToast('Vui lòng nhập lý do nghỉ', 'warning');

    const btn = document.getElementById('btn-submit-don-nghi');
    btn.disabled = true;
    btn.textContent = 'Đang gửi...';

    const res = await window.api.nghiPhep.taoDon({
      nhan_vien_id: parseInt(nvId, 10),
      loai_nghi: loaiNghi,
      ngay_bat_dau: ngayBD,
      ngay_ket_thuc: ngayKT,
      ly_do: lyDo
    });

    if (res.ok) {
      hienToast(`Tạo đơn nghỉ phép ${res.maDon} thành công (${res.soNgay} ngày)`, 'success');
      dongModal();
      taiDanhSachDonNghi();
    } else {
      hienToast(res.loi || 'Có lỗi xảy ra', 'error');
      btn.disabled = false;
      btn.textContent = '📤 Gửi đơn chờ duyệt';
    }
  });
}

// Xem chi tiết đơn
async function xemChiTietDonNghi(id) {
  let don = duLieuNghiPhep?.rows?.find(r => r.id === id);
  if (!don) {
    try {
      don = await window.api.nghiPhep.layChiTiet(id);
    } catch (e) {}
  }
  if (!don) {
    if (typeof hienToast === 'function') hienToast('Không tìm thấy thông tin đơn nghỉ phép', 'error');
    return;
  }

  const body = `
    <div style="line-height:1.8">
      <div class="flex-between mb-12">
        <div><strong>Mã đơn:</strong> <span class="badge badge-info" style="font-weight:700">${escapeHTML(don.ma_don)}</span></div>
        <div><strong>Trạng thái:</strong> ${layBadgeTrangThaiNghiPhep(don.trang_thai)}</div>
      </div>
      <div class="mb-12"><strong>Nhân viên:</strong> ${escapeHTML(don.ho_ten)} (${escapeHTML(don.ma_nhan_vien)}) - Phòng: ${escapeHTML(don.ten_phong_ban || '—')}</div>
      <div class="mb-12"><strong>Loại nghỉ:</strong> <span class="badge badge-info">${layTenLoaiNghiPhep(don.loai_nghi)}</span></div>
      <div class="mb-12"><strong>Thời gian nghỉ:</strong> ${dinhDangNgay(don.ngay_bat_dau)} đến ${dinhDangNgay(don.ngay_ket_thuc)} (Tổng: <strong>${don.so_ngay_nghi} ngày</strong>)</div>
      <div class="mb-12"><strong>Lý do xin nghỉ:</strong><br><div style="background:var(--n-100);padding:10px;border-radius:6px;margin-top:4px">${escapeHTML(don.ly_do)}</div></div>
      <div class="mb-12"><strong>Ngày tạo đơn:</strong> ${dinhDangNgayGio(don.ngay_tao)}</div>
      ${don.ten_nguoi_duyet ? `<div class="mb-12"><strong>Người xử lý:</strong> ${escapeHTML(don.ten_nguoi_duyet)} vào lúc ${dinhDangNgayGio(don.ngay_duyet)}</div>` : ''}
      ${don.ly_do_tu_choi ? `<div class="mb-12" style="color:var(--danger)"><strong>Lý do từ chối:</strong><br><div style="background:#fee2e2;padding:10px;border-radius:6px;margin-top:4px">${escapeHTML(don.ly_do_tu_choi)}</div></div>` : ''}
    </div>
  `;

  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const isOwner = user?.nhan_vien_id === don.nhan_vien_id;
  const tenCV = String(don.ten_chuc_vu || '').toLowerCase();
  const maCV = String(don.ma_chuc_vu || '').toUpperCase();
  const capBac = String(don.cap_bac || '').toLowerCase();
  const tkQuyen = String(don.tai_khoan_quyen || '').toLowerCase();
  const isTruongPhong = (
    tenCV.includes('trưởng phòng') || 
    tenCV.includes('truong phong') || 
    maCV === 'CV001' || 
    capBac === 'quanly' || 
    tkQuyen === 'truongphong'
  );
  let canApprove = false;
  if (!isOwner && don.trang_thai === 'choDuyet') {
    if (quyen === 'admin') canApprove = true;
    else if (quyen === 'giamdoc') canApprove = isTruongPhong;
    else if (quyen === 'truongphong') canApprove = !isTruongPhong;
  }

  hienModal(`Chi tiết đơn nghỉ phép #${don.ma_don}`, body, `
    <button class="btn btn-secondary" onclick="dongModal()">Đóng</button>
    ${canApprove ? `
      <button class="btn btn-danger" onclick="dongModal(); hienModalTuChoiDon(${don.id})">❌ Từ chối</button>
      <button class="btn btn-success" onclick="dongModal(); duyetDonNghi(${don.id})">✅ Phê duyệt</button>
    ` : ''}
  `);
}

// Duyệt đơn
async function duyetDonNghi(id) {
  let don = duLieuNghiPhep?.rows?.find(r => r.id === id);
  if (!don) {
    try { don = await window.api.nghiPhep.layChiTiet(id); } catch(e) {}
  }
  const ma = don ? don.ma_don : `#${id}`;

  const tenCV = String(don?.ten_chuc_vu || '').toLowerCase();
  const isTP = tenCV.includes('trưởng phòng') || tenCV.includes('truong phong') || don?.tai_khoan_quyen === 'truongphong';
  const tenDoiTuong = isTP ? `Trưởng phòng ${don?.ho_ten || ''}` : (don?.ho_ten || '');

  hienXacNhan(`Phê duyệt đơn nghỉ phép ${ma}?`, `Hệ thống sẽ chấp thuận đơn nghỉ phép cho ${escapeHTML(tenDoiTuong)} và tự động cập nhật ${don?.so_ngay_nghi || ''} ngày nghỉ vào bảng chấm công.`, async () => {
    const res = await window.api.nghiPhep.duyetDon(id);
    if (res.ok) {
      hienToast(`Đã duyệt đơn ${ma} thành công và đồng bộ ${res.soNgayDongBo} ngày vào bảng chấm công`, 'success');
      if (document.getElementById('nghi-phep-page') && !document.getElementById('nghi-phep-page').classList.contains('hidden')) {
        taiDanhSachDonNghi();
      }
    } else {
      hienToast(res.loi || 'Duyệt đơn thất bại', 'error');
    }
  });
}

// Từ chối đơn
async function hienModalTuChoiDon(id) {
  let don = duLieuNghiPhep?.rows?.find(r => r.id === id);
  if (!don) {
    try { don = await window.api.nghiPhep.layChiTiet(id); } catch(e) {}
  }
  const ma = don ? don.ma_don : `#${id}`;
  const tenCV = String(don?.ten_chuc_vu || '').toLowerCase();
  const isTP = tenCV.includes('trưởng phòng') || tenCV.includes('truong phong') || don?.tai_khoan_quyen === 'truongphong';
  const tenDoiTuong = isTP ? `Trưởng phòng ${don?.ho_ten || ''}` : (don?.ho_ten || '');

  const body = `
    <div class="form-group">
      ${tenDoiTuong ? `<div style="font-size:13px; color:var(--n-600); margin-bottom:12px">Bạn đang xử lý từ chối đơn của: <strong>${escapeHTML(tenDoiTuong)}</strong></div>` : ''}
      <label class="form-label required">Lý do từ chối đơn ${ma}</label>
      <textarea class="form-control" id="np-ly-do-tu-choi" rows="3" placeholder="Nhập lý do không duyệt đơn..." required></textarea>
    </div>
  `;

  hienModal(`Từ chối đơn xin nghỉ phép ${ma}`, body, `
    <button class="btn btn-secondary" onclick="dongModal()">Hủy</button>
    <button class="btn btn-danger" id="btn-submit-tu-choi">Xác nhận từ chối</button>
  `);

  document.getElementById('btn-submit-tu-choi').addEventListener('click', async () => {
    const lyDo = document.getElementById('np-ly-do-tu-choi').value.trim();
    if (!lyDo) return hienToast('Vui lòng nhập lý do từ chối', 'warning');

    const res = await window.api.nghiPhep.tuChoiDon(id, lyDo);
    if (res.ok) {
      hienToast(`Đã từ chối đơn nghỉ phép ${ma}`, 'info');
      dongModal();
      if (document.getElementById('nghi-phep-page') && !document.getElementById('nghi-phep-page').classList.contains('hidden')) {
        taiDanhSachDonNghi();
      }
    } else {
      hienToast(res.loi || 'Từ chối đơn thất bại', 'error');
    }
  });
}

// Hủy đơn
async function huyDonNghi(id) {
  let don = duLieuNghiPhep?.rows?.find(r => r.id === id);
  if (!don) {
    try { don = await window.api.nghiPhep.layChiTiet(id); } catch(e) {}
  }
  const ma = don ? don.ma_don : `#${id}`;

  hienXacNhan(`Hủy đơn nghỉ phép ${ma}?`, 'Hành động này sẽ hủy yêu cầu xin nghỉ phép.', async () => {
    const res = await window.api.nghiPhep.huyDon(id);
    if (res.ok) {
      hienToast(`Đã hủy đơn ${ma}`, 'info');
      taiDanhSachDonNghi();
    } else {
      hienToast(res.loi || 'Hủy đơn thất bại', 'error');
    }
  });
}

// Expose toàn cục
window.taiTrangNghiPhep = taiTrangNghiPhep;
window.xemChiTietDonNghi = xemChiTietDonNghi;
window.hienModalTaoDonNghi = hienModalTaoDonNghi;
window.duyetDonNghi = duyetDonNghi;
window.hienModalTuChoiDon = hienModalTuChoiDon;
window.huyDonNghi = huyDonNghi;
