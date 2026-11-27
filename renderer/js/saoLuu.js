/**
 * saoLuu.js - Giao diện Quản lý Sao lưu và Khôi phục Database
 * HRM - Module 10
 * Dành riêng cho Quản trị viên (Admin)
 */

let duLieuSaoLuu = [];
let caiDatLichSaoLuu = null;
let thongTinCongCuMySQL = null;
let dangXuLy = false;

async function taiTrangSaoLuu() {
  const container = document.getElementById('sao-luu-page');
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';

  if (quyen !== 'admin') {
    container.innerHTML = `
      <div class="card" style="border-radius:14px; border:1px solid var(--n-200)">
        <div class="empty-state" style="padding:48px 16px">
          <div class="empty-icon">🔒</div>
          <h3 style="font-weight:700; margin-top:8px">Truy cập bị từ chối</h3>
          <p style="color:var(--n-500)">Chức năng Quản trị Sao lưu & Phục hồi cơ sở dữ liệu chỉ dành riêng cho tài khoản Quản trị viên (Admin).</p>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <!-- Top KPI Cards -->
    <div class="kpi-stats-grid" id="sl-kpi-cards" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap:16px; margin-bottom:16px">
      <div class="kpi-stat-card blue" title="Tổng số bản sao lưu dữ liệu trong hệ thống">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Số bản sao lưu</div>
          <div class="kpi-stat-num" id="sl-kpi-tong" style="color:#0284c7">0</div>
          <div class="kpi-stat-sub">Tệp tin phục hồi .sql</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">💾</div>
      </div>

      <div class="kpi-stat-card green" title="Tổng dung lượng lưu trữ các tệp backup">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng dung lượng</div>
          <div class="kpi-stat-num" id="sl-kpi-size" style="color:#16a34a; font-size:20px">0 KB</div>
          <div class="kpi-stat-sub">Không gian lưu trữ đĩa</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">📦</div>
      </div>

      <div class="kpi-stat-card amber" title="Thời điểm sao lưu gần nhất">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Bản lưu gần nhất</div>
          <div class="kpi-stat-num" id="sl-kpi-recent" style="color:#d97706; font-size:15px; line-height:1.3; margin-top:4px">—</div>
          <div class="kpi-stat-sub" id="sl-kpi-recent-sub" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:180px">Chưa có bản lưu</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">⏱️</div>
      </div>

      <div class="kpi-stat-card purple" title="Lịch tự động sao lưu hàng ngày lúc 23:55">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tự động sao lưu</div>
          <div class="kpi-stat-num" id="sl-kpi-auto-status" style="color:#7c3aed; font-size:16px; margin-top:4px">Đang tải...</div>
          <div class="kpi-stat-sub" id="sl-kpi-auto-next">Lịch chạy dự kiến</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#f3e8ff; color:#7c3aed">⏰</div>
      </div>
    </div>

    <!-- Alert / Banner Công cụ MySQL -->
    <div id="sl-tool-banner" style="margin-bottom:16px"></div>

    <!-- Cấu hình Lịch Tự động Sao lưu Cuối ngày (Section XII) -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04); margin-bottom:16px; padding:18px 20px">
      <div class="flex-between" style="flex-wrap:wrap; gap:12px">
        <div>
          <div style="font-size:15px; font-weight:800; color:var(--n-900); display:flex; align-items:center; gap:8px">
            <span style="font-size:18px">⏰</span> Lịch Tự Động Sao Lưu Cuối Ngày (23:55 Hàng Ngày)
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:3px">
            Tự động kết xuất toàn bộ cơ sở dữ liệu mỗi ngày. Nếu máy tính tắt vào giờ hẹn, hệ thống sẽ tự động phát hiện và sao lưu bù khi ứng dụng mở lại.
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap">
          <label style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:13px; cursor:pointer">
            <input type="checkbox" id="sl-auto-toggle" style="width:16px; height:16px; accent-color:var(--primary); cursor:pointer">
            Kích hoạt tự động
          </label>

          <div style="display:flex; align-items:center; gap:6px">
            <span style="font-size:12px; font-weight:600; color:var(--n-600)">Giờ chạy:</span>
            <input type="time" id="sl-auto-time" value="23:55" class="toolbar-select" style="padding:4px 8px; height:34px; font-weight:700">
          </div>

          <button class="btn btn-primary" id="btn-luu-lich-auto" style="height:34px; padding:0 14px; font-size:12px; font-weight:700; border-radius:8px">
            💾 Lưu cấu hình
          </button>
        </div>
      </div>

      <div id="sl-auto-details" style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--n-200); font-size:12px; display:flex; gap:20px; flex-wrap:wrap; color:var(--n-600)">
        <div>Lần chạy gần nhất: <strong id="sl-detail-last-run" style="color:var(--n-800)">—</strong></div>
        <div>Kết quả: <strong id="sl-detail-last-status" style="color:var(--n-800)">—</strong></div>
        <div>Lần chạy tiếp theo: <strong id="sl-detail-next-run" style="color:#0284c7">—</strong></div>
      </div>
    </div>

    <!-- Main Card: Danh sách & Thao tác sao lưu -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">🛡️</div>
            Trung tâm An toàn & Phục hồi Dữ liệu Hệ thống
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px">
            Thư mục lưu trữ: <code id="sl-dir-path" style="background:#f1f5f9; padding:2px 6px; border-radius:4px; font-size:11.5px; color:#0f172a; word-break:break-all">Đang tải...</code>
          </div>
        </div>
        <div class="flex gap-8">
          <button class="btn btn-secondary" id="btn-mo-thu-muc" style="border-radius:10px; font-weight:700; height:38px" title="Mở thư mục chứa các tệp sao lưu trong Windows Explorer">
            <span>📁</span> Mở thư mục
          </button>
          <button class="btn btn-secondary" id="btn-lam-moi-sao-luu" style="border-radius:10px; font-weight:700; height:38px" title="Làm mới danh sách">
            <span>🔄</span> Làm mới
          </button>
          <button class="btn btn-primary" id="btn-tao-ban-sao-luu" style="border-radius:10px; font-weight:700; height:38px" title="Sao lưu toàn bộ cơ sở dữ liệu ngay lập tức">
            <span>💾</span> Sao lưu ngay
          </button>
        </div>
      </div>

      <!-- Table Wrap -->
      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:auto">
        <table class="data-table" style="width:100%; min-width:980px; table-layout:fixed">
          <thead>
            <tr>
              <th style="width:40px; text-align:center">STT</th>
              <th style="width:23%; text-align:left">Tên tệp sao lưu (.sql)</th>
              <th style="width:14%; text-align:center">Loại sao lưu</th>
              <th style="width:10%; text-align:center">Dung lượng</th>
              <th style="width:15%; text-align:left">Thời điểm tạo</th>
              <th style="width:18%; text-align:left">Mã băm SHA-256</th>
              <th style="width:185px; text-align:center">Thao tác an toàn</th>
            </tr>
          </thead>
          <tbody id="sao-luu-tbody">
            <tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer flex-between mt-16">
        <div class="text-muted" id="sl-summary" style="font-size:12.5px; font-weight:500">Đang tải...</div>
      </div>
    </div>
  `;

  // Gắn sự kiện
  document.getElementById('btn-tao-ban-sao-luu')?.addEventListener('click', thucHienSaoLuuClient);
  document.getElementById('btn-lam-moi-sao-luu')?.addEventListener('click', () => {
    taiDanhSachBanSaoLuu();
    taiCaiDatLich();
  });
  document.getElementById('btn-mo-thu-muc')?.addEventListener('click', moThuMucSaoLuu);
  document.getElementById('btn-luu-lich-auto')?.addEventListener('click', luuCaiDatLich);

  // Tải dữ liệu ban đầu
  await kiemTraCongCuHeThong();
  await taiCaiDatLich();
  await taiDanhSachBanSaoLuu();
}

/**
 * Kiểm tra trạng thái công cụ MySQL (mysqldump / mysql)
 */
async function kiemTraCongCuHeThong() {
  const banner = document.getElementById('sl-tool-banner');
  if (!banner) return;

  try {
    const res = await window.api.saoLuu.kiemTraCongCu();
    thongTinCongCuMySQL = res;

    if (res.ok) {
      banner.innerHTML = `
        <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:10px 14px; font-size:12px; color:#15803d; display:flex; align-items:center; justify-content:space-between">
          <div style="display:flex; align-items:center; gap:8px">
            <span style="font-size:16px">✅</span>
            <span><strong>Công cụ MySQL sẵn sàng:</strong> ${escapeHTML(res.version || 'mysqldump/mysql')} (${escapeHTML(res.thuMuc || 'PATH')})</span>
          </div>
          <span class="badge badge-success no-dot" style="font-weight:700">Đã kết nối</span>
        </div>
      `;
    } else {
      banner.innerHTML = `
        <div style="background:#fef2f2; border:1px solid #fecdd3; border-radius:10px; padding:12px 16px; font-size:12.5px; color:#b91c1c">
          <div style="display:flex; align-items:center; gap:8px; font-weight:700; margin-bottom:4px">
            <span style="font-size:16px">⚠️</span> Không tìm thấy công cụ mysqldump.exe hoặc mysql.exe!
          </div>
          <div style="color:#7f1d1d; font-size:12px; line-height:1.5">
            ${escapeHTML(res.loai || 'Hệ thống không tìm thấy công cụ sao lưu trong XAMPP hoặc PATH.')}
            <br>Vui lòng đảm bảo XAMPP MySQL đã được cài đặt tại <code>C:\\xampp\\mysql\\bin</code> hoặc <code>D:\\xampp\\mysql\\bin</code>, hoặc bổ sung thư mục bin vào biến môi trường PATH.
          </div>
        </div>
      `;
    }
  } catch (e) {
    banner.innerHTML = '';
  }
}

/**
 * Tải cấu hình tự động sao lưu cuối ngày
 */
async function taiCaiDatLich() {
  try {
    const res = await window.api.saoLuu.layCaiDatLich();
    if (!res.ok) return;

    caiDatLichSaoLuu = res.caiDat;
    const cd = res.caiDat;

    const toggle = document.getElementById('sl-auto-toggle');
    const timeInput = document.getElementById('sl-auto-time');
    const kpiStatus = document.getElementById('sl-kpi-auto-status');
    const kpiNext = document.getElementById('sl-kpi-auto-next');

    const detailLastRun = document.getElementById('sl-detail-last-run');
    const detailLastStatus = document.getElementById('sl-detail-last-status');
    const detailNextRun = document.getElementById('sl-detail-next-run');

    if (toggle) toggle.checked = cd.tuDongSaoLuu;
    if (timeInput) timeInput.value = cd.gioSaoLuu || '23:55';

    if (kpiStatus) {
      kpiStatus.innerHTML = cd.tuDongSaoLuu 
        ? `<span style="color:#16a34a">🟢 BẬT (${cd.gioSaoLuu})</span>` 
        : `<span style="color:#dc2626">🔴 ĐANG TẮT</span>`;
    }

    if (kpiNext) {
      kpiNext.textContent = cd.tuDongSaoLuu && cd.thoiGianChayTiepTheo
        ? `Lần chạy: ${window.dinhDangNgayGio(cd.thoiGianChayTiepTheo)}`
        : 'Tự động sao lưu đang tắt';
    }

    if (detailLastRun) {
      detailLastRun.textContent = cd.lanChayCuoi ? window.dinhDangNgayGio(cd.lanChayCuoi) : 'Chưa chạy lần nào';
    }
    if (detailLastStatus) {
      if (!cd.lanChayCuoi) {
        detailLastStatus.textContent = '—';
      } else if (cd.trangThaiLanCuoi === 'THANH_CONG') {
        detailLastStatus.innerHTML = '<span class="badge badge-success no-dot">Thành công</span>';
      } else {
        detailLastStatus.innerHTML = `<span class="badge badge-danger no-dot" title="${escapeHTML(cd.loiLanCuoi || '')}">Thất bại</span>`;
      }
    }
    if (detailNextRun) {
      detailNextRun.textContent = cd.tuDongSaoLuu && cd.thoiGianChayTiepTheo
        ? window.dinhDangNgayGio(cd.thoiGianChayTiepTheo)
        : 'Không kích hoạt';
    }

  } catch (e) {
    console.warn('[SAO_LUU] Loi tai cau hinh lich:', e);
  }
}

/**
 * Lưu cấu hình tự động sao lưu
 */
async function luuCaiDatLich() {
  const toggle = document.getElementById('sl-auto-toggle');
  const timeInput = document.getElementById('sl-auto-time');
  const btn = document.getElementById('btn-luu-lich-auto');

  const tuDong = toggle ? toggle.checked : true;
  const gio = timeInput ? timeInput.value : '23:55';

  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Đang lưu...';
  }

  try {
    const res = await window.api.saoLuu.capNhatCaiDatLich({ tuDongSaoLuu: tuDong, gioSaoLuu: gio });
    if (res.ok) {
      hienToast('Đã lưu cấu hình tự động sao lưu thành công!', 'success');
      await taiCaiDatLich();
    } else {
      hienToast(res.loi || 'Không thể lưu cấu hình', 'error');
    }
  } catch (e) {
    hienToast('Lỗi: ' + e.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '💾 Lưu cấu hình';
    }
  }
}

