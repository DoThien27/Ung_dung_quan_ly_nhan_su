/**
 * hopDong.js - Giao diện Quản lý Hợp đồng lao động
 * - Xem danh sách hợp đồng (lọc theo loại, trạng thái: đang hiệu lực, sắp hết hạn 30 ngày, hết hạn, đã chấm dứt)
 * - Thêm mới hợp đồng, sửa hợp đồng
 * - Gia hạn hợp đồng (lưu lịch sử)
 * - Chấm dứt hợp đồng
 * - Tải đính kèm file hợp đồng (PDF, Word, ảnh)
 */

let boLocHopDong = {
  tuKhoa: '',
  phongBanId: '',
  loaiHopDong: '',
  trangThai: '',
  nhanVienId: '',
  page: 1,
  pageSize: 10
};

let duLieuHopDong = null;
let nhanVienDangLocHopDong = null;

function loaiHDBadgeHTML(loai) {
  const map = {
    thuViec: { text: 'Thử việc', bg: '#fff7ed', color: '#ea580c', border: '#ffedd5' },
    xacDinhThoiHan: { text: 'Có thời hạn', bg: '#eff6ff', color: '#0284c7', border: '#bfdbfe' },
    khongXacDinhThoiHan: { text: 'Không thời hạn', bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' },
    thucTap: { text: 'Thực tập', bg: '#f5f3ff', color: '#7c3aed', border: '#ddd6fe' }
  };
  const b = map[loai] || { text: loai || 'Khác', bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
  return `<span style="display:inline-block; padding:3px 10px; border-radius:20px; font-size:11.5px; font-weight:600; background:${b.bg}; color:${b.color}; border:1px solid ${b.border}; white-space:nowrap">${b.text}</span>`;
}

function trangThaiHDBadgeHTML(stt) {
  const map = {
    dangHieuLuc: { text: 'Đang hiệu lực', bg: '#dcfce7', color: '#15803d', dot: '#16a34a' },
    sapHetHan: { text: 'Sắp hết hạn', bg: '#fef3c7', color: '#b45309', dot: '#d97706' },
    hetHan: { text: 'Đã hết hạn', bg: '#fee2e2', color: '#b91c1c', dot: '#dc2626' },
    chuaHieuLuc: { text: 'Chưa hiệu lực', bg: '#f1f5f9', color: '#475569', dot: '#94a3b8' },
    daChamDut: { text: 'Đã chấm dứt', bg: '#f1f5f9', color: '#64748b', dot: '#64748b' }
  };
  const b = map[stt] || { text: stt, bg: '#f1f5f9', color: '#475569', dot: '#94a3b8' };
  return `
    <span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:20px; font-size:11px; font-weight:700; background:${b.bg}; color:${b.color}; white-space:nowrap">
      <span style="width:6px; height:6px; border-radius:50%; background:${b.dot}; flex-shrink:0"></span>
      ${b.text}
    </span>
  `;
}

function locTheoCardHopDong(trangThai) {
  const sel = document.getElementById('hd-filter-tt');
  if (sel) sel.value = trangThai;
  boLocHopDong.trangThai = trangThai;
  boLocHopDong.page = 1;
  taiDanhSachHopDong();
}

let dangHienThiChiTietHopDongTrang = false;
let idNhanVienDangXemChiTietTrang = null;

function taoHTMLChiTietHopDong(hd) {
  const loaiHDText = {
    thuViec: 'Hợp đồng thử việc',
    xacDinhThoiHan: 'Hợp đồng có xác định thời hạn',
    khongXacDinhThoiHan: 'Hợp đồng không xác định thời hạn',
    thucTap: 'Hợp đồng thực tập / đào tạo'
  };

  // Chuỗi giải thích thời hạn còn lại
  let thoiHanConLaiHTML = '';
  if (hd.trang_thai_tinh === 'daChamDut') {
    thoiHanConLaiHTML = `<span style="color:#64748b; font-weight:600">Đã chấm dứt hiệu lực</span>`;
  } else if (hd.trang_thai_tinh === 'hetHan') {
    thoiHanConLaiHTML = `<span style="color:#dc2626; font-weight:700">Đã hết hạn từ ngày ${dinhDangNgay(hd.ngay_het_han)}</span>`;
  } else if (hd.trang_thai_tinh === 'sapHetHan') {
    thoiHanConLaiHTML = `<span style="color:#d97706; font-weight:700">⚠️ Sắp hết hạn: Còn ${hd.so_ngay_con_lai} ngày</span>`;
  } else if (hd.trang_thai_tinh === 'chuaHieuLuc') {
    thoiHanConLaiHTML = `<span style="color:#475569; font-weight:600">Chưa đến ngày hiệu lực (${dinhDangNgay(hd.ngay_hieu_luc)})</span>`;
  } else {
    if (hd.ngay_het_han) {
      thoiHanConLaiHTML = `<span style="color:#16a34a; font-weight:600">Còn ${hd.so_ngay_con_lai} ngày hiệu lực</span>`;
    } else {
      thoiHanConLaiHTML = `<span style="color:#16a34a; font-weight:600">Hiệu lực vô thời hạn</span>`;
    }
  }

  let lichSuHTML = '';
  if (hd.lichSu && hd.lichSu.length > 0) {
    lichSuHTML = `
      <div class="hd-section-card" style="margin-top:14px">
        <div class="hd-section-header">
          <span>📜</span> Lịch sử gia hạn &amp; biến động hợp đồng (${hd.lichSu.length} lượt)
        </div>
        <div style="display:flex; flex-direction:column; gap:8px">
          ${hd.lichSu.map(ls => {
            let badgeThaoTac = '<span class="badge badge-info">Cập nhật</span>';
            if (ls.loai_thao_tac === 'GIA_HAN') badgeThaoTac = '<span class="badge badge-warning" style="background:#fef3c7; color:#b45309">Gia hạn</span>';
            else if (ls.loai_thao_tac === 'CHAM_DUT') badgeThaoTac = '<span class="badge badge-danger" style="background:#fee2e2; color:#b91c1c">Chấm dứt</span>';
            else if (ls.loai_thao_tac === 'TAO_MOI') badgeThaoTac = '<span class="badge badge-success" style="background:#dcfce7; color:#15803d">Ký mới</span>';

            return `
              <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; display:flex; justify-content:space-between; align-items:flex-start; gap:12px; font-size:12.5px">
                <div style="flex:1">
                  <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px">
                    ${badgeThaoTac}
                    <strong style="color:#1e293b">${escapeHTML(ls.noi_dung || 'Biến động hợp đồng')}</strong>
                  </div>
                  <div style="color:#64748b; font-size:12px">
                    ${ls.ngay_het_han_moi ? `<span>Hạn mới: <strong>${dinhDangNgay(ls.ngay_het_han_moi)}</strong> · </span>` : ''}
                    ${ls.luong_moi ? `<span>Lương mới: <strong>${dinhDangTien(ls.luong_moi)}</strong> · </span>` : ''}
                    <span>Thực hiện bởi: <em>${escapeHTML(ls.nguoi_thuc_hien || 'Admin')}</em></span>
                  </div>
                </div>
                <div style="color:#94a3b8; font-size:11.5px; white-space:nowrap">
                  ${dinhDangNgayGio(ls.ngay_tao)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  return `
    <div class="hd-detail-wrap">
      <!-- ── Hero Banner ── -->
      <div class="hd-hero-banner">
        <div class="hd-hero-left">
          <div class="hd-hero-icon">📑</div>
          <div>
            <div class="hd-hero-title">
              <span>${escapeHTML(hd.so_hop_dong)}</span>
              <span style="font-size:12px; font-weight:700; padding:2px 8px; border-radius:12px; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd">Mã: ${escapeHTML(hd.ma_hop_dong || 'HD' + hd.id)}</span>
            </div>
            <div class="hd-hero-sub">
              <span>Loại: <strong>${loaiHDText[hd.loai_hop_dong] || hd.loai_hop_dong}</strong></span>
              <span>•</span>
              <span>${thoiHanConLaiHTML}</span>
            </div>
          </div>
        </div>
        <div class="hd-hero-right">
          ${trangThaiHDBadgeHTML(hd.trang_thai_tinh)}
          <span style="font-size:11px; color:#64748b">Ngày lập: ${dinhDangNgay(hd.ngay_tao)}</span>
        </div>
      </div>

      <!-- ── 2 Cards: Nhân sự & Điều khoản ── -->
      <div class="hd-grid-cards">
        <!-- Khối 1: Thông tin nhân sự sở hữu -->
        <div class="hd-section-card">
          <div class="hd-section-header">
            <span>👤</span> Thông tin nhân sự sở hữu hợp đồng
          </div>
          <div class="hd-info-list">
            <div class="hd-info-item full-width">
              <span class="hd-info-label">Họ và tên nhân viên</span>
              <span class="hd-info-value" style="font-size:14px; color:#0f172a">${escapeHTML(hd.ho_ten)} (${escapeHTML(hd.ma_nhan_vien)})</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Phòng ban / Đơn vị</span>
              <span class="hd-info-value">${escapeHTML(hd.ten_phong_ban || '—')}</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Số CCCD / CMND</span>
              <span class="hd-info-value" style="font-family:monospace">${escapeHTML(hd.so_cccd || '—')}</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Số điện thoại</span>
              <span class="hd-info-value">${escapeHTML(hd.so_dien_thoai || '—')}</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Email công tác</span>
              <span class="hd-info-value">${escapeHTML(hd.email || '—')}</span>
            </div>
          </div>
        </div>

        <!-- Khối 2: Điều khoản & Quyền lợi hợp đồng -->
        <div class="hd-section-card">
          <div class="hd-section-header">
            <span>⚖️</span> Điều khoản &amp; Quyền lợi hợp đồng
          </div>
          <div class="hd-info-list">
            <div class="hd-info-item full-width">
              <span class="hd-info-label">Chức danh ký kết hợp đồng</span>
              <span class="hd-info-value" style="color:var(--accent); font-weight:700">
                ${escapeHTML(hd.ten_chuc_vu || 'Theo chức vụ hồ sơ')}
              </span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Ngày ký hợp đồng</span>
              <span class="hd-info-value">${hd.ngay_ky ? dinhDangNgay(hd.ngay_ky) : '—'}</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Mức lương thỏa thuận</span>
              <span class="hd-info-value" style="font-size:15px; font-weight:800; color:#0f766e">
                ${dinhDangTien(hd.luong_thoa_thuan)}
              </span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Ngày bắt đầu hiệu lực</span>
              <span class="hd-info-value">${dinhDangNgay(hd.ngay_hieu_luc)}</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label">Ngày hết hạn hợp đồng</span>
              <span class="hd-info-value">${hd.ngay_het_han ? dinhDangNgay(hd.ngay_het_han) : '<span style="color:#16a34a; font-weight:700">Không thời hạn</span>'}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ── Khối 3: Tệp scan đính kèm & Ghi chú bổ sung ── -->
      <div class="hd-section-card">
        <div class="hd-section-header">
          <span>📎</span> Tệp văn bản scan đính kèm &amp; Điều khoản bổ sung
        </div>
        <div style="display:flex; flex-direction:column; gap:12px">
          <div>
            <div class="hd-info-label" style="margin-bottom:6px">Tệp văn bản scan hợp đồng</div>
            ${hd.tep_dinh_kem ? `
              <div class="hd-file-preview-box">
                <div class="hd-file-name-wrap">
                  <span style="font-size:20px">📄</span>
                  <span title="${escapeHTML(hd.tep_dinh_kem)}">${escapeHTML(hd.tep_dinh_kem)}</span>
                </div>
                <button class="btn btn-primary btn-sm" style="display:inline-flex; align-items:center; gap:6px; font-size:12px; padding:6px 14px; font-weight:600" onclick="moTepHopDong('${escapeHTML(hd.tep_dinh_kem)}')">
                  👁️ Mở xem tệp scan ↗
                </button>
              </div>
            ` : `
              <div style="padding:10px 14px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; color:#64748b; font-size:12.5px">
                ⚪ Hợp đồng này chưa có tệp văn bản scan đính kèm.
              </div>
            `}
          </div>

          ${hd.ghi_chu ? `
            <div>
              <div class="hd-info-label" style="margin-bottom:4px">Ghi chú điều khoản bổ sung</div>
              <div style="padding:10px 14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; font-size:13px; color:#334155; line-height:1.6">
                ${escapeHTML(hd.ghi_chu)}
              </div>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- ── Khối 4 (nếu có chấm dứt) ── -->
      ${hd.trang_thai_tinh === 'daChamDut' || hd.ly_do_cham_dut ? `
        <div class="hd-section-card" style="border-color:#fca5a5; background:#fff5f5">
          <div class="hd-section-header" style="color:#b91c1c; border-bottom-color:#fecaca">
            <span>🛑</span> Thông tin chấm dứt hiệu lực hợp đồng
          </div>
          <div class="hd-info-list">
            <div class="hd-info-item">
              <span class="hd-info-label" style="color:#991b1b">Ngày chấm dứt</span>
              <span class="hd-info-value" style="color:#b91c1c">${dinhDangNgay(hd.ngay_cham_dut)}</span>
            </div>
            <div class="hd-info-item">
              <span class="hd-info-label" style="color:#991b1b">Lý do chấm dứt</span>
              <span class="hd-info-value" style="color:#b91c1c">${escapeHTML(hd.ly_do_cham_dut || '—')}</span>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- ── Khối 5: Lịch sử gia hạn & biến động ── -->
      ${lichSuHTML}
    </div>
  `;
}

function renderGiaoDienChiTietHopDongTrang(container, hd, options = {}) {
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const canManage = ['admin', 'truongphong'].includes(quyen);
  const isHetHanOrSap = ['sapHetHan', 'hetHan'].includes(hd.trang_thai_tinh) && hd.trang_thai_tinh !== 'daChamDut';

  const bodyContent = taoHTMLChiTietHopDong(hd);

  container.innerHTML = `
    <div class="card hd-main-card" style="padding: 24px; max-width: 1050px; margin: 0 auto;">
      <!-- Header điều hướng trên trang -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 14px; border-bottom: 1px solid #e2e8f0; flex-wrap: wrap; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          ${options.coNutQuayLai ? `
            <button class="btn btn-sm btn-secondary" onclick="taiTrangHopDong({ boLocMacDinh: true })" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 700;">
              <span>←</span> Danh sách hợp đồng
            </button>
          ` : ''}
          <div>
            <h2 style="font-size: 18px; font-weight: 800; color: #0f172a; margin: 0; display: flex; align-items: center; gap: 8px;">
              <span>📑</span> ${options.isNhanVien ? 'HỢP ĐỒNG LAO ĐỘNG CỦA BẠN' : 'CHI TIẾT HỢP ĐỒNG LAO ĐỘNG'}
            </h2>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
              ${options.isNhanVien ? 'Toàn bộ thông tin pháp lý, quyền lợi mức lương và thời hạn hợp đồng của bạn' : `Hồ sơ hợp đồng của nhân sự ${escapeHTML(hd.ho_ten)} (${escapeHTML(hd.ma_nhan_vien)})`}
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          ${hd.tep_dinh_kem ? `
            <button class="btn btn-sm btn-primary" onclick="moTepHopDong('${escapeHTML(hd.tep_dinh_kem)}')" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 600;">
              <span>📎</span> Mở tệp scan ↗
            </button>
          ` : ''}
          ${canManage ? `
            ${hd.trang_thai_tinh !== 'daChamDut' && hd.trang_thai !== 'daChamDut' ? `
              <button class="btn btn-sm btn-outline" onclick="hienModalSuaHopDong(${hd.id})" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 600;">
                <span>✏️</span> Chỉnh sửa
              </button>
            ` : ''}
            ${isHetHanOrSap ? `
              <button class="btn btn-sm btn-warning" onclick="hienModalGiaHanHopDong(${hd.id})" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 600;">
                <span>🔄</span> Gia hạn
              </button>
            ` : ''}
            ${hd.trang_thai_tinh !== 'daChamDut' ? `
              <button class="btn btn-sm btn-danger" onclick="hienModalChamDutHopDong(${hd.id})" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 600;">
                <span>🛑</span> Chấm dứt
              </button>
            ` : ''}
          ` : ''}
          <button class="btn btn-sm btn-secondary" onclick="taiTrangHopDong(${options.isNhanVien ? '' : `{ nhanVienId: ${hd.nhan_vien_id} }`})" title="Tải lại hợp đồng">
            <span>🔄</span> Tải lại
          </button>
        </div>
      </div>

      ${bodyContent}
    </div>
  `;
}

function renderEmptyHopDongTrang(container, options = {}) {
  container.innerHTML = `
    <div class="card hd-main-card" style="padding: 44px 24px; text-align: center; max-width: 800px; margin: 30px auto;">
      <div style="width: 68px; height: 68px; border-radius: 50%; background: #eff6ff; color: #2563eb; display: inline-flex; align-items: center; justify-content: center; font-size: 34px; margin-bottom: 16px; border: 1px solid #bfdbfe;">
        📑
      </div>
      <h3 style="font-size: 19px; font-weight: 800; color: #1e293b; margin: 0 0 8px 0;">Chưa Có Hợp Đồng Lao Động</h3>
      <p style="color: #64748b; font-size: 13.5px; line-height: 1.6; max-width: 520px; margin: 0 auto 20px auto;">
        ${options.isNhanVien 
          ? 'Hồ sơ của bạn hiện tại chưa có hợp đồng lao động nào được ghi nhận trên hệ thống. Vui lòng liên hệ Phòng Nhân Sự hoặc Quản lý trực tiếp để được hỗ trợ hoàn tất thủ tục ký hợp đồng.'
          : 'Nhân viên này hiện tại chưa có hợp đồng lao động nào được ghi nhận trên hệ thống.'}
      </p>
      ${options.coNutQuayLai ? `
        <button class="btn btn-secondary" onclick="taiTrangHopDong({ boLocMacDinh: true })" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 700;">
          <span>←</span> Quay lại danh sách tất cả hợp đồng
        </button>
      ` : ''}
    </div>
  `;
}

function taiLaiGiaoDienHopDongHienTai() {
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const isNhanVien = (quyen === 'nhanvien' || quyen === 'thucTap');

  if (dangHienThiChiTietHopDongTrang || isNhanVien) {
    taiTrangHopDong(isNhanVien ? {} : { nhanVienId: idNhanVienDangXemChiTietTrang });
  } else {
    taiDanhSachHopDong();
  }
}

async function taiTrangHopDong(params = {}) {
  const container = document.getElementById('hop-dong-page');
  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const isNhanVien = (quyen === 'nhanvien' || quyen === 'thucTap');

  // NẾU LÀ NHÂN VIÊN HOẶC ĐƯỢC CHỈ ĐỊNH XEM ĐÍCH DANH 1 NHÂN VIÊN: HIỆN LUÔN FORM CHI TIẾT
  if (isNhanVien || (params.nhanVienId && !params.boLocMacDinh)) {
    dangHienThiChiTietHopDongTrang = true;
    const targetNvId = isNhanVien ? (user?.nhan_vien_id || '') : params.nhanVienId;
    idNhanVienDangXemChiTietTrang = targetNvId;

    const hTieuDe = document.getElementById('header-tieu-de');
    const hMoTa = document.getElementById('header-mo-ta');
    if (hTieuDe) hTieuDe.textContent = isNhanVien ? 'Hợp đồng lao động của bạn' : 'Chi tiết hợp đồng lao động';
    if (hMoTa) hMoTa.textContent = isNhanVien ? 'Thông tin pháp lý, mức lương thỏa thuận và quyền lợi lao động cá nhân' : 'Hồ sơ hợp đồng và thời hạn làm việc của nhân sự';

    container.innerHTML = `
      <div style="text-align:center; padding:60px 20px">
        <div class="spinner"></div>
        <div style="margin-top:14px; color:var(--n-500); font-size:13px; font-weight:600">Đang tải thông tin hợp đồng lao động...</div>
      </div>
    `;

    try {
      const res = await window.api.hopDong.layDanhSach({ nhanVienId: targetNvId });
      if (res && res.rows && res.rows.length > 0) {
        const hd = await window.api.hopDong.layChiTiet(res.rows[0].id);
        renderGiaoDienChiTietHopDongTrang(container, hd, {
          isNhanVien,
          coNutQuayLai: !isNhanVien && !!params.nhanVienId
        });
        return;
      } else {
        renderEmptyHopDongTrang(container, {
          isNhanVien,
          coNutQuayLai: !isNhanVien && !!params.nhanVienId
        });
        return;
      }
    } catch (err) {
      container.innerHTML = `
        <div class="card hd-main-card" style="max-width:800px; margin:30px auto; padding:30px; text-align:center">
          <div style="font-size:36px; margin-bottom:10px">❌</div>
          <div style="font-weight:700; color:#dc2626; margin-bottom:6px">Lỗi khi tải thông tin hợp đồng</div>
          <p style="color:#64748b; font-size:13px">${escapeHTML(err.message)}</p>
          ${!isNhanVien ? `
            <button class="btn btn-secondary mt-16" onclick="taiTrangHopDong({ boLocMacDinh: true })">
              ← Quay lại danh sách tất cả hợp đồng
            </button>
          ` : ''}
        </div>
      `;
      return;
    }
  }

  // NẾU LÀ ADMIN / QUẢN LÝ XEM TOÀN BỘ DANH SÁCH:
  dangHienThiChiTietHopDongTrang = false;
  idNhanVienDangXemChiTietTrang = null;
  nhanVienDangLocHopDong = null;
  boLocHopDong.nhanVienId = '';

  const hTieuDe = document.getElementById('header-tieu-de');
  const hMoTa = document.getElementById('header-mo-ta');
  if (hTieuDe) hTieuDe.textContent = 'Hợp đồng lao động';
  if (hMoTa) hMoTa.textContent = 'Quản lý thời hạn và biến động hợp đồng';

  container.innerHTML = `
    <!-- ── Top KPI Cards (Unified Glassmorphism Style) ── -->
    <div class="kpi-stats-grid" id="hd-kpi-cards">
      <div class="kpi-stat-card blue" onclick="locTheoCardHopDong('')" title="Tất cả hợp đồng lao động trong hệ thống">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Tổng hợp đồng</div>
          <div class="kpi-stat-num" id="hd-stat-tong" style="color:#0284c7">0</div>
          <div class="kpi-stat-sub">Toàn bộ hồ sơ trong cơ sở dữ liệu</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">📑</div>
      </div>

      <div class="kpi-stat-card green" onclick="locTheoCardHopDong('dangHieuLuc')" title="Lọc hợp đồng đang có hiệu lực">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đang hiệu lực</div>
          <div class="kpi-stat-num" id="hd-stat-hl" style="color:#16a34a">0</div>
          <div class="kpi-stat-sub">Hợp đồng đang có hiệu lực</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">🟢</div>
      </div>

      <div class="kpi-stat-card amber" onclick="locTheoCardHopDong('sapHetHan')" title="Lọc hợp đồng sắp hết hạn trong 30 ngày">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Sắp hết hạn</div>
          <div class="kpi-stat-num" id="hd-stat-shh" style="color:#d97706">0</div>
          <div class="kpi-stat-sub">Hết hạn trong 30 ngày tới</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">🟡</div>
      </div>

      <div class="kpi-stat-card red" onclick="locTheoCardHopDong('hetHan')" title="Lọc hợp đồng đã quá thời hạn">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đã hết hạn</div>
          <div class="kpi-stat-num" id="hd-stat-hh" style="color:#dc2626">0</div>
          <div class="kpi-stat-sub">Quá hạn cần gia hạn / xử lý</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#fee2e2; color:#dc2626">🛑</div>
      </div>

      <div class="kpi-stat-card slate" onclick="locTheoCardHopDong('daChamDut')" title="Lọc hợp đồng đã chấm dứt hiệu lực">
        <div class="kpi-stat-info">
          <div class="kpi-stat-label">Đã chấm dứt</div>
          <div class="kpi-stat-num" id="hd-stat-cd" style="color:#475569">0</div>
          <div class="kpi-stat-sub">Hồ sơ đã thôi việc / thanh lý</div>
        </div>
        <div class="kpi-stat-icon-wrap" style="background:#f1f5f9; color:#475569">🔒</div>
      </div>
    </div>

    <!-- ── Main Card (Filter + Table + Pagination) ── -->
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <!-- Card Header -->
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900); display:flex; align-items:center; gap:8px">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7; width:28px; height:28px; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; font-size:14px">📑</div>
            <span>Danh mục Hợp đồng lao động</span>
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:3px; margin-left:36px">
            Quản trị thời hạn hiệu lực, loại hình hợp đồng, mức lương thỏa thuận và biến động nhân sự
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px">
          ${['admin', 'truongphong'].includes(quyen) ? `
            <button class="btn btn-primary" id="btn-them-hop-dong" style="border-radius:10px; font-weight:700; height:38px; display:inline-flex; align-items:center; gap:6px" title="Thêm hợp đồng mới">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Thêm HĐ mới</span>
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid">
        <div class="toolbar-search-wrap">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="hd-search" placeholder="Tìm theo số HĐ, mã HĐ, tên hoặc mã NV...">
        </div>
        ${quyen !== 'nhanvien' ? `
          <select class="toolbar-select" id="hd-filter-pb">
            <option value="">🏢 Tất cả phòng ban</option>
          </select>
        ` : ''}
        <select class="toolbar-select" id="hd-filter-loai">
          <option value="">📑 Tất cả loại hợp đồng</option>
          <option value="thuViec">Thử việc</option>
          <option value="xacDinhThoiHan">Có thời hạn</option>
          <option value="khongXacDinhThoiHan">Không thời hạn</option>
          <option value="thucTap">Thực tập</option>
        </select>
        <select class="toolbar-select" id="hd-filter-tt">
          <option value="">⚡ Tất cả trạng thái</option>
          <option value="dangHieuLuc">🟢 Đang hiệu lực</option>
          <option value="sapHetHan">🟡 Sắp hết hạn</option>
          <option value="hetHan">🔴 Đã hết hạn</option>
          <option value="chuaHieuLuc">⚪ Chưa hiệu lực</option>
          <option value="daChamDut">⚫ Đã chấm dứt</option>
        </select>
        <button class="toolbar-btn-refresh" id="btn-hd-lam-moi" title="Đặt lại bộ lọc mặc định">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="23 4 23 10 17 10"></polyline>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
          </svg>
          <span>Làm mới</span>
        </button>
      </div>

      <!-- Chip thông báo khi đang lọc theo 1 nhân viên cụ thể -->
      <div id="hd-filter-nv-tag" style="display:${nhanVienDangLocHopDong ? 'flex' : 'none'}; align-items:center; gap:8px; margin: 0 0 16px 0; background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; padding:10px 16px; border-radius:10px; font-size:13px; font-weight:600">
        <span>👤 Đang lọc danh sách theo nhân viên: <strong id="hd-filter-nv-name">${nhanVienDangLocHopDong ? `${window.escapeHTML(nhanVienDangLocHopDong.hoTen)} (${window.escapeHTML(nhanVienDangLocHopDong.maNV)})` : ''}</strong></span>
        <button id="btn-bo-loc-nv-hd" class="btn btn-sm btn-outline" style="margin-left:auto; padding:4px 12px; font-size:12px; height:auto; border-radius:6px; background:#fff; color:#dc2626; border-color:#fca5a5; font-weight:700; cursor:pointer" title="Bỏ lọc nhân viên để xem toàn bộ danh sách">✕ Xem tất cả nhân sự</button>
      </div>

      <!-- Table -->
      <div class="hd-table-wrap">
        <table>
          <thead>
            <tr>
              <th style="width:17%; text-align:left">HỢP ĐỒNG</th>
              <th style="width:19%; text-align:left">NHÂN SỰ &amp; ĐƠN VỊ</th>
              <th style="width:18%; text-align:left">THỜI HẠN HIỆU LỰC</th>
              <th style="width:12%; text-align:right">LƯƠNG</th>
              <th style="width:12%; text-align:center">TRẠNG THÁI</th>
              <th style="width:22%; text-align:center">THAO TÁC</th>
            </tr>
          </thead>
          <tbody id="hd-table-body">
            <tr><td colspan="6" style="text-align:center;padding:20px"><div class="spinner"></div></td></tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div id="hd-pagination"></div>
    </div>
  `;

  // Nạp danh mục phòng ban
  if (quyen !== 'nhanvien') {
    const dsPB = await window.api.phongBan.layDanhSach();
    const selPB = document.getElementById('hd-filter-pb');
    if (selPB && Array.isArray(dsPB)) {
      dsPB.forEach(pb => {
        selPB.innerHTML += `<option value="${pb.id}">${escapeHTML(pb.ten_phong_ban)}</option>`;
      });
    }
  }

  // Khôi phục giá trị bộ lọc nếu có tham số
  if (boLocHopDong.trangThai && document.getElementById('hd-filter-tt')) {
    document.getElementById('hd-filter-tt').value = boLocHopDong.trangThai;
  }

  // Sự kiện nút bỏ lọc nhân viên
  document.getElementById('btn-bo-loc-nv-hd')?.addEventListener('click', () => {
    boLocHopDong.nhanVienId = '';
    nhanVienDangLocHopDong = null;
    const tag = document.getElementById('hd-filter-nv-tag');
    if (tag) tag.style.display = 'none';
    boLocHopDong.page = 1;
    taiDanhSachHopDong();
  });

  // Sự kiện
  if (document.getElementById('btn-them-hop-dong')) {
    document.getElementById('btn-them-hop-dong').addEventListener('click', () => hienModalThemHopDong());
  }

  document.getElementById('btn-hd-lam-moi').addEventListener('click', () => {
    boLocHopDong.tuKhoa = '';
    boLocHopDong.phongBanId = '';
    boLocHopDong.loaiHopDong = '';
    boLocHopDong.trangThai = '';
    boLocHopDong.nhanVienId = '';
    nhanVienDangLocHopDong = null;
    const tag = document.getElementById('hd-filter-nv-tag');
    if (tag) tag.style.display = 'none';
    boLocHopDong.page = 1;
    document.getElementById('hd-search').value = '';
    if (document.getElementById('hd-filter-pb')) document.getElementById('hd-filter-pb').value = '';
    document.getElementById('hd-filter-loai').value = '';
    document.getElementById('hd-filter-tt').value = '';
    taiDanhSachHopDong();
  });

  document.getElementById('hd-search').addEventListener('input', debounce(() => {
    boLocHopDong.tuKhoa = document.getElementById('hd-search').value.trim();
    boLocHopDong.page = 1;
    taiDanhSachHopDong();
  }, 350));

  if (document.getElementById('hd-filter-pb')) {
    document.getElementById('hd-filter-pb').addEventListener('change', (e) => {
      boLocHopDong.phongBanId = e.target.value;
      boLocHopDong.page = 1;
      taiDanhSachHopDong();
    });
  }

  document.getElementById('hd-filter-loai').addEventListener('change', (e) => {
    boLocHopDong.loaiHopDong = e.target.value;
    boLocHopDong.page = 1;
    taiDanhSachHopDong();
  });

  document.getElementById('hd-filter-tt').addEventListener('change', (e) => {
    boLocHopDong.trangThai = e.target.value;
    boLocHopDong.page = 1;
    taiDanhSachHopDong();
  });

  await taiDanhSachHopDong();
}

async function taiDanhSachHopDong() {
  const tbody = document.getElementById('hd-table-body');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:24px"><div class="spinner"></div></td></tr>`;

  try {
    const res = await window.api.hopDong.layDanhSach(boLocHopDong);
    duLieuHopDong = res;

    // Cập nhật thống kê
    if (res.stats) {
      const tongSoHD = res.total !== undefined ? res.total : (
        (res.stats.dangHieuLuc || 0) + (res.stats.sapHetHan || 0) + 
        (res.stats.hetHan || 0) + (res.stats.chuaHieuLuc || 0) + (res.stats.daChamDut || 0)
      );
      if (document.getElementById('hd-stat-tong')) document.getElementById('hd-stat-tong').textContent = tongSoHD;
      if (document.getElementById('hd-stat-hl')) document.getElementById('hd-stat-hl').textContent = res.stats.dangHieuLuc || 0;
      if (document.getElementById('hd-stat-shh')) document.getElementById('hd-stat-shh').textContent = res.stats.sapHetHan || 0;
      if (document.getElementById('hd-stat-hh')) document.getElementById('hd-stat-hh').textContent = res.stats.hetHan || 0;
      if (document.getElementById('hd-stat-cd')) document.getElementById('hd-stat-cd').textContent = res.stats.daChamDut || 0;
    }

    if (!res.rows || res.rows.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="6">
          <div class="empty-state" style="padding:24px 16px">
            <div class="empty-icon">📑</div>
            <h3>Không có hợp đồng nào</h3>
            <p>Chưa tìm thấy hợp đồng lao động phù hợp với tiêu chí tìm kiếm.</p>
          </div>
        </td></tr>
      `;
      const pgEl = document.getElementById('hd-pagination');
      if (pgEl) pgEl.innerHTML = '';
      return;
    }

    const user = window.trangThai?.nguoiDung;
    const quyen = user?.quyen || 'nhanvien';

    tbody.innerHTML = res.rows.map((hd, idx) => {
      const canManage = ['admin', 'truongphong'].includes(quyen);
      const isHetHanOrSap = ['sapHetHan', 'hetHan'].includes(hd.trang_thai_tinh) && hd.trang_thai_tinh !== 'daChamDut';

      return `
        <tr>
          <td>
            <div style="font-weight:700; color:var(--p-800); font-size:12px; display:flex; align-items:center; gap:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${escapeHTML(hd.so_hop_dong)}">
              ${escapeHTML(hd.so_hop_dong)}
            </div>
            <div style="display:flex; align-items:center; gap:4px; margin-top:2px">
              ${loaiHDBadgeHTML(hd.loai_hop_dong)}
              <span style="font-size:9.5px; font-family:monospace; color:var(--n-500); background:var(--n-100); padding:1px 4px; border-radius:3px">${escapeHTML(hd.ma_hop_dong)}</span>
            </div>
          </td>
          <td>
            <div style="display:flex; align-items:center; gap:6px; min-width:0; overflow:hidden">
              ${taoAvatarHTML(hd.ho_ten, 'sm')}
              <div style="min-width:0; flex:1">
                <div style="font-weight:700; color:var(--n-900); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${escapeHTML(hd.ho_ten)}">${escapeHTML(hd.ho_ten)}</div>
                <div style="font-size:10px; color:var(--n-500); margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">
                  ${escapeHTML(hd.ten_phong_ban || '—')}
                  <span style="color:var(--n-300); margin:0 2px">·</span>
                  <span style="font-family:monospace">${escapeHTML(hd.ma_nhan_vien || '')}</span>
                </div>
              </div>
            </div>
          </td>
          <td>
            <div style="white-space:nowrap; font-size:11.5px; font-weight:600; color:var(--n-800)">
              ${dinhDangNgay(hd.ngay_hieu_luc)}
              <span style="color:var(--n-300); margin:0 2px">→</span>
              ${hd.ngay_het_han ? dinhDangNgay(hd.ngay_het_han) : '<span style="font-size:10.5px; color:var(--n-500); font-weight:500">Không thời hạn</span>'}
            </div>
            ${hd.so_ngay_con_lai !== undefined && hd.ngay_het_han && hd.trang_thai_tinh !== 'daChamDut' ? `
              <div style="font-size:10px; margin-top:2px; font-weight:600; display:inline-flex; align-items:center; gap:2px; padding:1px 5px; border-radius:6px; background:${hd.so_ngay_con_lai <= 0 ? '#fee2e2' : (hd.so_ngay_con_lai <= 30 ? '#fef3c7' : '#f1f5f9')}; color:${hd.so_ngay_con_lai <= 0 ? '#dc2626' : (hd.so_ngay_con_lai <= 30 ? '#b45309' : 'var(--n-500)')}">
                ${hd.so_ngay_con_lai <= 0 ? '⏰ Hết hạn' : `⏳ Còn ${hd.so_ngay_con_lai}d`}
              </div>
            ` : ''}
          </td>
          <td style="text-align:right">
            <div style="font-weight:800; color:#0369a1; font-size:12.5px; white-space:nowrap">
              ${dinhDangTien(hd.luong_thoa_thuan)}
            </div>
          </td>
          <td style="text-align:center">
            ${trangThaiHDBadgeHTML(hd.trang_thai_tinh)}
          </td>
          <td style="text-align:center; padding:3px 4px">
            <div class="hd-actions-group">
              <button class="hd-btn-action view" onclick="xemChiTietHopDong(${hd.id})" title="Xem chi tiết hợp đồng">
                👁️ <span>Xem</span>
              </button>
              ${canManage ? `
                ${hd.trang_thai_tinh !== 'daChamDut' && hd.trang_thai !== 'daChamDut' ? `
                  <button class="hd-btn-action edit" onclick="hienModalSuaHopDong(${hd.id})" title="Chỉnh sửa thông tin hợp đồng">
                    ✏️ <span>Sửa</span>
                  </button>
                ` : ''}
                ${hd.tep_dinh_kem ? `
                  <button class="hd-btn-action file" onclick="moTepHopDong('${escapeHTML(hd.tep_dinh_kem)}')" title="Mở tệp đính kèm (${escapeHTML(hd.tep_dinh_kem)})">
                    📎
                  </button>
                ` : ''}
                ${isHetHanOrSap ? `
                  <button class="hd-btn-action renew" onclick="hienModalGiaHanHopDong(${hd.id})" title="Gia hạn thời hạn hợp đồng">
                    🔄 <span>Gia hạn</span>
                  </button>
                ` : ''}
                ${hd.trang_thai_tinh !== 'daChamDut' ? `
                  <button class="hd-btn-action terminate" onclick="hienModalChamDutHopDong(${hd.id})" title="Chấm dứt hiệu lực hợp đồng">
                    🛑 <span>Chấm dứt</span>
                  </button>
                ` : ''}
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Pagination chuẩn
    renderPagination('hd-pagination', res, (newPage) => {
      boLocHopDong.page = newPage;
      taiDanhSachHopDong();
    });

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">❌</div><p>${err.message}</p></div></td></tr>`;
  }
}

// ── Dropdown helpers ────────────────────────────────────────────────
function toggleHdMenu(menuId, event) {
  event.stopPropagation();
  const menu = document.getElementById(menuId);
  if (!menu) return;
  const isOpen = menu.classList.contains('open');
  closeAllHdMenus();
  if (!isOpen) menu.classList.add('open');
}

function closeAllHdMenus() {
  document.querySelectorAll('.hd-action-menu.open').forEach(m => m.classList.remove('open'));
}

// Đóng dropdown khi click ra ngoài
document.addEventListener('click', () => closeAllHdMenus());

// Modal Thêm Hợp đồng mới
async function hienModalThemHopDong() {
  const [dsNV, dsCV, maMoi] = await Promise.all([
    window.api.hopDong.layNhanVienHopDong ? window.api.hopDong.layNhanVienHopDong() : window.api.nhanVien.layDanhSach(),
    window.api.chucVu.layDanhSach(),
    window.api.hopDong?.taoMa ? window.api.hopDong.taoMa() : Promise.resolve('HD0001')
  ]);

  const dsChuaCoHD = dsNV.filter(nv => !nv.da_co_hop_dong);
  const dsDaCoHD = dsNV.filter(nv => nv.da_co_hop_dong);
  const homNay = toInputDate(new Date());

  const canhBaoTatCaDaCoHD = dsChuaCoHD.length === 0 ? `
    <div style="margin-bottom:16px; border-radius:10px; padding:12px 16px; background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; font-size:13px; line-height:1.5">
      <div style="font-weight:700; margin-bottom:4px; display:flex; align-items:center; gap:6px">
        <span>ℹ️</span> Quy định hệ thống: 1 nhân viên chỉ có 1 hợp đồng lao động hiệu lực tại một thời điểm
      </div>
      Hiện tại tất cả <strong>${dsNV.length}</strong> nhân sự đều đã có hợp đồng lao động đang hiệu lực trên hệ thống. Để gia hạn thời hạn hợp đồng hoặc điều chỉnh mức lương, vui lòng sử dụng chức năng <strong>"Gia hạn"</strong> hoặc <strong>"Chỉnh sửa"</strong> trên từng hợp đồng ở danh sách chính.
    </div>
  ` : `
    <div style="margin-bottom:14px; border-radius:8px; padding:8px 12px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569; font-size:12px">
      🔒 <strong>Ràng buộc hệ thống:</strong> Mỗi nhân viên chỉ có duy nhất 1 hợp đồng lao động còn hiệu lực.
    </div>
  `;

  const modalBody = `
    <form id="form-them-hd">
      ${canhBaoTatCaDaCoHD}
      <div class="form-row mb-16">
        <div class="form-group" style="flex:2">
          <label class="form-label required">Nhân viên sở hữu hợp đồng</label>
          <select class="form-control" id="hd-them-nv-id" required>
            <option value="">-- Chọn nhân viên ký hợp đồng --</option>
            ${dsChuaCoHD.length > 0 ? `
              <optgroup label="✨ Nhân viên có thể ký hợp đồng mới (${dsChuaCoHD.length})">
                ${dsChuaCoHD.map(nv => {
                  let tagTrangThai = '';
                  if (nv.trang_thai_nv === 'nghiViec') tagTrangThai = ' [Đã thôi việc - Ký lại]';
                  else if (nv.trang_thai_nv === 'tamNghi') tagTrangThai = ' [Tạm nghỉ]';
                  return `<option value="${nv.id}" data-luong="${nv.luong_co_ban || 0}" data-cv="${nv.chuc_vu_id || ''}">${escapeHTML(nv.ma_nhan_vien)} - ${escapeHTML(nv.ho_ten)} (${escapeHTML(nv.ten_phong_ban || 'Chưa phân phòng')})${tagTrangThai}</option>`;
                }).join('')}
              </optgroup>
            ` : ''}
            ${dsDaCoHD.length > 0 ? `
              <optgroup label="🔒 Đã có hợp đồng đang hiệu lực (${dsDaCoHD.length}) - Không thể tạo thêm">
                ${dsDaCoHD.map(nv => `<option value="${nv.id}" disabled style="color:#94a3b8">${escapeHTML(nv.ma_nhan_vien)} - ${escapeHTML(nv.ho_ten)} [Đang có ${escapeHTML(nv.ma_hop_dong || 'HĐ')} - ${escapeHTML(nv.so_hop_dong || '')}]</option>`).join('')}
              </optgroup>
            ` : ''}
          </select>
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label required">Số hợp đồng (Mã HĐ)</label>
          <input type="text" class="form-control" id="hd-them-so-hd" value="${maMoi}" readonly style="background:#f1f5f9; font-family:monospace; font-weight:700; color:#0369a1; cursor:not-allowed">
          <small class="text-muted" style="font-size:11.5px">⚡ Hệ thống tự động sinh mã, không cho nhập</small>
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label required">Loại hợp đồng</label>
          <select class="form-control" id="hd-them-loai" required>
            <option value="thuViec">Hợp đồng thử việc (2 tháng)</option>
            <option value="xacDinhThoiHan" selected>Hợp đồng có thời hạn (1 - 3 năm)</option>
            <option value="khongXacDinhThoiHan">Hợp đồng không xác định thời hạn</option>
            <option value="thucTap">Hợp đồng thực tập / đào tạo</option>
          </select>
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label">Chức danh hợp đồng</label>
          <select class="form-control" id="hd-them-cv-id">
            <option value="">-- Mặc định theo chức vụ hồ sơ NV --</option>
            ${dsCV.map(cv => `<option value="${cv.id}">${escapeHTML(cv.ten_chuc_vu)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label">Ngày ký hợp đồng</label>
          <input type="date" class="form-control" id="hd-them-ngay-ky" value="${homNay}">
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label required">Ngày bắt đầu hiệu lực</label>
          <input type="date" class="form-control" id="hd-them-ngay-hl" value="${homNay}" required>
        </div>
        <div class="form-group" style="flex:1" id="hd-them-het-han-group">
          <label class="form-label">Ngày hết hạn</label>
          <input type="date" class="form-control" id="hd-them-ngay-hh">
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label required">Mức lương thỏa thuận (VNĐ)</label>
          <input type="number" class="form-control" id="hd-them-luong" min="0" step="500000" placeholder="Ví dụ: 10000000" required>
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label">Tệp văn bản scan đính kèm</label>
          <input type="file" class="form-control" id="hd-them-tep" accept=".pdf,.doc,.docx,.png,.jpg">
          <small class="text-muted" style="font-size:11.5px">Chấp nhận PDF, Word, Ảnh (tối đa 10MB)</small>
        </div>
      </div>

      <div class="form-group mb-16">
        <label class="form-label">Ghi chú điều khoản bổ sung</label>
        <textarea class="form-control" id="hd-them-ghi-chu" rows="2" placeholder="Ghi chú điều khoản riêng, cam kết thời gian công tác..."></textarea>
      </div>
    </form>
  `;

  hienModal('Thêm Hợp Đồng Lao Động Mới', modalBody, `
    <button class="btn btn-secondary" onclick="dongModal()">Hủy bỏ</button>
    <button class="btn btn-primary" id="btn-submit-them-hd" ${dsChuaCoHD.length === 0 ? 'disabled title="Tất cả nhân viên đều đã có hợp đồng"' : ''}>💾 Lưu hợp đồng</button>
  `, true);

  // Tự động gợi ý lương và chức danh theo nhân viên được chọn
  document.getElementById('hd-them-nv-id').addEventListener('change', (e) => {
    const selOpt = e.target.selectedOptions[0];
    if (selOpt) {
      const luong = selOpt.dataset.luong;
      const cvId = selOpt.dataset.cv;
      if (luong && !document.getElementById('hd-them-luong').value) {
        document.getElementById('hd-them-luong').value = luong;
      }
      if (cvId && !document.getElementById('hd-them-cv-id').value) {
        document.getElementById('hd-them-cv-id').value = cvId;
      }
    }
  });

  const xuLyLoaiHD = () => {
    const loai = document.getElementById('hd-them-loai').value;
    const hhInput = document.getElementById('hd-them-ngay-hh');
    const hhGroup = document.getElementById('hd-them-het-han-group');
    if (loai === 'khongXacDinhThoiHan') {
      hhInput.value = '';
      hhInput.disabled = true;
      hhGroup.style.opacity = '0.5';
    } else {
      hhInput.disabled = false;
      hhGroup.style.opacity = '1';
    }
  };
  document.getElementById('hd-them-loai').addEventListener('change', xuLyLoaiHD);

  document.getElementById('btn-submit-them-hd').addEventListener('click', async () => {
    const nvId = document.getElementById('hd-them-nv-id').value;
    const soHD = document.getElementById('hd-them-so-hd').value.trim() || maMoi;
    const loai = document.getElementById('hd-them-loai').value;
    const cvId = document.getElementById('hd-them-cv-id').value;
    const ngayKy = document.getElementById('hd-them-ngay-ky').value;
    const ngayHL = document.getElementById('hd-them-ngay-hl').value;
    const ngayHH = document.getElementById('hd-them-ngay-hh').value;
    const luong = document.getElementById('hd-them-luong').value;
    const ghiChu = document.getElementById('hd-them-ghi-chu').value.trim();

    if (!nvId) return hienToast('Vui lòng chọn nhân viên sở hữu hợp đồng', 'warning');
    const nvChon = dsNV.find(n => n.id === parseInt(nvId, 10));
    if (nvChon && nvChon.da_co_hop_dong) {
      return hienToast(`Nhân viên ${nvChon.ho_ten} đã có hợp đồng lao động đang hiệu lực (${nvChon.ma_hop_dong || 'trên hệ thống'}). Mỗi nhân viên chỉ được phép có 1 hợp đồng lao động hiệu lực tại một thời điểm.`, 'warning');
    }
    if (!ngayHL) return hienToast('Vui lòng chọn ngày bắt đầu hiệu lực', 'warning');
    if (loai !== 'khongXacDinhThoiHan' && !ngayHH) return hienToast('Vui lòng chọn ngày hết hạn cho hợp đồng có thời hạn', 'warning');
    if (ngayHH && ngayHH < ngayHL) return hienToast('Ngày hết hạn không được trước ngày bắt đầu hiệu lực', 'warning');
    if (luong !== '' && parseFloat(luong) < 0) return hienToast('Mức lương thỏa thuận không được để giá trị âm', 'warning');

    const fileEl = document.getElementById('hd-them-tep');
    let tepDinhKem = null;

    if (fileEl.files && fileEl.files.length > 0) {
      const file = fileEl.files[0];
      const reader = new FileReader();
      const base64Promise = new Promise(res => {
        reader.onload = () => res(reader.result.split(',')[1]);
        reader.readAsDataURL(file);
      });
      const b64 = await base64Promise;
      const resFile = await window.api.hopDong.luuTep(file.name, b64);
      if (resFile.ok) {
        tepDinhKem = resFile.tenTep;
      } else {
        return hienToast(resFile.loi || 'Lỗi lưu tệp đính kèm', 'error');
      }
    }

    const btn = document.getElementById('btn-submit-them-hd');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    const res = await window.api.hopDong.them({
      nhan_vien_id: parseInt(nvId, 10),
      ma_hop_dong: soHD,
      so_hop_dong: soHD,
      loai_hop_dong: loai,
      chuc_vu_id: cvId ? parseInt(cvId, 10) : null,
      ngay_ky: ngayKy || null,
      ngay_hieu_luc: ngayHL,
      ngay_het_han: ngayHH || null,
      luong_thoa_thuan: parseFloat(luong) || 0,
      tep_dinh_kem: tepDinhKem,
      ghi_chu: ghiChu
    });

    if (res.ok) {
      hienToast(`Thêm hợp đồng ${soHD} thành công`, 'success');
      dongModal();
      taiLaiGiaoDienHopDongHienTai();
    } else {
      hienToast(res.loi || 'Có lỗi xảy ra', 'error');
      btn.disabled = false;
      btn.textContent = '💾 Lưu hợp đồng';
    }
  });
}

// Xem chi tiết hợp đồng và lịch sử gia hạn
async function xemChiTietHopDong(id) {
  const hd = await window.api.hopDong.layChiTiet(id);
  if (!hd) return hienToast('Không tìm thấy thông tin hợp đồng', 'error');

  const user = window.trangThai?.nguoiDung;
  const quyen = user?.quyen || 'nhanvien';
  const canManage = ['admin', 'truongphong'].includes(quyen);

  const body = taoHTMLChiTietHopDong(hd);

  const footer = `
    <button class="btn btn-secondary" onclick="dongModal()">Đóng</button>
    ${hd.tep_dinh_kem ? `
      <button class="btn btn-info" onclick="moTepHopDong('${escapeHTML(hd.tep_dinh_kem)}')">📎 Mở tệp scan</button>
    ` : ''}
    ${canManage && hd.trang_thai_tinh !== 'daChamDut' && hd.trang_thai !== 'daChamDut' ? `
      <button class="btn btn-primary" onclick="dongModal(); setTimeout(() => hienModalSuaHopDong(${hd.id}), 150);">✏️ Chỉnh sửa hợp đồng</button>
    ` : ''}
  `;

  hienModal(`Chi tiết hợp đồng ${hd.so_hop_dong}`, body, footer, true);
}

// Modal Gia hạn hợp đồng
async function hienModalGiaHanHopDong(id) {
  let hd = duLieuHopDong?.rows?.find(r => r.id === id);
  if (!hd) {
    hd = await window.api.hopDong.layChiTiet(id);
  }
  if (!hd) return hienToast('Không tìm thấy thông tin hợp đồng', 'error');

  const homNay = toInputDate(new Date());

  const body = `
    <div style="line-height:1.6;margin-bottom:12px">
      Gia hạn hợp đồng <strong>${escapeHTML(hd.so_hop_dong)}</strong> cho nhân viên <strong>${escapeHTML(hd.ho_ten)}</strong>.
    </div>
    <div style="margin-bottom:14px; padding:8px 12px; border-radius:6px; background:#f0fdf4; border:1px solid #bbf7d0; color:#166534; font-size:12px; line-height:1.4">
      📌 <strong>Ràng buộc hệ thống:</strong> Khi gia hạn hợp đồng có hiệu lực mới, nếu nhân viên đang ở trạng thái <em>Nghỉ việc</em> do hết hạn hợp đồng, hệ thống sẽ tự động khôi phục sang <strong>Đang làm việc</strong>.
    </div>
    <div class="form-group mb-16">
      <label class="form-label required">Ngày hết hạn mới</label>
      <input type="date" class="form-control" id="gh-ngay-moi" min="${homNay}" required>
    </div>
    <div class="form-group mb-16">
      <label class="form-label">Mức lương mới (nếu có điều chỉnh)</label>
      <input type="number" class="form-control" id="gh-luong-moi" min="0" value="${hd.luong_thoa_thuan || 0}">
    </div>
    <div class="form-group mb-16">
      <label class="form-label">Lý do / Nội dung gia hạn</label>
      <textarea class="form-control" id="gh-ghi-chu" rows="2" placeholder="Ký phụ lục gia hạn thời hạn hợp đồng..."></textarea>
    </div>
  `;

  hienModal(`Gia Hạn Hợp Đồng ${hd.so_hop_dong}`, body, `
    <button class="btn btn-secondary" onclick="dongModal()">Hủy</button>
    <button class="btn btn-primary" id="btn-submit-gia-han">⏳ Xác nhận gia hạn</button>
  `);

  document.getElementById('btn-submit-gia-han').addEventListener('click', async () => {
    const ngayMoi = document.getElementById('gh-ngay-moi').value;
    const luongMoi = document.getElementById('gh-luong-moi').value;
    const ghiChu = document.getElementById('gh-ghi-chu').value.trim();

    if (!ngayMoi) return hienToast('Vui lòng chọn ngày hết hạn mới', 'warning');
    if (luongMoi !== '' && parseFloat(luongMoi) < 0) return hienToast('Mức lương mới không được để giá trị âm', 'warning');

    const res = await window.api.hopDong.giaHan(id, {
      ngay_het_han_moi: ngayMoi,
      luong_moi: luongMoi,
      ghi_chu: ghiChu
    });

    if (res.ok) {
      hienToast('Gia hạn hợp đồng thành công (Nhân viên: Đang làm việc)', 'success');
      dongModal();
      taiLaiGiaoDienHopDongHienTai();
    } else {
      hienToast(res.loi || 'Gia hạn thất bại', 'error');
    }
  });
}

// Modal Chấm dứt hợp đồng
async function hienModalChamDutHopDong(id) {
  let hd = duLieuHopDong?.rows?.find(r => r.id === id);
  if (!hd) {
    hd = await window.api.hopDong.layChiTiet(id);
  }
  if (!hd) return hienToast('Không tìm thấy thông tin hợp đồng', 'error');

  const homNay = toInputDate(new Date());

  const body = `
    <div style="line-height:1.6;margin-bottom:12px;color:var(--danger)">
      ⚠️ Bạn đang chuẩn bị chấm dứt hợp đồng <strong>${escapeHTML(hd.so_hop_dong)}</strong> của nhân viên <strong>${escapeHTML(hd.ho_ten)}</strong>.
    </div>
    <div style="margin-bottom:14px; padding:8px 12px; border-radius:6px; background:#fef2f2; border:1px solid #fecdd3; color:#991b1b; font-size:12px; line-height:1.5">
      📌 <strong>Ràng buộc hệ thống:</strong> Khi chấm dứt hợp đồng lao động, nhân viên sẽ tự động được chuyển sang trạng thái <strong>Nghỉ việc</strong>.<br>
      📌 <strong>Ràng buộc thời gian:</strong> Ngày chấm dứt hợp đồng không được nhỏ hơn ngày hôm nay (từ ${dinhDangNgay(homNay)} trở đi).
    </div>
    <div class="form-group mb-16">
      <label class="form-label required">Ngày chấm dứt hợp đồng</label>
      <input type="date" class="form-control" id="cd-ngay" value="${homNay}" min="${homNay}" required>
      <small class="text-muted" style="font-size:11.5px; display:block; margin-top:4px">💡 Không được chọn ngày trong quá khứ (tối thiểu là hôm nay: ${dinhDangNgay(homNay)})</small>
    </div>
    <div class="form-group mb-16">
      <label class="form-label required">Lý do chấm dứt hợp đồng</label>
      <textarea class="form-control" id="cd-ly-do" rows="3" placeholder="Nhập lý do chấm dứt (hết hạn, thỏa thuận song phương, sa thải...)" required></textarea>
    </div>
  `;

  hienModal(`Chấm Dứt Hợp Đồng ${hd.so_hop_dong}`, body, `
    <button class="btn btn-secondary" onclick="dongModal()">Hủy</button>
    <button class="btn btn-danger" id="btn-submit-cham-dut">🛑 Xác nhận chấm dứt</button>
  `);

  document.getElementById('btn-submit-cham-dut').addEventListener('click', async () => {
    const ngayCD = document.getElementById('cd-ngay').value;
    const lyDo = document.getElementById('cd-ly-do').value.trim();

    if (!ngayCD) return hienToast('Vui lòng chọn ngày chấm dứt hợp đồng', 'warning');
    if (ngayCD < homNay) {
      return hienToast(`Ngày chấm dứt hợp đồng không được nhỏ hơn ngày hôm nay (${dinhDangNgay(homNay)})`, 'warning');
    }
    if (!lyDo) return hienToast('Vui lòng nhập lý do chấm dứt hợp đồng', 'warning');

    const res = await window.api.hopDong.chamDut(id, {
      ngay_cham_dut: ngayCD,
      ly_do_cham_dut: lyDo
    });

    if (res.ok) {
      hienToast(`Đã chấm dứt hợp đồng ${hd.so_hop_dong} (Nhân viên chuyển sang Nghỉ việc)`, 'info');
      dongModal();
      taiLaiGiaoDienHopDongHienTai();
    } else {
      hienToast(res.loi || 'Chấm dứt hợp đồng thất bại', 'error');
    }
  });
}

// Modal Sửa hợp đồng
async function hienModalSuaHopDong(id) {
  const hd = await window.api.hopDong.layChiTiet(id);
  if (!hd) return hienToast('Không tìm thấy thông tin hợp đồng', 'error');

  // RÀNG BUỘC NGHIỆP VỤ: Hợp đồng đã chấm dứt chỉ cho xem, không được phép chỉnh sửa
  if (hd.trang_thai === 'daChamDut' || hd.trang_thai_tinh === 'daChamDut') {
    hienToast('Hợp đồng này đã chấm dứt hiệu lực, chỉ được phép xem và không thể chỉnh sửa.', 'warning');
    return;
  }

  const dsCV = await window.api.chucVu.layDanhSach();
  const user = window.trangThai?.nguoiDung;
  const isTruongPhong = user?.quyen === 'truongphong';

  const body = `
    <form id="form-sua-hd">
      <!-- Thông tin nhân viên & Số/Mã HĐ -->
      <div class="form-row mb-16">
        <div class="form-group" style="flex:2">
          <label class="form-label">Nhân viên sở hữu hợp đồng</label>
          <input type="text" class="form-control" value="${escapeHTML(hd.ho_ten)} (${escapeHTML(hd.ma_nhan_vien)}) - Phòng: ${escapeHTML(hd.ten_phong_ban || '—')}" disabled style="background:#f1f5f9; font-weight:600">
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label">Số hợp đồng (Mã HĐ)</label>
          <input type="text" class="form-control" id="sua-hd-so-hd" value="${escapeHTML(hd.so_hop_dong || hd.ma_hop_dong)}" readonly style="background:#f1f5f9; font-family:monospace; font-weight:700; color:#0369a1; cursor:not-allowed">
          <small class="text-muted" style="font-size:11.5px">🔒 Số hợp đồng tự sinh cố định, không thể sửa</small>
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label required">Loại hợp đồng</label>
          <select class="form-control" id="sua-hd-loai" required>
            <option value="thuViec" ${hd.loai_hop_dong === 'thuViec' ? 'selected' : ''}>Hợp đồng thử việc (2 tháng)</option>
            <option value="xacDinhThoiHan" ${hd.loai_hop_dong === 'xacDinhThoiHan' ? 'selected' : ''}>Hợp đồng có thời hạn (1 - 3 năm)</option>
            <option value="khongXacDinhThoiHan" ${hd.loai_hop_dong === 'khongXacDinhThoiHan' ? 'selected' : ''}>Hợp đồng không xác định thời hạn</option>
            <option value="thucTap" ${hd.loai_hop_dong === 'thucTap' ? 'selected' : ''}>Hợp đồng thực tập / đào tạo</option>
          </select>
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label">Chức danh hợp đồng</label>
          <select class="form-control" id="sua-hd-cv-id">
            <option value="">-- Mặc định theo chức vụ hồ sơ --</option>
            ${dsCV.map(cv => `<option value="${cv.id}" ${cv.id === hd.chuc_vu_id ? 'selected' : ''}>${escapeHTML(cv.ten_chuc_vu)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label">Ngày ký hợp đồng</label>
          <input type="date" class="form-control" id="sua-hd-ngay-ky" value="${toInputDate(hd.ngay_ky)}">
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label required">Ngày bắt đầu hiệu lực</label>
          <input type="date" class="form-control" id="sua-hd-ngay-hl" value="${toInputDate(hd.ngay_hieu_luc)}" required>
        </div>
        <div class="form-group" style="flex:1" id="sua-hd-het-han-group">
          <label class="form-label">Ngày hết hạn</label>
          <input type="date" class="form-control" id="sua-hd-ngay-hh" value="${toInputDate(hd.ngay_het_han)}">
        </div>
      </div>

      <div class="form-row mb-16">
        <div class="form-group" style="flex:1">
          <label class="form-label required">Mức lương thỏa thuận (VNĐ)</label>
          <input type="number" class="form-control" id="sua-hd-luong" value="${hd.luong_thoa_thuan || 0}" min="0" step="500000" ${isTruongPhong ? 'disabled title="Trưởng phòng không được sửa mức lương thỏa thuận"' : ''} required>
          ${isTruongPhong ? '<small class="text-muted" style="font-size:11.5px">Chỉ Quản trị viên mới có quyền thay đổi mức lương thỏa thuận.</small>' : ''}
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label">Tệp hợp đồng đính kèm (Scan)</label>
          ${hd.tep_dinh_kem ? `
            <div style="margin-bottom:8px; padding:6px 10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; display:flex; align-items:center; justify-content:space-between; font-size:12px">
              <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:260px" title="${escapeHTML(hd.tep_dinh_kem)}">📎 ${escapeHTML(hd.tep_dinh_kem)}</span>
              <button type="button" class="btn btn-secondary btn-sm" style="font-size:11px; padding:2px 8px" onclick="moTepHopDong('${escapeHTML(hd.tep_dinh_kem)}')">👁️ Xem</button>
            </div>
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:12px; color:#ef4444; cursor:pointer; margin-bottom:8px">
              <input type="checkbox" id="sua-hd-xoa-tep"> 🗑️ Xóa tệp đính kèm hiện tại
            </label>
          ` : ''}
          <input type="file" class="form-control" id="sua-hd-tep" accept=".pdf,.doc,.docx,.png,.jpg">
          <small class="text-muted" style="font-size:11.5px">Chọn tệp mới nếu muốn thay thế (PDF, Word, Ảnh tối đa 10MB)</small>
        </div>
      </div>

      <div class="form-group mb-16">
        <label class="form-label">Ghi chú điều khoản bổ sung</label>
        <textarea class="form-control" id="sua-hd-ghi-chu" rows="2" placeholder="Ghi chú điều khoản riêng...">${escapeHTML(hd.ghi_chu || '')}</textarea>
      </div>
    </form>
  `;

  hienModal(`Chỉnh Sửa Hợp Đồng ${hd.so_hop_dong}`, body, `
    <button class="btn btn-secondary" onclick="dongModal()">Hủy bỏ</button>
    <button class="btn btn-primary" id="btn-submit-sua-hd">💾 Cập nhật hợp đồng</button>
  `, true);

  // Xử lý enable/disable ngày hết hạn theo loại hợp đồng
  const xuLyLoaiHDSua = () => {
    const loai = document.getElementById('sua-hd-loai').value;
    const hhInput = document.getElementById('sua-hd-ngay-hh');
    const hhGroup = document.getElementById('sua-hd-het-han-group');
    if (loai === 'khongXacDinhThoiHan') {
      hhInput.value = '';
      hhInput.disabled = true;
      hhGroup.style.opacity = '0.5';
    } else {
      hhInput.disabled = false;
      hhGroup.style.opacity = '1';
    }
  };
  document.getElementById('sua-hd-loai').addEventListener('change', xuLyLoaiHDSua);
  xuLyLoaiHDSua(); // Chạy ngay khi mở form

  document.getElementById('btn-submit-sua-hd').addEventListener('click', async () => {
    const soHD = document.getElementById('sua-hd-so-hd').value.trim() || hd.so_hop_dong || hd.ma_hop_dong;
    const loai = document.getElementById('sua-hd-loai').value;
    const cvId = document.getElementById('sua-hd-cv-id').value;
    const ngayKy = document.getElementById('sua-hd-ngay-ky').value;
    const ngayHL = document.getElementById('sua-hd-ngay-hl').value;
    const ngayHH = document.getElementById('sua-hd-ngay-hh').value;
    const luong = document.getElementById('sua-hd-luong').value;
    const ghiChu = document.getElementById('sua-hd-ghi-chu').value.trim();
    const xoaTep = document.getElementById('sua-hd-xoa-tep')?.checked || false;

    if (!ngayHL) return hienToast('Vui lòng chọn ngày bắt đầu hiệu lực', 'warning');
    if (loai !== 'khongXacDinhThoiHan' && !ngayHH) return hienToast('Vui lòng chọn ngày hết hạn cho hợp đồng có thời hạn', 'warning');
    if (ngayHH && ngayHH < ngayHL) return hienToast('Ngày hết hạn không được trước ngày bắt đầu hiệu lực', 'warning');
    if (luong !== '' && parseFloat(luong) < 0) return hienToast('Mức lương thỏa thuận không được để giá trị âm', 'warning');

    const fileEl = document.getElementById('sua-hd-tep');
    let tepDinhKem = null;

    if (fileEl.files && fileEl.files.length > 0) {
      const file = fileEl.files[0];
      const reader = new FileReader();
      const base64Promise = new Promise(res => {
        reader.onload = () => res(reader.result.split(',')[1]);
        reader.readAsDataURL(file);
      });
      const b64 = await base64Promise;
      const resFile = await window.api.hopDong.luuTep(file.name, b64);
      if (resFile.ok) {
        tepDinhKem = resFile.tenTep;
      } else {
        return hienToast(resFile.loi || 'Lỗi lưu tệp đính kèm mới', 'error');
      }
    }

    const btn = document.getElementById('btn-submit-sua-hd');
    btn.disabled = true;
    btn.textContent = 'Đang cập nhật...';

    const res = await window.api.hopDong.sua(id, {
      so_hop_dong: soHD,
      loai_hop_dong: loai,
      chuc_vu_id: cvId ? parseInt(cvId, 10) : null,
      ngay_ky: ngayKy || null,
      ngay_hieu_luc: ngayHL,
      ngay_het_han: ngayHH || null,
      luong_thoa_thuan: parseFloat(luong) || 0,
      tep_dinh_kem: tepDinhKem,
      xoa_tep: xoaTep,
      ghi_chu: ghiChu
    });

    if (res.ok) {
      hienToast(`Cập nhật hợp đồng ${soHD} thành công`, 'success');
      dongModal();
      taiLaiGiaoDienHopDongHienTai();
    } else {
      hienToast(res.loi || 'Cập nhật thất bại', 'error');
      btn.disabled = false;
      btn.textContent = '💾 Cập nhật hợp đồng';
    }
  });
}

// Mở tệp đính kèm
async function moTepHopDong(tenTep) {
  if (!tenTep) return;
  try {
    const res = await window.api.hopDong.moTep(tenTep);
    if (!res.ok) {
      hienToast(res.loi || 'Không thể mở tệp đính kèm', 'error');
    }
  } catch (err) {
    hienToast('Lỗi khi mở tệp: ' + err.message, 'error');
  }
}

// Expose toàn cục
window.taiTrangHopDong = taiTrangHopDong;
window.xemChiTietHopDong = xemChiTietHopDong;
window.hienModalThemHopDong = hienModalThemHopDong;
window.hienModalSuaHopDong = hienModalSuaHopDong;
window.hienModalGiaHanHopDong = hienModalGiaHanHopDong;
window.hienModalChamDutHopDong = hienModalChamDutHopDong;
window.moTepHopDong = moTepHopDong;