/**
 * Tải danh sách bản sao lưu từ backend
 */
async function taiDanhSachBanSaoLuu() {
  const tbody = document.getElementById('sao-luu-tbody');
  const summary = document.getElementById('sl-summary');
  const dirPathEl = document.getElementById('sl-dir-path');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const res = await window.api.saoLuu.layDanhSach();
    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">❌</div><p>${res.loi}</p></div></td></tr>`;
      return;
    }

    duLieuSaoLuu = res.danhSach || [];
    if (dirPathEl && res.thuMucBackup) {
      dirPathEl.textContent = res.thuMucBackup;
      dirPathEl.title = res.thuMucBackup;
    }

    // Cập nhật KPI
    const tong = duLieuSaoLuu.length;
    let tongBytes = 0;
    duLieuSaoLuu.forEach(b => {
      tongBytes += (b.dungLuongBytes || 0);
    });

    const elTong = document.getElementById('sl-kpi-tong');
    const elSize = document.getElementById('sl-kpi-size');
    const elRecent = document.getElementById('sl-kpi-recent');
    const elRecentSub = document.getElementById('sl-kpi-recent-sub');

    if (elTong) elTong.textContent = tong;
    if (elSize) {
      elSize.textContent = tongBytes >= 1024 * 1024 
        ? (tongBytes / (1024 * 1024)).toFixed(2) + ' MB' 
        : (tongBytes / 1024).toFixed(1) + ' KB';
    }
    if (elRecent && duLieuSaoLuu.length > 0) {
      elRecent.textContent = window.dinhDangNgayGio(duLieuSaoLuu[0].ngayTao);
      if (elRecentSub) {
        elRecentSub.textContent = duLieuSaoLuu[0].tenTep;
        elRecentSub.title = duLieuSaoLuu[0].tenTep;
      }
    }

    if (summary) {
      summary.textContent = `Tổng cộng ${tong} bản sao lưu an toàn trong thư mục hệ thống`;
    }

    if (duLieuSaoLuu.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="7">
          <div class="empty-state" style="padding:40px 16px">
            <div class="empty-icon">💾</div>
            <h3 style="font-weight:700">Chưa có bản sao lưu nào</h3>
            <p style="color:var(--n-500); margin-top:4px">Bấm nút "Sao lưu ngay" phía trên để sao lưu toàn bộ dữ liệu lần đầu tiên.</p>
          </div>
        </td></tr>
      `;
      return;
    }

    tbody.innerHTML = duLieuSaoLuu.map((bk, idx) => {
      // Phân loại badge
      let loaiBadge = '<span class="badge badge-info no-dot" style="font-weight:700">Thủ công</span>';
      if (bk.loaiBackup === 'SCHEDULED' || bk.tenTep.includes('_scheduled_')) {
        loaiBadge = '<span class="badge badge-purple no-dot" style="font-weight:700">⏰ Tự động 23:55</span>';
      } else if (bk.loaiBackup === 'PRE_RESTORE' || bk.tenTep.startsWith('safety_backup_')) {
        loaiBadge = '<span class="badge badge-warning no-dot" style="font-weight:700" title="Bản dự phòng tạo tự động trước khi phục hồi">🛡️ Dự phòng an toàn</span>';
      }

      if (bk.isBanGanNhatKhongLoi) {
        loaiBadge += '<div style="margin-top:4px"><span class="badge badge-success no-dot" style="font-weight:700; background:#dcfce7; color:#15803d; border:1px solid #86efac" title="Bản sao lưu toàn vẹn gần nhất của hệ thống - Được bảo vệ an toàn">🔒 Bản gần nhất</span></div>';
      }

      // Checksum display
      const shortHash = bk.checksum ? bk.checksum.slice(0, 12) + '...' : '—';
      const fullHash = bk.checksum || 'Chưa tính';

      return `
        <tr>
          <td style="text-align:center; color:var(--n-400); font-weight:600">${idx + 1}</td>
          <td>
            <div style="font-weight:700; color:var(--n-900); font-size:12.5px; font-family:monospace; display:flex; align-items:center; gap:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap" title="${window.escapeHTML(bk.tenTep)}">
              <span>📄</span>
              <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${window.escapeHTML(bk.tenTep)}</span>
            </div>
          </td>
          <td style="text-align:center">${loaiBadge}</td>
          <td style="text-align:center">
            <span style="display:inline-block; padding:2px 7px; border-radius:6px; font-size:11px; font-weight:700; background:#f0fdf4; color:#15803d; border:1px solid #bbf7d0">
              ${bk.dungLuongKB}
            </span>
          </td>
          <td style="font-size:12px; color:var(--n-600); white-space:nowrap">
            ${window.dinhDangNgayGio(bk.ngayTao)}
          </td>
          <td>
            <div style="display:flex; align-items:center; gap:4px">
              <code style="font-size:11px; color:#475569; background:#f1f5f9; padding:2px 5px; border-radius:4px" title="SHA-256: ${window.escapeHTML(fullHash)}">${window.escapeHTML(shortHash)}</code>
              ${bk.checksum ? `
                <button onclick="window.saoChepChecksum('${window.escapeHTML(bk.checksum)}')" style="border:none; background:none; cursor:pointer; font-size:12px; padding:2px" title="Sao chép toàn bộ mã SHA-256">
                  📋
                </button>
              ` : ''}
            </div>
          </td>
          <td style="text-align:center; padding:6px 2px">
            <div class="table-actions" style="justify-content:center; gap:4px">
              <button class="btn-action-table renew" onclick="window.khoiPhucTuTep('${window.escapeHTML(bk.tenTep)}')" title="Phục hồi cơ sở dữ liệu từ tệp này" ${dangXuLy ? 'disabled' : ''}>
                🔄 Phục hồi
              </button>
              ${bk.isBanGanNhatKhongLoi ? `
                <button class="btn-action-table terminate" style="opacity:0.4; cursor:not-allowed" onclick="window.hienToast('Không thể xóa bản sao lưu gần nhất không bị lỗi để đảm bảo an toàn hệ thống!', 'warning')" title="Bản sao lưu gần nhất không bị lỗi đang được hệ thống bảo vệ, không thể xóa">
                  🔒
                </button>
              ` : `
                <button class="btn-action-table terminate" onclick="window.xoaTepSaoLuu('${window.escapeHTML(bk.tenTep)}')" title="Xóa tệp sao lưu này" ${dangXuLy ? 'disabled' : ''}>
                  🗑️
                </button>
              `}
            </div>
          </td>
        </tr>
      `;
    }).join('');

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

/**
 * Thực hiện sao lưu thủ công từ giao diện
 */
async function thucHienSaoLuuClient() {
  if (dangXuLy) return;
  const btn = document.getElementById('btn-tao-ban-sao-luu');

  dangXuLy = true;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>⏳</span> Đang sao lưu...';
  }

  window.hienToast('Hệ thống đang tiến hành sao lưu toàn bộ cơ sở dữ liệu...', 'info');

  try {
    const res = await window.api.saoLuu.thucHienSaoLuu();
    if (res.ok) {
      window.hienToast(`Sao lưu thành công tệp ${res.tenTep} (${res.dungLuongKB})`, 'success');
      await taiDanhSachBanSaoLuu();
    } else {
      window.hienToast(res.loi || 'Sao lưu thất bại', 'error');
    }
  } catch (e) {
    window.hienToast('Lỗi sao lưu: ' + e.message, 'error');
  } finally {
    dangXuLy = false;
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>💾</span> Sao lưu ngay';
    }
  }
}

/**
 * Phục hồi dữ liệu an toàn với cảnh báo bắt buộc
 */
function khoiPhucTuTep(tenTep) {
  if (dangXuLy) {
    window.hienToast('Đang có một tác vụ khác đang chạy, vui lòng đợi!', 'warning');
    return;
  }

  // Bước 1: Hộp thoại cảnh báo bắt buộc theo yêu cầu đặc tả Section IV
  window.xacNhan(
    `CẢNH BÁO NGUY HIỂM: Phục hồi cơ sở dữ liệu từ "${tenTep}"?`,
    `Phục hồi dữ liệu có thể ghi đè dữ liệu nhân sự hiện tại. Hệ thống sẽ tự động sao lưu trạng thái hiện tại (bản PRE_RESTORE) trước khi tiếp tục. Bạn có chắc chắn muốn thực hiện không?`,
    async () => {
      dangXuLy = true;
      khoaTatCaNutThaoTac(true);

      window.hienToast('Đang tạo bản sao lưu an toàn (PRE_RESTORE) và phục hồi dữ liệu...', 'info');

      try {
        const res = await window.api.saoLuu.thucHienKhoiPhuc(tenTep);
        if (res.ok) {
          window.hienToast(res.thongBao || 'Khôi phục cơ sở dữ liệu thành công!', 'success');
          await taiDanhSachBanSaoLuu();
        } else {
          // Hiển thị thông báo chi tiết
          window.moModal(
            'Kết quả Phục hồi Dữ liệu',
            `
              <div style="line-height:1.6; font-size:13px; color:var(--danger)">
                <div style="font-weight:700; margin-bottom:8px">❌ QUÁ TRÌNH PHỤC HỒI GẶP LỖI</div>
                <div style="background:#fee2e2; padding:12px; border-radius:8px; white-space:pre-wrap; margin-bottom:12px">${window.escapeHTML(res.loi || 'Lỗi không xác định')}</div>
                ${res.rollback ? '<div style="color:#15803d; font-weight:700">✓ Hệ thống đã tự động hoàn tác về bản sao lưu an toàn trước đó. Dữ liệu nhân sự được bảo toàn nguyên vẹn.</div>' : ''}
              </div>
            `,
            '<button class="btn btn-secondary" onclick="window.dongModal()">Đóng</button>'
          );
          await taiDanhSachBanSaoLuu();
        }
      } catch (e) {
        window.hienToast('Lỗi nghiêm trọng khi khôi phục: ' + e.message, 'error');
      } finally {
        dangXuLy = false;
        khoaTatCaNutThaoTac(false);
      }
    },
    'danger'
  );
}

/**
 * Xóa bản sao lưu (kèm kiểm tra ràng buộc không được xóa bản gần nhất không bị lỗi)
 */
function xoaTepSaoLuu(tenTep) {
  if (dangXuLy) return;

  // Kiểm tra ràng buộc phía client: Bản gần nhất không bị lỗi
  const banHienTai = duLieuSaoLuu.find(b => b.tenTep === tenTep);
  if (banHienTai && banHienTai.isBanGanNhatKhongLoi) {
    window.hienToast(`Bản sao lưu "${tenTep}" là bản gần nhất không bị lỗi và đang được hệ thống bảo vệ an toàn. Bạn không thể xóa bản sao lưu này!`, 'warning');
    return;
  }

  window.xacNhan(
    `Xác nhận xóa bản sao lưu "${tenTep}"?`,
    `Tệp sao lưu này sẽ bị xóa vĩnh viễn khỏi đĩa cứng. Lưu ý: Bản sao lưu gần nhất không bị lỗi và các bản sao lưu an toàn (PRE_RESTORE) trong vòng 24 giờ qua được hệ thống bảo vệ và không thể xóa. Bạn có chắc chắn muốn xóa?`,
    async () => {
      try {
        const res = await window.api.saoLuu.xoaBanSaoLuu(tenTep);
        if (res.ok) {
          window.hienToast(res.thongBao || 'Đã xóa bản sao lưu thành công', 'info');
          await taiDanhSachBanSaoLuu();
        } else {
          window.hienToast(res.loi || 'Không thể xóa bản sao lưu', 'error');
        }
      } catch (e) {
        window.hienToast('Lỗi xóa tệp: ' + e.message, 'error');
      }
    },
    'danger'
  );
}

/**
 * Mở thư mục backups trong Windows Explorer
 */
async function moThuMucSaoLuu() {
  try {
    const res = await window.api.saoLuu.moThuMucChua();
    if (!res.ok) {
      hienToast(res.loi || 'Không thể mở thư mục sao lưu', 'error');
    }
  } catch (e) {
    hienToast('Lỗi: ' + e.message, 'error');
  }
}

/**
 * Sao chép mã SHA-256 vào clipboard
 */
function saoChepChecksum(hash) {
  if (!hash) return;
  navigator.clipboard.writeText(hash).then(() => {
    hienToast('Đã sao chép mã SHA-256 vào bộ nhớ tạm!', 'success');
  }).catch(() => {
    prompt('Mã SHA-256 của tệp sao lưu:', hash);
  });
}

/**
 * Khóa/mở khóa tất cả nút thao tác khi đang thực thi
 */
function khoaTatCaNutThaoTac(khoa = true) {
  const nutThem = document.getElementById('btn-tao-ban-sao-luu');
  const nutLamMoi = document.getElementById('btn-lam-moi-sao-luu');
  const nutMo = document.getElementById('btn-mo-thu-muc');
  const nutLuuLich = document.getElementById('btn-luu-lich-auto');

  if (nutThem) nutThem.disabled = khoa;
  if (nutLamMoi) nutLamMoi.disabled = khoa;
  if (nutMo) nutMo.disabled = khoa;
  if (nutLuuLich) nutLuuLich.disabled = khoa;

  const buttons = document.querySelectorAll('.table-actions button');
  buttons.forEach(b => { b.disabled = khoa; });
}

// Expose toàn cục cho renderer
window.taiTrangSaoLuu = taiTrangSaoLuu;
window.khoiPhucTuTep  = khoiPhucTuTep;
window.xoaTepSaoLuu   = xoaTepSaoLuu;
window.saoChepChecksum = saoChepChecksum;
