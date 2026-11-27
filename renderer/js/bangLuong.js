/**
 * bangLuong.js - Quản lý Thu nhập & Bảng lương chuyên nghiệp cho HRM
 * Hỗ trợ chế độ làm việc 6 ngày/tuần, quản lý ngày lễ, phân tách OT riêng biệt,
 * bảo hiểm người lao động (10.5%), thuế TNCN và phiếu lương chi tiết.
 */

let danhSachBLGoc = [];
let thongTinThangBL = { isChotCong: false, isChotLuong: false };

function loaiBoDau(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

window.xoaTimKiemBL = function() {
  const inp = document.getElementById('bl-search');
  if (inp) {
    inp.value = '';
    apDungBoLocVaRenderBL();
    inp.focus();
  }
};

async function taiTrangBangLuong(params = {}) {
  const container = document.getElementById('bang-luong-page');
  const quyen     = window.trangThai.nguoiDung?.quyen;
  const canManage = quyen === 'admin';
  const canViewList = ['admin', 'truongphong', 'giamdoc'].includes(quyen);
  const bayGio  = new Date();
  let thangHT   = bayGio.getMonth(); // Mac dinh thang truoc (0-11) -> (1-12)
  let namHT     = bayGio.getFullYear();
  
  if (thangHT === 0) { // Neu thang hien tai la thang 1, thang truoc la thang 12 nam ngoai
    thangHT = 12;
    namHT--;
  }

  const dsNV = canViewList ? await window.api.nhanVien.layDanhSach() : [];
  const cs = await window.api.chinhSach.layHienTai();
  const tongTyLeBH = (parseFloat(cs.ty_le_bhxh_nv || 8) + parseFloat(cs.ty_le_bhyt_nv || 1.5) + parseFloat(cs.ty_le_bhtn_nv || 1)).toFixed(1);
  const cheDoText = cs.che_do_lam_viec === '5_NGAY' ? '5 ngày/tuần (Nghỉ T7, CN)' : '6 ngày/tuần (Nghỉ CN)';
  const soGioChuanText = parseFloat(cs.so_gio_chuan_ngay || 8).toFixed(1);

  container.innerHTML = `
    <div class="card" style="border-radius:14px; border:1px solid var(--n-200); box-shadow:0 1px 3px rgba(0,0,0,0.04)">
      <div class="card-header flex-between" style="border-bottom:1px solid var(--n-100); padding-bottom:14px; margin-bottom:16px">
        <div>
          <div class="card-title" style="font-size:16px; font-weight:800; color:var(--n-900)">
            <div class="card-title-icon" style="background:#e0f2fe; color:#0284c7">💰</div>
            Quản lý Thu nhập & Bảng lương
          </div>
          <div style="font-size:12px; color:var(--n-500); margin-top:2px; margin-left:36px" id="bl-policy-subtitle">
            Chế độ ${cheDoText} • Ca chuẩn ${(cs.gio_vao_chuan||'08:00:00').substring(0,5)} - ${(cs.gio_ra_chuan||'17:00:00').substring(0,5)} (${soGioChuanText}h/ngày) • BH NLĐ ${tongTyLeBH}% • Phụ cấp ${window.dinhDangTien(cs.phu_cap_mac_dinh||1000000)}
          </div>
        </div>
        ${canManage ? `
        <div class="flex gap-8">
          <button class="btn btn-secondary" id="btn-chinh-sach" style="border-radius:10px; font-weight:700; height:38px">⚙️ Chính sách & Ngày lễ</button>
          <button class="btn btn-success" id="btn-tinh-hang-loat" style="border-radius:10px; font-weight:700; height:38px">⚡ Tính lương tự động</button>
          <button class="btn btn-warning" id="btn-chot-hang-loat" style="border-radius:10px; font-weight:700; height:38px">💳 Thanh toán lương tháng</button>
        </div>
        ` : ''}
      </div>

      <!-- Banner Hien Thi Chinh Sach Ap Dung Hien Hanh -->
      <div id="bl-policy-banner" style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:9px 14px; margin-bottom:14px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; font-size:12px">
        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px">
          <span style="background:#e0f2fe; color:#0369a1; padding:3px 9px; border-radius:6px; font-weight:700">⚙️ Chính sách hiện hành:</span>
          <span style="font-weight:700; color:#0f172a">${cs.che_do_lam_viec === '5_NGAY' ? '5 ngày/tuần (T2 - T6)' : '6 ngày/tuần (T2 - T7)'}</span>
          <span style="color:#cbd5e1">|</span>
          <span>Ca làm: <strong>${(cs.gio_vao_chuan||'08:00:00').substring(0,5)} - ${(cs.gio_ra_chuan||'17:00:00').substring(0,5)}</strong> (${soGioChuanText}h/ngày)</span>
          <span style="color:#cbd5e1">|</span>
          <span>Hệ số OT: <strong>${parseFloat(cs.he_so_ot_ngay_thuong||1.5).toFixed(1)}x / ${parseFloat(cs.he_so_ot_ngay_nghi||2.0).toFixed(1)}x / ${parseFloat(cs.he_so_ot_ngay_le||3.0).toFixed(1)}x</strong></span>
          <span style="color:#cbd5e1">|</span>
          <span>Phụ cấp: <strong>${window.dinhDangTien(cs.phu_cap_mac_dinh||1000000)}</strong></span>
          <span style="color:#cbd5e1">|</span>
          <span>Thưởng CC: <strong>${window.dinhDangTien(cs.thuong_chuyen_can||2000000)}</strong></span>
        </div>
        ${canManage ? `
        <button class="btn btn-outline-primary" id="btn-banner-chinh-sach" style="font-size:11.5px; padding:3px 10px; border-radius:6px; font-weight:600; height:28px">
          ✏️ Chỉnh sửa cấu hình
        </button>
        ` : ''}
      </div>

      <!-- Toolbar Filter -->
      <div class="toolbar-filter-grid" style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:16px">
        <div style="display:inline-flex; align-items:center; gap:8px; flex-shrink:0">
          <select class="toolbar-select" id="bl-filter-thang" style="width:115px; min-width:115px" title="Chọn tháng tính lương"></select>
          <select class="toolbar-select" id="bl-filter-nam" style="width:105px; min-width:105px" title="Chọn năm tính lương"></select>
          <button class="btn btn-primary" id="btn-loc-bl" title="Xem bảng lương theo kỳ đã chọn" style="height:40px; padding:0 18px; border-radius:10px; font-weight:700; display:inline-flex; align-items:center; gap:6px; flex-shrink:0; cursor:pointer">
            <span>🔍</span> Xem
          </button>
        </div>

        ${canViewList ? `
        <div class="toolbar-search-wrap" style="flex:1 1 200px; min-width:180px; max-width:320px">
          <span class="toolbar-search-icon">🔍</span>
          <input type="text" class="toolbar-search-input" id="bl-search" placeholder="Tìm tên nhân viên, mã NV, chức vụ...">
        </div>

        <select class="toolbar-select" id="bl-filter-nv" style="flex:1 1 180px; min-width:170px; max-width:230px">
          <option value="">👤 Tất cả nhân viên</option>
          ${dsNV.map(nv => `<option value="${nv.id}" ${parseInt(params.nhanVienId) === nv.id ? 'selected' : ''}>${window.escapeHTML(nv.ho_ten)} (${nv.ma_nhan_vien})</option>`).join('')}
        </select>
        <select class="toolbar-select" id="bl-filter-tt" style="flex:1 1 140px; min-width:140px; max-width:180px">
          <option value="">⚡ Tất cả trạng thái</option>
          <option value="choThanhToan">⏳ Chờ thanh toán</option>
          <option value="daThanhToan">✅ Đã thanh toán</option>
        </select>
        <select class="toolbar-select" id="bl-filter-sort" style="flex:1 1 175px; min-width:175px; max-width:220px">
          <option value="">↕️ Sắp xếp lương</option>
          <option value="luong_desc">💰 Thực lĩnh: Cao đến Thấp</option>
          <option value="luong_asc">💵 Thực lĩnh: Thấp đến Cao</option>
          <option value="lcb_desc">📋 Lương CB: Cao đến Thấp</option>
          <option value="lcb_asc">📋 Lương CB: Thấp đến Cao</option>
          <option value="ten_asc">🔤 Tên NV: A - Z</option>
          <option value="ten_desc">🔤 Tên NV: Z - A</option>
        </select>
        ` : ''}
      </div>

      <!-- Tong hop nhanh (admin/giamdoc/truongphong) -->
      ${canViewList ? `<div id="bl-stats" style="margin-bottom:16px"></div>` : ''}

      <div class="table-wrap" style="border-radius:12px; border:1px solid var(--n-200); width:100%; overflow-x:auto; -webkit-overflow-scrolling:touch">
        <table class="data-table" style="width:100%; min-width:1050px; table-layout:fixed">
          <thead><tr>
            ${canViewList ? '<th style="width:17%; min-width:155px; text-align:left; cursor:pointer" id="th-sort-nv" title="Bấm để sắp xếp theo tên nhân sự">Hồ sơ nhân sự <span id="bl-sort-icon-ten" style="font-size:10px; opacity:0.6">↕️</span></th>' : '<th style="width:12%; min-width:100px; text-align:center">Kỳ lương</th>'}
            <th style="width:6.5%; min-width:65px; text-align:center">Ngày công</th>
            <th style="width:10.5%; min-width:100px; text-align:right">Lương theo công</th>
            <th style="width:9%; min-width:85px; text-align:right">Tiền OT</th>
            <th style="width:9.5%; min-width:90px; text-align:right">Thưởng & PC</th>
            <th style="width:9.5%; min-width:90px; text-align:right">BH & Thuế</th>
            <th style="width:11.5%; min-width:110px; text-align:right; cursor:pointer" id="th-sort-thuc-linh" title="Bấm để sắp xếp theo Thực lĩnh">Thực lĩnh <span id="bl-sort-icon-luong" style="font-size:10px; opacity:0.6">↕️</span></th>
            <th style="width:11.5%; min-width:110px; text-align:center">Trạng thái</th>
            <th class="bl-col-actions" style="width:15%; min-width:145px; text-align:center">Thao tác</th>
          </tr></thead>
          <tbody id="bl-table-body">
            <tr><td colspan="9" style="text-align:center;padding:24px">
              <p class="text-muted">Chọn tháng và nhấn "Xem"</p>
            </td></tr>
          </tbody>
        </table>
      </div>

      <!-- Footer đếm số lượng & trạng thái sắp xếp -->
      <div class="table-footer flex-between mt-12" style="font-size:12.5px; color:var(--text-muted); display:flex; justify-content:space-between; align-items:center; padding:4px 8px">
        <div id="bl-count-info">Hiển thị <strong>0</strong> nhân sự</div>
        <div id="bl-sort-info" style="font-size:11.5px; color:#64748b">Sắp xếp: Mặc định</div>
      </div>
    </div>
  `;

  // Events
  document.getElementById('btn-loc-bl').addEventListener('click', taiDanhSachBL);
  document.getElementById('bl-filter-tt')?.addEventListener('change', taiDanhSachBL);
  document.getElementById('bl-filter-nv')?.addEventListener('change', taiDanhSachBL);
  document.getElementById('bl-filter-thang')?.addEventListener('change', taiDanhSachBL);
  document.getElementById('bl-filter-nam')?.addEventListener('change', taiDanhSachBL);

  // Search input debounced
  document.getElementById('bl-search')?.addEventListener('input', window.debounce(() => {
    apDungBoLocVaRenderBL();
  }, 250));

  document.getElementById('bl-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      taiDanhSachBL();
    }
  });

  // Sort dropdown
  document.getElementById('bl-filter-sort')?.addEventListener('change', () => {
    apDungBoLocVaRenderBL();
  });

  // Table header clicks
  document.getElementById('th-sort-thuc-linh')?.addEventListener('click', () => {
    const sel = document.getElementById('bl-filter-sort');
    if (!sel) return;
    if (sel.value === 'luong_desc') {
      sel.value = 'luong_asc';
    } else if (sel.value === 'luong_asc') {
      sel.value = '';
    } else {
      sel.value = 'luong_desc';
    }
    apDungBoLocVaRenderBL();
  });

  document.getElementById('th-sort-lcb')?.addEventListener('click', () => {
    const sel = document.getElementById('bl-filter-sort');
    if (!sel) return;
    if (sel.value === 'lcb_desc') {
      sel.value = 'lcb_asc';
    } else if (sel.value === 'lcb_asc') {
      sel.value = '';
    } else {
      sel.value = 'lcb_desc';
    }
    apDungBoLocVaRenderBL();
  });

  document.getElementById('th-sort-nv')?.addEventListener('click', () => {
    const sel = document.getElementById('bl-filter-sort');
    if (!sel) return;
    if (sel.value === 'ten_asc') {
      sel.value = 'ten_desc';
    } else if (sel.value === 'ten_desc') {
      sel.value = '';
    } else {
      sel.value = 'ten_asc';
    }
    apDungBoLocVaRenderBL();
  });

  // Khoi tao ky du lieu
  const dataKy = await window.api.bangLuong.layKyDuLieu();
  window.initKyDuLieuSelects(dataKy, 'bl-filter-nam', 'bl-filter-thang');

  await taiDanhSachBL();

  if (canManage) {
    document.getElementById('btn-chinh-sach')?.addEventListener('click', hienModalChinhSach);
    document.getElementById('btn-banner-chinh-sach')?.addEventListener('click', () => hienModalChinhSach('cs'));

    document.getElementById('btn-tinh-hang-loat')?.addEventListener('click', async () => {
      const thang = parseInt(document.getElementById('bl-filter-thang').value);
      const nam   = parseInt(document.getElementById('bl-filter-nam').value);

      if (thongTinThangBL.isChotLuong) {
        window.hienToast(`Bảng lương tháng ${thang}/${nam} đã bị khóa sổ. Không thể tính lương tự động khi bảng lương đang khóa! Vui lòng mở khóa sổ bảng lương trước nếu muốn tính lại.`, 'warning');
        return;
      }

      window.xacNhan(
        'Khởi tạo bảng lương tự động?',
        `Hệ thống sẽ tính toán lại bảng thu nhập tháng ${thang}/${nam} cho toàn bộ nhân sự dựa trên chính sách làm việc hiện hành, ngày lễ hưởng lương, tính bảo hiểm 10.5% và thuế TNCN lũy tiến.`,
        async () => {
          const kq = await window.api.bangLuong.tinhHangLoat(thang, nam);
          if (kq.ok) {
            window.hienToast(`Tính lương thành công cho ${kq.data.thanhCong} nhân viên!`, 'success');
            taiDanhSachBL();
          } else {
            window.hienToast(kq.loi, 'error');
          }
        }
      );
    });

    document.getElementById('btn-chot-hang-loat')?.addEventListener('click', async () => {
      const thang = parseInt(document.getElementById('bl-filter-thang').value);
      const nam   = parseInt(document.getElementById('bl-filter-nam').value);
      
      const isChotLuong = thongTinThangBL.isChotLuong;

      // Ràng buộc thời gian: Chỉ cho phép khóa sổ / thanh toán lương hoặc mở khóa sổ lương trong 3 ngày đầu (1-3) hàng tháng
      const bayGio = new Date();
      const ngayHT = bayGio.getDate();
      const thangHT = bayGio.getMonth() + 1;
      const namHT = bayGio.getFullYear();
      const pad2 = n => String(n).padStart(2, '0');

      if (ngayHT < 1 || ngayHT > 3) {
        window.hienToast(
          `Quy định: Chỉ được phép ${isChotLuong ? 'mở khóa sổ lương' : 'khóa sổ / thanh toán lương'} trong 3 ngày đầu (từ ngày 01 đến ngày 03) hàng tháng. Hôm nay là ngày ${pad2(ngayHT)}/${pad2(thangHT)}/${namHT}, không nằm trong khoảng thời gian cho phép.`,
          'error'
        );
        return;
      }

      // Nếu tháng đã chốt lương -> Hỗ trợ Mở khóa sổ lương để test lại
      if (isChotLuong) {
        window.xacNhan(
          'Mở khóa sổ bảng lương?',
          `Bảng lương tháng ${thang}/${nam} hiện đã chốt. Bạn có muốn mở khóa sổ để chuyển các bản ghi về "Chờ thanh toán" và tiếp tục tính toán / điều chỉnh?`,
          async () => {
            const kq = await window.api.bangLuong.moKhoaHangLoat(thang, nam);
            if (kq.ok) {
              window.hienToast(`Đã mở khóa sổ bảng lương tháng ${thang}/${nam}!`, 'success');
              taiDanhSachBL();
            } else {
              window.hienToast(kq.loi, 'error');
            }
          }
        );
        return;
      }

      window.xacNhan(
        'Xác nhận Thanh toán & Khóa sổ lương?',
        `Tất cả bản ghi lương đang chờ thanh toán trong tháng ${thang}/${nam} sẽ được chuyển sang trạng thái "Đã thanh toán". Sau khi thanh toán, dữ liệu sẽ được khóa sổ và bảo vệ an toàn.`,
        async () => {
          const kq = await window.api.bangLuong.chotHangLoat(thang, nam);
          if (kq.ok) {
            window.hienToast(`Đã thanh toán và khóa sổ bảng lương tháng ${thang}/${nam}!`, 'success');
            taiDanhSachBL();
          } else {
            window.hienToast(kq.loi, 'error');
          }
        }
      );
    });
  }

  // NV tu dong xem luong ca nhan
  if (!canViewList) taiDanhSachBL();
}

async function taiDanhSachBL() {
  const body    = document.getElementById('bl-table-body');
  const statsEl = document.getElementById('bl-stats');
  const quyen   = window.trangThai.nguoiDung?.quyen;
  const canManage = quyen === 'admin';
  const canViewList = ['admin', 'truongphong', 'giamdoc'].includes(quyen);
  if (!body) return;

  const cols = 9;
  body.innerHTML = `<tr><td colspan="${cols}" style="text-align:center;padding:24px"><div class="spinner" style="margin:0 auto"></div></td></tr>`;

  const thang  = parseInt(document.getElementById('bl-filter-thang')?.value) || (new Date().getMonth()+1);
  const nam    = parseInt(document.getElementById('bl-filter-nam')?.value)   || new Date().getFullYear();
  const nvId   = canViewList
    ? (document.getElementById('bl-filter-nv')?.value || '')
    : (window.trangThai.nguoiDung?.nhan_vien_id || '');
  const tt     = canViewList ? (document.getElementById('bl-filter-tt')?.value || '') : '';
  const tuKhoa = (document.getElementById('bl-search')?.value || '').trim();
  const sapXep = document.getElementById('bl-filter-sort')?.value || '';

  const filter = { thang, nam };
  if (nvId)   filter.nhanVienId = parseInt(nvId);
  if (tt)     filter.trangThai   = tt;
  if (tuKhoa) filter.tuKhoa     = tuKhoa;
  if (sapXep) filter.sapXep     = sapXep;

  try {
    const ds = await window.api.bangLuong.layDanhSach(filter);

    // Thong ke tong (admin, giamdoc, truongphong)
    if (canViewList && statsEl) {
      const baoCao = await window.api.bangLuong.baoCao(thang, nam);
      statsEl.innerHTML = baoCao ? `
        <div class="kpi-stats-grid">
          <div class="kpi-stat-card blue" title="Tổng số nhân sự có trong kỳ lương">
            <div class="kpi-stat-info">
              <div class="kpi-stat-label">Nhân sự nhận lương</div>
              <div class="kpi-stat-num" style="color:#0284c7">${baoCao.tong_nhan_vien || 0}</div>
              <div class="kpi-stat-sub">Cán bộ, nhân viên</div>
            </div>
            <div class="kpi-stat-icon-wrap" style="background:#e0f2fe; color:#0284c7">👥</div>
          </div>

          <div class="kpi-stat-card green" title="Tổng quỹ lương thực lĩnh cần chi trả">
            <div class="kpi-stat-info">
              <div class="kpi-stat-label">Tổng quỹ thực lĩnh</div>
              <div class="kpi-stat-num" style="color:#16a34a; font-size:20px">${window.dinhDangTien(baoCao.tong_chi_luong)}</div>
              <div class="kpi-stat-sub">Tổng thực chi kỳ này</div>
            </div>
            <div class="kpi-stat-icon-wrap" style="background:#dcfce7; color:#16a34a">💰</div>
          </div>

          <div class="kpi-stat-card purple" title="Tổng tiền làm thêm giờ tách riêng">
            <div class="kpi-stat-info">
              <div class="kpi-stat-label">Tổng tiền làm thêm (OT)</div>
              <div class="kpi-stat-num" style="color:#7c3aed; font-size:20px">${window.dinhDangTien(baoCao.tong_luong_ot || 0)}</div>
              <div class="kpi-stat-sub">Chi trả OT tách riêng</div>
            </div>
            <div class="kpi-stat-icon-wrap" style="background:#f5f3ff; color:#7c3aed">⏰</div>
          </div>

          <div class="kpi-stat-card amber" title="Tổng bảo hiểm và thuế khấu trừ">
            <div class="kpi-stat-info">
              <div class="kpi-stat-label">Tổng BH & Thuế TNCN</div>
              <div class="kpi-stat-num" style="color:#d97706; font-size:20px">${window.dinhDangTien((parseFloat(baoCao.tong_bao_hiem)||0) + (parseFloat(baoCao.tong_thue_tncn)||0))}</div>
              <div class="kpi-stat-sub">BH 10.5% + Thuế lũy tiến</div>
            </div>
            <div class="kpi-stat-icon-wrap" style="background:#fef3c7; color:#d97706">🛡️</div>
          </div>
        </div>
      ` : '';
    }

    // Lay trạng thái tháng
    const stt = await window.api.chamCong.layTrangThaiThang(thang, nam);
    const isChotCong  = stt && stt.chot_cong;
    const isChotLuong = stt && stt.chot_luong;
    thongTinThangBL = { isChotCong, isChotLuong };

    // Cap nhat UI Buttons
    if (canManage) {
      const btnTinh = document.getElementById('btn-tinh-hang-loat');
      const btnChot = document.getElementById('btn-chot-hang-loat');
      
      if (btnTinh) {
        if (isChotLuong) {
          btnTinh.disabled = true;
          btnTinh.title = 'Bảng lương tháng này đã bị khóa sổ. Không thể tính lương tự động khi bảng lương đang khóa!';
          btnTinh.style.opacity = '0.4';
          btnTinh.style.cursor = 'not-allowed';
        } else {
          btnTinh.disabled = false;
          btnTinh.title = '⚡ Tính lương tự động cho toàn bộ nhân sự';
          btnTinh.style.opacity = '1';
          btnTinh.style.cursor = 'pointer';
        }
      }
      if (btnChot) {
        btnChot.disabled = false;
        btnChot.innerHTML = isChotLuong ? '🔓 Mở khóa sổ lương' : '💳 Thanh toán lương tháng';
        btnChot.className = isChotLuong ? 'btn btn-secondary' : 'btn btn-primary';
        btnChot.style.opacity = '1';
      }
    }

    danhSachBLGoc = ds || [];
    apDungBoLocVaRenderBL();

  } catch (err) {
    body.innerHTML = `<tr><td colspan="${cols}"><div class="empty-state"><p>${err.message}</p></div></td></tr>`;
  }
}

function apDungBoLocVaRenderBL() {
  const body = document.getElementById('bl-table-body');
  const countEl = document.getElementById('bl-count-info');
  const sortInfoEl = document.getElementById('bl-sort-info');
  const quyen = window.trangThai.nguoiDung?.quyen;
  const canManage = quyen === 'admin';
  const canViewList = ['admin', 'truongphong', 'giamdoc'].includes(quyen);
  if (!body) return;

  const cols = 9;
  const isChotLuong = thongTinThangBL.isChotLuong;
  const tuKhoa = (document.getElementById('bl-search')?.value || '').trim();
  const sapXep = document.getElementById('bl-filter-sort')?.value || '';

  let dsHienThi = [...danhSachBLGoc];

  // 1. Loc tim kiem client-side
  if (tuKhoa) {
    const kwNorm = loaiBoDau(tuKhoa);
    dsHienThi = dsHienThi.filter(bl => {
      const hoTen = loaiBoDau(bl.ho_ten || '');
      const maNV = loaiBoDau(bl.ma_nhan_vien || '');
      const chucVu = loaiBoDau(bl.ten_chuc_vu || '');
      const phongBan = loaiBoDau(bl.ten_phong_ban || '');
      return hoTen.includes(kwNorm) || maNV.includes(kwNorm) || chucVu.includes(kwNorm) || phongBan.includes(kwNorm);
    });
  }

  // 2. Sap xep
  if (sapXep === 'luong_asc') {
    dsHienThi.sort((a, b) => (parseFloat(a.tong_luong) || 0) - (parseFloat(b.tong_luong) || 0));
  } else if (sapXep === 'luong_desc') {
    dsHienThi.sort((a, b) => (parseFloat(b.tong_luong) || 0) - (parseFloat(a.tong_luong) || 0));
  } else if (sapXep === 'lcb_asc') {
    dsHienThi.sort((a, b) => (parseFloat(a.luong_co_ban) || 0) - (parseFloat(b.luong_co_ban) || 0));
  } else if (sapXep === 'lcb_desc') {
    dsHienThi.sort((a, b) => (parseFloat(b.luong_co_ban) || 0) - (parseFloat(a.luong_co_ban) || 0));
  } else if (sapXep === 'ten_asc') {
    dsHienThi.sort((a, b) => (a.ho_ten || '').localeCompare(b.ho_ten || '', 'vi'));
  } else if (sapXep === 'ten_desc') {
    dsHienThi.sort((a, b) => (b.ho_ten || '').localeCompare(a.ho_ten || '', 'vi'));
  }

  // 3. Cap nhat sort icons tren tieu de cot
  const iconLuong = document.getElementById('bl-sort-icon-luong');
  const iconLcb = document.getElementById('bl-sort-icon-lcb');
  const iconTen = document.getElementById('bl-sort-icon-ten');

  if (iconLuong) iconLuong.textContent = sapXep === 'luong_asc' ? '▲' : (sapXep === 'luong_desc' ? '▼' : '↕️');
  if (iconLcb) iconLcb.textContent = sapXep === 'lcb_asc' ? '▲' : (sapXep === 'lcb_desc' ? '▼' : '↕️');
  if (iconTen) iconTen.textContent = sapXep === 'ten_asc' ? '▲' : (sapXep === 'ten_desc' ? '▼' : '↕️');

  if (sortInfoEl) {
    const mapSortText = {
      luong_asc: '💵 Sắp xếp: Thực lĩnh thấp → cao',
      luong_desc: '💰 Sắp xếp: Thực lĩnh cao → thấp',
      lcb_asc: '📋 Sắp xếp: Lương CB thấp → cao',
      lcb_desc: '📋 Sắp xếp: Lương CB cao → thấp',
      ten_asc: '🔤 Sắp xếp: Tên nhân sự A → Z',
      ten_desc: '🔤 Sắp xếp: Tên nhân sự Z → A',
    };
    sortInfoEl.textContent = mapSortText[sapXep] || 'Sắp xếp: Mặc định';
  }

  // 4. Cap nhat counter
  if (countEl) {
    if (tuKhoa) {
      countEl.innerHTML = `Tìm thấy <strong>${dsHienThi.length}</strong> / <strong>${danhSachBLGoc.length}</strong> nhân sự (Khớp: "<em>${window.escapeHTML(tuKhoa)}</em>")`;
    } else {
      countEl.innerHTML = `Hiển thị <strong>${dsHienThi.length}</strong> nhân sự trong kỳ lương`;
    }
  }

  // 5. Render rows
  if (dsHienThi.length === 0) {
    if (tuKhoa) {
      body.innerHTML = `<tr><td colspan="${cols}"><div class="empty-state" style="padding:28px 16px"><div class="empty-icon">🔍</div><h3 style="font-size:15px;margin-bottom:6px">Không tìm thấy nhân sự phù hợp</h3><p class="text-muted" style="margin-bottom:12px">Không có kết quả nào khớp với từ khóa "<strong>${window.escapeHTML(tuKhoa)}</strong>".</p><button class="btn btn-sm btn-outline-primary" onclick="window.xoaTimKiemBL()">✕ Xóa bộ lọc tìm kiếm</button></div></td></tr>`;
    } else {
      body.innerHTML = `<tr><td colspan="${cols}"><div class="empty-state"><div class="empty-icon">💰</div><h3>Chưa có dữ liệu bảng lương</h3><p>${!thongTinThangBL.isChotCong ? '<span class="text-danger">Vui lòng sang trang Chấm công để "Khóa biểu công" trước.</span>' : 'Hãy sử dụng "Tính lương tự động" để tạo dữ liệu'}</p></div></td></tr>`;
    }
    return;
  }

  body.innerHTML = dsHienThi.map(bl => {
    const isPaid = bl.trang_thai === 'daThanhToan';
    const ttBadge = isPaid
      ? '<span class="badge badge-success no-dot" style="font-size:11px">✅ Đã thanh toán</span>'
      : '<span class="badge badge-warning no-dot" style="font-size:11px">⏳ Chờ thanh toán</span>';

    const thucLinh = bl.tong_luong || 0;
    const thucLinhColor = thucLinh > 0 ? '#0f766e' : '#ef4444';
    const thucLinhBg = thucLinh > 0 ? '#f0fdfa' : '#fef2f2';

    const tongBaoHiem = (parseFloat(bl.bhxh_nv) || 0) + (parseFloat(bl.bhyt_nv) || 0) + (parseFloat(bl.bhtn_nv) || 0);
    const thueTNCN = parseFloat(bl.thue_tncn) || 0;
    const tongBHTax = tongBaoHiem + thueTNCN;

    const thuongVaPC = (parseFloat(bl.phu_cap) || 0) + (parseFloat(bl.thuong_chuyen_can) || 0) + (parseFloat(bl.thuong) || 0);
    const luongOT = parseFloat(bl.luong_ot) || 0;
    const soGioOT = parseFloat(bl.so_gio_ot) || 0;
    const luongTheoCong = parseFloat(bl.luong_theo_cong) || (bl.so_ngay_lam * (bl.luong_co_ban / (bl.ngay_cong_chuan || 26)));

    return `
      <tr ${canManage && !isChotLuong ? `class="clickable-row" onclick="hienPhieuLuong(${bl.id})"` : ''}>
        ${canViewList ? `<td>
          <div style="font-weight:700;font-size:13px;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${window.escapeHTML(bl.ho_ten)}">
            ${window.escapeHTML(bl.ho_ten)}
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            ${bl.ma_nhan_vien} · ${bl.ten_chuc_vu || '...'} · <span style="color:#64748b;font-weight:500">LCB: ${window.dinhDangTien(bl.luong_co_ban)}</span>
          </div>
        </td>` : `<td style="text-align:center">
          <span style="font-size:11.5px;font-weight:700;background:#eff6ff;color:#2563eb;padding:2px 6px;border-radius:4px;white-space:nowrap">
            T${bl.thang}/${bl.nam}
          </span>
        </td>`}
        <td style="text-align:center">
          <span style="font-size:11.5px;font-weight:700;background:#f1f5f9;color:#475569;padding:2px 6px;border-radius:4px" title="Công tính lương: ${bl.cong_tinh_luong || bl.so_ngay_lam} / Chuẩn: ${bl.ngay_cong_chuan || 26}">
            ${bl.cong_tinh_luong || bl.so_ngay_lam}/${bl.ngay_cong_chuan || 26}
          </span>
        </td>
        <td style="text-align:right;font-weight:600;font-size:12.5px;white-space:nowrap;overflow:visible;color:#0284c7">
          ${window.dinhDangTien(luongTheoCong)}
        </td>
        <td style="text-align:right;font-weight:600;font-size:12.5px;white-space:nowrap;overflow:visible;color:#7c3aed">
          ${luongOT > 0 ? `+${window.dinhDangTien(luongOT)}${soGioOT > 0 ? `<div style="font-size:10px;color:#9333ea;font-weight:500">⚡ ${soGioOT}h</div>` : ''}` : '—'}
        </td>
        <td style="text-align:right;color:#16a34a;font-weight:600;font-size:12.5px;white-space:nowrap;overflow:visible">
          ${thuongVaPC > 0 ? '+' + window.dinhDangTien(thuongVaPC) : '—'}
        </td>
        <td style="text-align:right;color:#ef4444;font-weight:600;font-size:12.5px;white-space:nowrap;overflow:visible" title="BH (10.5%): ${window.dinhDangTien(tongBaoHiem)}, Thuế: ${window.dinhDangTien(thueTNCN)}">
          ${tongBHTax > 0 ? '-' + window.dinhDangTien(tongBHTax) : '—'}
        </td>
        <td style="text-align:right;overflow:visible;white-space:nowrap">
          <div style="font-weight:800;font-size:13px;color:${thucLinhColor};background:${thucLinhBg};padding:3px 8px;border-radius:6px;display:inline-block;white-space:nowrap">
            ${window.dinhDangTien(thucLinh)}
          </div>
        </td>
        <td style="text-align:center">${ttBadge}</td>
        <td onclick="event.stopPropagation()" class="bl-col-actions" style="text-align:center; padding:6px 4px; overflow:visible; white-space:nowrap">
          <div class="table-actions" style="justify-content:center; gap:5px; flex-wrap:nowrap; display:inline-flex; align-items:center">
            <button class="bl-action-btn print" title="Xem chi tiết & In phiếu lương" onclick="hienPhieuLuong(${bl.id})">
              🧾 <span>In phiếu</span>
            </button>
            ${canManage && !isChotLuong && bl.trang_thai !== 'daThanhToan' ? `
              <button class="bl-action-btn pay" title="Xác nhận thanh toán lương cho nhân viên" onclick="xacNhanThanhToan(${bl.id}, '${window.escapeHTML(bl.ho_ten)}')">
                💳 <span>Chi trả</span>
              </button>
            ` : ''}
            ${canManage && !isChotLuong ? `
              <button class="bl-action-btn delete" title="Xóa dòng lương của nhân viên này" onclick="xoaYeuCauBL(${bl.id})">
                🗑️
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

async function xacNhanThanhToan(id, hoTen = '') {
  const ten = hoTen ? ` cho nhân viên ${hoTen}` : '';
  window.xacNhan(
    'Xác nhận thanh toán lương?',
    `Xác nhận đã thanh toán lương${ten}? Trạng thái sẽ chuyển thành "Đã thanh toán".`,
    async () => {
      const kq = await window.api.bangLuong.capNhatTrangThai(id, 'daThanhToan');
      if (kq.ok) {
        window.hienToast('Đã thanh toán lương thành công!', 'success');
        taiDanhSachBL();
      } else {
        window.hienToast(kq.loi || 'Không thể cập nhật trạng thái', 'error');
      }
    }
  );
}

function xoaYeuCauBL(id) {
  window.xacNhan('Xóa bảng lương?', 'Hành động này không thể hoàn tác.', async () => {
    const kq = await window.api.bangLuong.xoa(id);
    if (kq.ok) {
      window.hienToast('Đã xóa!', 'success');
      taiDanhSachBL();
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}

/**
 * Hiển thị Modal Cấu hình Chính sách Công ty & Quản lý Ngày lễ
 */
async function hienModalChinhSach(activeTab = 'cs') {
  const cs = await window.api.chinhSach.layHienTai();
  const namHienTai = new Date().getFullYear();
  const now = new Date();
  const homNayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const dsNgayLe = await window.api.ngayLe.layDanhSach(namHienTai);

  function formatNgayLe(ngayStr) {
    if (!ngayStr) return '—';
    const p = String(ngayStr).split('T')[0].split('-');
    if (p.length !== 3) return window.dinhDangNgay(ngayStr);
    const d = new Date(parseInt(p[0]), parseInt(p[1]) - 1, parseInt(p[2]));
    const thuArr = ['CN', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const thu = thuArr[d.getDay()] || '';
    return `${thu}, ${p[2]}/${p[1]}/${p[0]}`;
  }

  function taoRowsHtml(danhSach) {
    if (!danhSach || !danhSach.length) {
      return `<tr><td colspan="5" style="text-align:center;padding:18px;color:#94a3b8;font-style:italic">Chưa có ngày lễ nào được khai báo trong khoảng thời gian này</td></tr>`;
    }
    return danhSach.map(nl => {
      const ngayStr = String(nl.ngay).split('T')[0];
      const daQua = Boolean(nl.da_qua || (ngayStr && ngayStr < homNayStr));
      const thaoTacHtml = daQua
        ? `<span class="badge" style="background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:4px" title="Ngày lễ trong quá khứ đã áp dụng tính công & lương lịch sử, không thể chỉnh sửa hoặc xóa">🔒 Đã qua</span>`
        : `<div style="display:inline-flex;gap:6px;justify-content:center">
             <button class="btn-action-table" onclick="batDauSuaNgayLe(${nl.id}, '${window.escapeHTML(nl.ten_ngay_le)}', '${ngayStr}', '${window.escapeHTML(nl.ghi_chu || '')}')" title="Chỉnh sửa ngày lễ">✏️</button>
             <button class="btn-action-table delete" onclick="xoaNgayLe(${nl.id})" title="Xóa ngày lễ">🗑️</button>
           </div>`;

      return `
        <tr style="${daQua ? 'background:#fafbfc;color:#64748b' : ''}">
          <td style="padding:8px 10px;font-weight:600;white-space:nowrap">${formatNgayLe(ngayStr)}</td>
          <td style="padding:8px 10px;font-weight:${daQua ? '500' : '600'};color:${daQua ? '#475569' : '#0f172a'}">${window.escapeHTML(nl.ten_ngay_le)}</td>
          <td style="padding:8px 10px;text-align:center">
            <span class="badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;padding:3px 8px;border-radius:10px;font-size:11px;font-weight:600" title="Theo Điều 112 BLLĐ 2019: Nghỉ hưởng 100% lương cơ bản (1 công)">
              Nghỉ hưởng 100% lương
            </span>
          </td>
          <td style="padding:8px 10px;font-size:12px;color:#64748b">${window.escapeHTML(nl.ghi_chu || '—')}</td>
          <td style="padding:8px 10px;text-align:center">${thaoTacHtml}</td>
        </tr>
      `;
    }).join('');
  }

  const ngayLeRowsHtml = taoRowsHtml(dsNgayLe);

  window.moModal(`⚙️ Cấu hình Chính sách Làm việc, Tiền lương & Ngày lễ`, `
    <div style="font-size:13px">
      <!-- Nav Tabs -->
      <div style="display:flex;gap:8px;border-bottom:2px solid var(--n-200);margin-bottom:14px">
        <button type="button" class="btn btn-secondary ${activeTab === 'cs' ? 'active' : ''}" id="tab-btn-cs" onclick="chuyenTabCS('cs')" style="border-bottom-left-radius:0;border-bottom-right-radius:0">📋 Chính sách chế độ & Tiền lương</button>
        <button type="button" class="btn btn-secondary ${activeTab === 'nl' ? 'active' : ''}" id="tab-btn-nl" onclick="chuyenTabCS('nl')" style="border-bottom-left-radius:0;border-bottom-right-radius:0">🎉 Danh mục Ngày lễ</button>
      </div>

      <!-- Tab 1: Chinh sach -->
      <div id="tab-pane-cs" style="${activeTab === 'cs' ? 'display:block' : 'display:none'}">
        <div style="background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:12px;border:1px solid #e2e8f0">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <div style="font-weight:700;color:#0f172a">1. Lịch làm việc tiêu chuẩn</div>
            <span style="font-size:11.5px;color:#64748b;font-weight:600">Ràng buộc: 1h - 12h/ngày</span>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Chế độ làm việc</label>
              <select class="form-control" id="cs-che-do">
                <option value="6_NGAY" ${cs.che_do_lam_viec==='6_NGAY'?'selected':''}>6 ngày/tuần (Thứ 2 đến Thứ 7, nghỉ CN)</option>
                <option value="5_NGAY" ${cs.che_do_lam_viec==='5_NGAY'?'selected':''}>5 ngày/tuần (Thứ 2 đến Thứ 6, nghỉ T7, CN)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Giờ vào chuẩn (Bắt đầu ca)</label>
              <input type="time" class="form-control" id="cs-gio-vao" required value="${(cs.gio_vao_chuan||'08:00:00').substring(0,5)}">
            </div>
            <div class="form-group">
              <label class="form-label">Giờ ra chuẩn (Tan ca)</label>
              <input type="time" class="form-control" id="cs-gio-ra" required value="${(cs.gio_ra_chuan||'17:00:00').substring(0,5)}">
            </div>
            <div class="form-group">
              <label class="form-label">Giờ nghỉ trưa</label>
              <div style="display:flex;gap:4px;align-items:center">
                <input type="time" class="form-control" id="cs-nghi-trua-dau" required value="${(cs.nghi_trua_bat_dau||'12:00:00').substring(0,5)}" title="Bắt đầu nghỉ trưa">
                <span>→</span>
                <input type="time" class="form-control" id="cs-nghi-trua-cuoi" required value="${(cs.nghi_trua_ket_thuc||'13:00:00').substring(0,5)}" title="Kết thúc nghỉ trưa">
              </div>
            </div>
          </div>
          <!-- Live Preview Box -->
          <div id="cs-live-preview-box" style="margin-top:10px;padding:8px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;font-size:12.5px;font-weight:600;color:#166534;display:flex;align-items:center;gap:6px">
            <span id="cs-live-icon">⏱️</span>
            <span id="cs-live-text">Thời gian làm việc chuẩn: ${parseFloat(cs.so_gio_chuan_ngay||8).toFixed(2)} giờ/ngày</span>
          </div>
        </div>

        <div style="background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:12px;border:1px solid #e2e8f0">
          <div style="font-weight:700;color:#0f172a;margin-bottom:8px">2. Hệ số Làm thêm giờ (OT) & Đãi ngộ</div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">OT ngày thường</label>
              <input type="number" step="0.1" min="1.5" max="5.0" class="form-control" id="cs-he-so-ot-thuong" value="${cs.he_so_ot_ngay_thuong || 1.5}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Tối thiểu 1.50 (150% - Đ.98 BLLĐ)</div>
            </div>
            <div class="form-group">
              <label class="form-label">OT ngày nghỉ tuần</label>
              <input type="number" step="0.1" min="2.0" max="5.0" class="form-control" id="cs-he-so-ot-nghi" value="${cs.he_so_ot_ngay_nghi || 2.0}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Tối thiểu 2.00 (200% - Đ.98 BLLĐ)</div>
            </div>
            <div class="form-group">
              <label class="form-label">OT ngày lễ (Theo Điều 98 BLLĐ)</label>
              <input type="number" step="0.1" min="3.0" max="5.0" class="form-control" id="cs-he-so-ot-le" value="${cs.he_so_ot_ngay_le || 3.0}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Tối thiểu 3.00 (300% - Đ.98 BLLĐ)</div>
            </div>
            <div class="form-group">
              <label class="form-label">Phụ cấp mặc định (VNĐ)</label>
              <input type="number" min="0" step="50000" class="form-control" id="cs-phu-cap" value="${cs.phu_cap_mac_dinh || 1000000}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Không được âm (>= 0 đ)</div>
            </div>
            <div class="form-group">
              <label class="form-label">Thưởng chuyên cần (VNĐ)</label>
              <input type="number" min="0" step="50000" class="form-control" id="cs-thuong-cc" value="${cs.thuong_chuyen_can || 2000000}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Không được âm (>= 0 đ)</div>
            </div>
            <div class="form-group">
              <label class="form-label">Phạt vắng mặt không phép (VNĐ/ngày)</label>
              <input type="number" min="0" step="10000" class="form-control" id="cs-phat-nghi" value="${cs.phat_nghi_khong_phep || 300000}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Không được âm (>= 0 đ)</div>
            </div>
          </div>
        </div>

        <div style="background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0">
          <div style="font-weight:700;color:#0f172a;margin-bottom:8px">3. Tỷ lệ Bảo hiểm NLĐ & Giảm trừ thuế TNCN</div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">BHXH NLĐ (%)</label>
              <input type="number" step="0.1" min="0" max="100" class="form-control" id="cs-bhxh" value="${cs.ty_le_bhxh_nv || 8.0}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">0% - 100% (Chuẩn: 8.0%)</div>
            </div>
            <div class="form-group">
              <label class="form-label">BHYT NLĐ (%)</label>
              <input type="number" step="0.1" min="0" max="100" class="form-control" id="cs-bhyt" value="${cs.ty_le_bhyt_nv || 1.5}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">0% - 100% (Chuẩn: 1.5%)</div>
            </div>
            <div class="form-group">
              <label class="form-label">BHTN NLĐ (%)</label>
              <input type="number" step="0.1" min="0" max="100" class="form-control" id="cs-bhtn" value="${cs.ty_le_bhtn_nv || 1.0}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">0% - 100% (Chuẩn: 1.0%)</div>
            </div>
            <div class="form-group">
              <label class="form-label">Giảm trừ bản thân (VNĐ)</label>
              <input type="number" min="0" step="100000" class="form-control" id="cs-gt-ban-than" value="${cs.giam_tru_ban_than || 11000000}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Chuẩn: 11,000,000 đ/tháng</div>
            </div>
            <div class="form-group">
              <label class="form-label">Giảm trừ phụ thuộc (VNĐ/người)</label>
              <input type="number" min="0" step="100000" class="form-control" id="cs-gt-phu-thuoc" value="${cs.giam_tru_phu_thuoc || 4400000}">
              <div style="font-size:11px;color:#64748b;margin-top:2px">Chuẩn: 4,400,000 đ/người</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Tab 2: Danh muc Ngay Le -->
      <div id="tab-pane-nl" style="${activeTab === 'nl' ? 'display:block' : 'display:none'}">
        <!-- Thông báo giải thích quy định Luật Lao động & OT -->
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:9px 12px;margin-bottom:12px;font-size:12px;color:#1e40af;line-height:1.5">
          <div style="display:flex;align-items:flex-start;gap:6px">
            <span style="font-size:15px;line-height:1">ℹ️</span>
            <div>
              <strong>Quy định Tiền lương & Ngày lễ (Bộ luật Lao động 2019):</strong>
              <div style="margin-top:2px">
                • <strong>Nghỉ ngày lễ:</strong> Người lao động được nghỉ làm việc, <strong>hưởng nguyên 100% lương</strong> (Điều 112).<br>
                • <strong>Làm thêm giờ (OT) ngày lễ:</strong> Hưởng ít nhất <strong>${cs.he_so_ot_ngay_le || 3.0}x</strong> đơn giá tiền lương (Điều 98 - cấu hình tại mục <em>2. Hệ số Làm thêm giờ</em> bên tab Chính sách).<br>
                • <strong>Ràng buộc lịch sử:</strong> Các ngày lễ trong quá khứ (<span style="color:#64748b;font-weight:600">🔒 Đã qua</span>) sẽ tự động khóa cứng, không cho phép chỉnh sửa hoặc xóa để bảo toàn dữ liệu chấm công và bảng lương lịch sử.
              </div>
            </div>
          </div>
        </div>

        <!-- Form Them / Sua ngay le -->
        <div id="nl-form-box" style="margin-bottom:12px;background:#f8fafc;padding:10px 12px;border-radius:8px;border:1px solid #e2e8f0;transition:all 0.2s ease">
          <input type="hidden" id="nl-id" value="">
          <div id="nl-form-title" style="font-weight:700;color:#0f172a;margin-bottom:8px">➕ Khai báo ngày lễ mới</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <div style="display:flex;flex-direction:column;gap:3px">
              <label style="font-size:11px;font-weight:600;color:#475569">Ngày áp dụng</label>
              <input type="date" class="form-control" id="nl-ngay" min="${homNayStr}" style="width:150px;height:34px;font-size:12.5px">
            </div>
            <div style="flex:1;min-width:180px;display:flex;flex-direction:column;gap:3px">
              <label style="font-size:11px;font-weight:600;color:#475569">Tên ngày lễ</label>
              <input type="text" class="form-control" id="nl-ten" placeholder="VD: Tết Dương lịch, Quốc khánh 2/9..." style="height:34px;font-size:12.5px">
            </div>
            <div style="flex:1;min-width:150px;display:flex;flex-direction:column;gap:3px">
              <label style="font-size:11px;font-weight:600;color:#475569">Ghi chú</label>
              <input type="text" class="form-control" id="nl-ghi-chu" placeholder="Ghi chú hưởng lương / nghỉ bù..." style="height:34px;font-size:12.5px">
            </div>
            <div style="display:flex;gap:6px;align-items:flex-end;height:55px">
              <button class="btn btn-success" id="btn-them-ngay-le" style="white-space:nowrap;height:34px;padding:0 12px">➕ Thêm ngày lễ</button>
              <button class="btn btn-primary" id="btn-luu-sua-ngay-le" style="white-space:nowrap;height:34px;padding:0 12px;display:none">💾 Cập nhật</button>
              <button class="btn btn-secondary" id="btn-huy-sua-ngay-le" style="white-space:nowrap;height:34px;padding:0 10px;display:none">✖️ Hủy</button>
            </div>
          </div>
        </div>

        <!-- Toolbar Loc Theo Nam & Danh sach -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <div style="font-weight:700;color:#1e293b;font-size:13px">Danh sách ngày lễ trong hệ thống</div>
          <div style="display:flex;align-items:center;gap:6px">
            <span style="font-size:12px;color:#64748b">Lọc năm:</span>
            <select id="nl-filter-nam" class="form-control" style="width:125px;height:30px;font-size:12px;padding:2px 8px">
              <option value="${namHienTai}" selected>Năm ${namHienTai}</option>
              <option value="${namHienTai + 1}">Năm ${namHienTai + 1}</option>
              <option value="${namHienTai - 1}">Năm ${namHienTai - 1}</option>
              <option value="all">Tất cả các năm</option>
            </select>
          </div>
        </div>

        <div style="max-height:280px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px">
          <table style="width:100%;font-size:12.5px;border-collapse:collapse">
            <thead style="background:#f1f5f9;position:sticky;top:0;z-index:2">
              <tr>
                <th style="padding:8px 10px;text-align:left;width:150px">Ngày áp dụng</th>
                <th style="padding:8px 10px;text-align:left">Tên ngày lễ</th>
                <th style="padding:8px 10px;text-align:center;width:160px">Quy định lương</th>
                <th style="padding:8px 10px;text-align:left">Ghi chú</th>
                <th style="padding:8px 10px;text-align:center;width:100px">Thao tác</th>
              </tr>
            </thead>
            <tbody id="nl-table-body">
              ${ngayLeRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Đóng</button>
    <button class="btn btn-primary" id="btn-luu-chinh-sach">💾 Lưu chính sách</button>
  `, true);

  // Sự kiện lọc năm
  document.getElementById('nl-filter-nam')?.addEventListener('change', async (e) => {
    const val = e.target.value;
    const ds = await window.api.ngayLe.layDanhSach(val === 'all' ? null : val);
    const tbody = document.getElementById('nl-table-body');
    if (tbody) tbody.innerHTML = taoRowsHtml(ds);
  });

  // Sự kiện Thêm ngày lễ mới
  document.getElementById('btn-them-ngay-le')?.addEventListener('click', async () => {
    const ngay = document.getElementById('nl-ngay').value;
    const ten = document.getElementById('nl-ten').value.trim();
    const ghiChu = document.getElementById('nl-ghi-chu').value.trim();

    if (!ngay || !ten) {
      window.hienToast('Vui lòng nhập ngày và tên ngày lễ.', 'warning');
      return;
    }
    if (ngay < homNayStr) {
      window.hienToast('Không thể thêm ngày lễ trong quá khứ.', 'error');
      return;
    }

    const kq = await window.api.ngayLe.them({ ngay, ten_ngay_le: ten, ghi_chu: ghiChu });
    if (kq.ok) {
      window.hienToast('Thêm ngày lễ thành công!', 'success');
      hienModalChinhSach('nl');
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });

  // Sự kiện Lưu chỉnh sửa ngày lễ
  document.getElementById('btn-luu-sua-ngay-le')?.addEventListener('click', async () => {
    const id = document.getElementById('nl-id').value;
    const ngay = document.getElementById('nl-ngay').value;
    const ten = document.getElementById('nl-ten').value.trim();
    const ghiChu = document.getElementById('nl-ghi-chu').value.trim();

    if (!id || !ngay || !ten) {
      window.hienToast('Vui lòng nhập ngày và tên ngày lễ.', 'warning');
      return;
    }
    if (ngay < homNayStr) {
      window.hienToast('Không thể dời ngày lễ về một ngày trong quá khứ.', 'error');
      return;
    }

    const kq = await window.api.ngayLe.sua(id, { ngay, ten_ngay_le: ten, ghi_chu: ghiChu });
    if (kq.ok) {
      window.hienToast('Cập nhật ngày lễ thành công!', 'success');
      hienModalChinhSach('nl');
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });

  // Sự kiện Hủy chỉnh sửa
  document.getElementById('btn-huy-sua-ngay-le')?.addEventListener('click', () => {
    window.huySuaNgayLe();
  });

  // Live calculation và cập nhật preview thời gian làm việc chuẩn
  const capNhatLivePreview = () => {
    const vao = document.getElementById('cs-gio-vao')?.value;
    const ra = document.getElementById('cs-gio-ra')?.value;
    const truaDau = document.getElementById('cs-nghi-trua-dau')?.value;
    const truaCuoi = document.getElementById('cs-nghi-trua-cuoi')?.value;
    const box = document.getElementById('cs-live-preview-box');
    const text = document.getElementById('cs-live-text');
    const icon = document.getElementById('cs-live-icon');
    if (!box || !text) return;

    if (!vao || !ra || !truaDau || !truaCuoi) {
      box.style.background = '#fef2f2';
      box.style.borderColor = '#fecaca';
      box.style.color = '#991b1b';
      if (icon) icon.textContent = '⚠️';
      text.textContent = 'Vui lòng điền đầy đủ giờ vào, giờ ra và giờ nghỉ trưa!';
      return;
    }

    const [h1, m1] = vao.split(':').map(Number);
    const [h2, m2] = ra.split(':').map(Number);
    const [h3, m3] = truaDau.split(':').map(Number);
    const [h4, m4] = truaCuoi.split(':').map(Number);

    const vaoP = h1 * 60 + m1;
    const raP = h2 * 60 + m2;
    const truaDauP = h3 * 60 + m3;
    const truaCuoiP = h4 * 60 + m4;

    if (vaoP >= raP) {
      box.style.background = '#fef2f2';
      box.style.borderColor = '#fecaca';
      box.style.color = '#991b1b';
      if (icon) icon.textContent = '❌';
      text.textContent = `Lỗi: Giờ vào chuẩn (${vao}) phải sớm hơn giờ tan ca (${ra})!`;
      return;
    }
    if (truaDauP >= truaCuoiP) {
      box.style.background = '#fef2f2';
      box.style.borderColor = '#fecaca';
      box.style.color = '#991b1b';
      if (icon) icon.textContent = '❌';
      text.textContent = `Lỗi: Giờ bắt đầu nghỉ trưa (${truaDau}) phải sớm hơn kết thúc (${truaCuoi})!`;
      return;
    }
    if (truaDauP < vaoP || truaCuoiP > raP) {
      box.style.background = '#fef2f2';
      box.style.borderColor = '#fecaca';
      box.style.color = '#991b1b';
      if (icon) icon.textContent = '❌';
      text.textContent = `Lỗi: Khung nghỉ trưa (${truaDau} - ${truaCuoi}) phải nằm trong ca làm việc (${vao} - ${ra})!`;
      return;
    }

    const phutNghi = truaCuoiP - truaDauP;
    const phutLam = (raP - vaoP) - phutNghi;
    const soGio = Math.round((phutLam / 60) * 100) / 100;

    if (soGio < 1 || soGio > 12) {
      box.style.background = '#fef2f2';
      box.style.borderColor = '#fecaca';
      box.style.color = '#991b1b';
      if (icon) icon.textContent = '❌';
      text.textContent = `Lỗi: Thời gian làm chuẩn phải từ 1h đến 12h/ngày (hiện tại tính ra ${soGio}h)!`;
      return;
    }

    box.style.background = '#f0fdf4';
    box.style.borderColor = '#bbf7d0';
    box.style.color = '#166534';
    if (icon) icon.textContent = '✅';
    text.textContent = `Thời gian làm việc chuẩn: ${soGio.toFixed(2)} giờ/ngày (Ca ${vao} - ${ra}, nghỉ trưa ${truaDau} - ${truaCuoi})`;
  };

  ['cs-gio-vao', 'cs-gio-ra', 'cs-nghi-trua-dau', 'cs-nghi-trua-cuoi'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', capNhatLivePreview);
    document.getElementById(id)?.addEventListener('change', capNhatLivePreview);
  });

  // Sự kiện Lưu chính sách chung
  document.getElementById('btn-luu-chinh-sach')?.addEventListener('click', async () => {
    const cheDo = document.getElementById('cs-che-do').value;
    const vao = document.getElementById('cs-gio-vao').value;
    const ra = document.getElementById('cs-gio-ra').value;
    const truaDau = document.getElementById('cs-nghi-trua-dau').value;
    const truaCuoi = document.getElementById('cs-nghi-trua-cuoi').value;

    if (!vao || !ra || !truaDau || !truaCuoi) {
      window.hienToast('Vui lòng nhập đầy đủ giờ vào, giờ ra và giờ nghỉ trưa!', 'warning');
      return;
    }

    const [h1, m1] = vao.split(':').map(Number);
    const [h2, m2] = ra.split(':').map(Number);
    const [h3, m3] = truaDau.split(':').map(Number);
    const [h4, m4] = truaCuoi.split(':').map(Number);
    const vaoP = h1 * 60 + m1;
    const raP = h2 * 60 + m2;
    const truaDauP = h3 * 60 + m3;
    const truaCuoiP = h4 * 60 + m4;

    if (vaoP >= raP) {
      window.hienToast(`Giờ vào chuẩn (${vao}) phải sớm hơn giờ tan ca (${ra})!`, 'error');
      document.getElementById('cs-gio-vao')?.focus();
      return;
    }
    if (truaDauP >= truaCuoiP) {
      window.hienToast(`Giờ bắt đầu nghỉ trưa (${truaDau}) phải sớm hơn kết thúc (${truaCuoi})!`, 'error');
      document.getElementById('cs-nghi-trua-dau')?.focus();
      return;
    }
    if (truaDauP < vaoP || truaCuoiP > raP) {
      window.hienToast(`Khung giờ nghỉ trưa (${truaDau} - ${truaCuoi}) phải nằm trong ca làm việc (${vao} - ${ra})!`, 'error');
      return;
    }

    const soGioChuan = Math.round((((raP - vaoP) - (truaCuoiP - truaDauP)) / 60) * 100) / 100;
    if (soGioChuan < 1 || soGioChuan > 12) {
      window.hienToast(`Thời gian làm việc chuẩn phải từ 1h đến 12h/ngày (tính ra ${soGioChuan}h)!`, 'error');
      return;
    }

    // OT rates
    const otThuong = parseFloat(document.getElementById('cs-he-so-ot-thuong').value);
    const otNghi = parseFloat(document.getElementById('cs-he-so-ot-nghi').value);
    const otLe = parseFloat(document.getElementById('cs-he-so-ot-le').value);

    if (isNaN(otThuong) || otThuong < 1.5 || otThuong > 5.0) {
      window.hienToast('Hệ số OT ngày thường phải từ 1.50 đến 5.00 (theo Điều 98 BLLĐ)!', 'error');
      document.getElementById('cs-he-so-ot-thuong')?.focus();
      return;
    }
    if (isNaN(otNghi) || otNghi < 2.0 || otNghi > 5.0) {
      window.hienToast('Hệ số OT ngày nghỉ tuần phải từ 2.00 đến 5.00 (theo Điều 98 BLLĐ)!', 'error');
      document.getElementById('cs-he-so-ot-nghi')?.focus();
      return;
    }
    if (isNaN(otLe) || otLe < 3.0 || otLe > 5.0) {
      window.hienToast('Hệ số OT ngày lễ, Tết phải từ 3.00 đến 5.00 (theo Điều 98 BLLĐ)!', 'error');
      document.getElementById('cs-he-so-ot-le')?.focus();
      return;
    }
    if (otThuong > otNghi || otNghi > otLe) {
      window.hienToast('Hệ số OT phải tăng dần: Ngày thường <= Nghỉ tuần <= Ngày lễ!', 'warning');
      return;
    }

    // Allowances and penalties
    const phuCap = parseFloat(document.getElementById('cs-phu-cap').value);
    const thuongCC = parseFloat(document.getElementById('cs-thuong-cc').value);
    const phatNghi = parseFloat(document.getElementById('cs-phat-nghi').value);

    if (isNaN(phuCap) || phuCap < 0) {
      window.hienToast('Mức phụ cấp mặc định không được âm!', 'error');
      document.getElementById('cs-phu-cap')?.focus();
      return;
    }
    if (isNaN(thuongCC) || thuongCC < 0) {
      window.hienToast('Mức thưởng chuyên cần không được âm!', 'error');
      document.getElementById('cs-thuong-cc')?.focus();
      return;
    }
    if (isNaN(phatNghi) || phatNghi < 0) {
      window.hienToast('Mức phạt vắng mặt không phép không được âm!', 'error');
      document.getElementById('cs-phat-nghi')?.focus();
      return;
    }

    // Insurance & Taxes
    const bhxh = parseFloat(document.getElementById('cs-bhxh').value);
    const bhyt = parseFloat(document.getElementById('cs-bhyt').value);
    const bhtn = parseFloat(document.getElementById('cs-bhtn').value);
    const gtBanThan = parseFloat(document.getElementById('cs-gt-ban-than').value);
    const gtPhuThuoc = parseFloat(document.getElementById('cs-gt-phu-thuoc').value);

    if (isNaN(bhxh) || bhxh < 0 || bhxh > 100) {
      window.hienToast('Tỷ lệ BHXH phải từ 0% đến 100%!', 'error');
      document.getElementById('cs-bhxh')?.focus();
      return;
    }
    if (isNaN(bhyt) || bhyt < 0 || bhyt > 100) {
      window.hienToast('Tỷ lệ BHYT phải từ 0% đến 100%!', 'error');
      document.getElementById('cs-bhyt')?.focus();
      return;
    }
    if (isNaN(bhtn) || bhtn < 0 || bhtn > 100) {
      window.hienToast('Tỷ lệ BHTN phải từ 0% đến 100%!', 'error');
      document.getElementById('cs-bhtn')?.focus();
      return;
    }
    if ((bhxh + bhyt + bhtn) > 100) {
      window.hienToast('Tổng tỷ lệ bảo hiểm NLĐ đóng không được vượt quá 100%!', 'error');
      return;
    }
    if (isNaN(gtBanThan) || gtBanThan < 0) {
      window.hienToast('Mức giảm trừ gia cảnh cho bản thân không được âm!', 'error');
      document.getElementById('cs-gt-ban-than')?.focus();
      return;
    }
    if (isNaN(gtPhuThuoc) || gtPhuThuoc < 0) {
      window.hienToast('Mức giảm trừ gia cảnh cho người phụ thuộc không được âm!', 'error');
      document.getElementById('cs-gt-phu-thuoc')?.focus();
      return;
    }

    const data = {
      che_do_lam_viec: cheDo,
      gio_vao_chuan: vao,
      gio_ra_chuan: ra,
      nghi_trua_bat_dau: truaDau,
      nghi_trua_ket_thuc: truaCuoi,
      so_gio_chuan_ngay: soGioChuan,
      he_so_ot_ngay_thuong: otThuong,
      he_so_ot_ngay_nghi: otNghi,
      he_so_ot_ngay_le: otLe,
      phu_cap_mac_dinh: phuCap,
      thuong_chuyen_can: thuongCC,
      phat_nghi_khong_phep: phatNghi,
      ty_le_bhxh_nv: bhxh,
      ty_le_bhyt_nv: bhyt,
      ty_le_bhtn_nv: bhtn,
      giam_tru_ban_than: gtBanThan,
      giam_tru_phu_thuoc: gtPhuThuoc
    };

    const btnLuu = document.getElementById('btn-luu-chinh-sach');
    if (btnLuu) {
      btnLuu.disabled = true;
      btnLuu.innerHTML = '⏳ Đang lưu & đồng bộ...';
    }

    const kq = await window.api.chinhSach.capNhat(data);
    if (kq.ok) {
      window.dongModal();
      window.hienToast(kq.thongBao || 'Cập nhật chính sách công ty thành công và đã đồng bộ toàn hệ thống!', 'success');
      // Tải lại trang Bảng Lương và danh sách bảng lương ngay lập tức để cập nhật số liệu
      await taiTrangBangLuong();
      await taiDanhSachBL();
    } else {
      if (btnLuu) {
        btnLuu.disabled = false;
        btnLuu.innerHTML = '💾 Lưu chính sách';
      }
      window.hienToast(kq.loi, 'error');
    }
  });
}

function batDauSuaNgayLe(id, ten, ngay, ghiChu) {
  const formBox = document.getElementById('nl-form-box');
  const title = document.getElementById('nl-form-title');
  const inpId = document.getElementById('nl-id');
  const inpNgay = document.getElementById('nl-ngay');
  const inpTen = document.getElementById('nl-ten');
  const inpGhiChu = document.getElementById('nl-ghi-chu');
  const btnThem = document.getElementById('btn-them-ngay-le');
  const btnLuu = document.getElementById('btn-luu-sua-ngay-le');
  const btnHuy = document.getElementById('btn-huy-sua-ngay-le');

  if (!formBox) return;

  inpId.value = id;
  inpNgay.value = ngay;
  inpTen.value = ten;
  inpGhiChu.value = (ghiChu && ghiChu !== '—') ? ghiChu : '';

  formBox.style.background = '#fffbeb';
  formBox.style.border = '1px solid #fde68a';
  title.innerHTML = `✏️ Đang chỉnh sửa ngày lễ: <span style="color:#b45309">${window.escapeHTML(ten)}</span>`;

  btnThem.style.display = 'none';
  btnLuu.style.display = 'inline-flex';
  btnHuy.style.display = 'inline-flex';

  inpTen.focus();
}

function huySuaNgayLe() {
  const formBox = document.getElementById('nl-form-box');
  const title = document.getElementById('nl-form-title');
  const inpId = document.getElementById('nl-id');
  const inpNgay = document.getElementById('nl-ngay');
  const inpTen = document.getElementById('nl-ten');
  const inpGhiChu = document.getElementById('nl-ghi-chu');
  const btnThem = document.getElementById('btn-them-ngay-le');
  const btnLuu = document.getElementById('btn-luu-sua-ngay-le');
  const btnHuy = document.getElementById('btn-huy-sua-ngay-le');

  if (!formBox) return;

  inpId.value = '';
  inpNgay.value = '';
  inpTen.value = '';
  inpGhiChu.value = '';

  formBox.style.background = '#f8fafc';
  formBox.style.border = '1px solid #e2e8f0';
  title.innerHTML = `➕ Khai báo ngày lễ mới`;

  btnThem.style.display = 'inline-flex';
  btnLuu.style.display = 'none';
  btnHuy.style.display = 'none';
}

function chuyenTabCS(tab) {
  const paneCS = document.getElementById('tab-pane-cs');
  const paneNL = document.getElementById('tab-pane-nl');
  const btnCS = document.getElementById('tab-btn-cs');
  const btnNL = document.getElementById('tab-btn-nl');
  if (!paneCS || !paneNL || !btnCS || !btnNL) return;

  if (tab === 'cs') {
    paneCS.style.display = 'block';
    paneNL.style.display = 'none';
    btnCS.classList.add('active');
    btnNL.classList.remove('active');
  } else {
    paneCS.style.display = 'none';
    paneNL.style.display = 'block';
    btnNL.classList.add('active');
    btnCS.classList.remove('active');
  }
}

async function xoaNgayLe(id) {
  window.xacNhan('Xóa ngày lễ?', 'Bạn có chắc chắn muốn xóa ngày lễ này khỏi hệ thống? Thao tác này không thể hoàn tác.', async () => {
    const kq = await window.api.ngayLe.xoa(id);
    if (kq.ok) {
      window.hienToast('Đã xóa ngày lễ!', 'success');
      hienModalChinhSach('nl');
    } else {
      window.hienToast(kq.loi, 'error');
    }
  });
}



/**
 * Hiển thị Phiếu Báo Lương Chi Tiết Minh Bạch
 */
async function hienPhieuLuong(id) {
  const bl = await window.api.bangLuong.layChiTiet(id);
  if (!bl) return;
  const thucLinh = bl.tong_luong || 0;

  const congChuan = bl.ngay_cong_chuan || 26;
  const congThucTe = parseFloat(bl.so_ngay_lam) || 0;
  const congNghiHuongLuong = parseFloat(bl.so_ngay_nghi_huong_luong) || 0;
  const congNghiKhongLuong = parseFloat(bl.so_ngay_nghi_khong_luong) || 0;
  const congNghiKhongPhep = parseFloat(bl.so_ngay_nghi) || 0;
  const congTinhLuong = parseFloat(bl.cong_tinh_luong) || (congThucTe + congNghiHuongLuong);

  const lcb = parseFloat(bl.luong_co_ban) || 0;
  const luongGio = Math.round((lcb / congChuan) / 8);
  const luongTheoCong = parseFloat(bl.luong_theo_cong) || Math.round((lcb / congChuan) * congTinhLuong);
  const luongOT = parseFloat(bl.luong_ot) || 0;
  const soGioOT = parseFloat(bl.so_gio_ot) || 0;
  const phuCap = parseFloat(bl.phu_cap) || 0;
  const thuongChuyenCan = parseFloat(bl.thuong_chuyen_can) || 0;
  const thuongKhac = parseFloat(bl.thuong) || 0;
  const tongThuNhap = parseFloat(bl.tong_thu_nhap) || (luongTheoCong + luongOT + phuCap + thuongChuyenCan + thuongKhac);

  const bhxh = parseFloat(bl.bhxh_nv) || Math.round(bl.luong_co_ban * 0.08);
  const bhyt = parseFloat(bl.bhyt_nv) || Math.round(bl.luong_co_ban * 0.015);
  const bhtn = parseFloat(bl.bhtn_nv) || Math.round(bl.luong_co_ban * 0.01);
  const tongBaoHiem = bhxh + bhyt + bhtn;
  const thueTNCN = parseFloat(bl.thue_tncn) || 0;
  const khauTruPhat = parseFloat(bl.khau_tru) || 0;
  const tongKhauTru = parseFloat(bl.tong_khau_tru) || (tongBaoHiem + thueTNCN + khauTruPhat);

  window.moModal(`📄 Phiếu lương chi tiết: ${bl.ho_ten} (Kỳ ${bl.thang}/${bl.nam})`, `
    <div id="payslip-print-area" style="padding: 16px; background: white; border-radius: 8px; color: #1e293b; font-family: inherit">
      <div style="text-align: center; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 14px">
        <h3 style="margin: 0; font-size: 18px; color: #0f172a">PHIẾU BÁO LƯƠNG NHÂN VIÊN</h3>
        <p style="margin: 3px 0 0; font-size: 13px; color: #64748b">Kỳ chi trả: Tháng ${bl.thang}/${bl.nam}</p>
      </div>

      <!-- Thong tin ca nhan -->
      <table style="width: 100%; font-size: 12.5px; border-collapse: collapse; margin-bottom: 12px">
        <tr>
          <td style="padding: 4px 0; color: #64748b; width:20%">Họ và tên:</td>
          <td style="padding: 4px 0; font-weight: 700; width:30%">${bl.ho_ten}</td>
          <td style="padding: 4px 0; color: #64748b; width:25%">Phòng ban:</td>
          <td style="padding: 4px 0; font-weight: 600; text-align: right">${bl.ten_phong_ban || '—'}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b">Mã nhân viên:</td>
          <td style="padding: 4px 0; font-weight: 600">${bl.ma_nhan_vien}</td>
          <td style="padding: 4px 0; color: #64748b">Chức vụ:</td>
          <td style="padding: 4px 0; text-align: right">${bl.ten_chuc_vu || '—'}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b">Lương hợp đồng:</td>
          <td style="padding: 4px 0; font-weight: 700; color:#0369a1">${window.dinhDangTien(bl.luong_co_ban)}</td>
          <td style="padding: 4px 0; color: #64748b">Số người phụ thuộc:</td>
          <td style="padding: 4px 0; text-align: right; font-weight: 600">${bl.so_nguoi_phu_thuoc || 0} người</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b">Số tài khoản:</td>
          <td style="padding: 4px 0; font-family: monospace; font-weight: 700">${bl.so_tai_khoan || '—'}</td>
          <td style="padding: 4px 0; color: #64748b">Ngân hàng thụ hưởng:</td>
          <td style="padding: 4px 0; text-align: right; font-weight: 600">${bl.ngan_hang || '—'}</td>
        </tr>
      </table>

      <!-- Thong so ngay cong -->
      <div style="background:#f8fafc;padding:8px 12px;border-radius:6px;border:1px solid #e2e8f0;margin-bottom:12px;font-size:12px">
        <div style="font-weight:700;color:#334155;margin-bottom:4px">📊 Thống kê ngày công trong tháng (Chế độ 6 ngày/tuần):</div>
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
          <span>Ngày công chuẩn: <b>${congChuan} ngày</b></span>
          <span>Công thực tế: <b>${congThucTe} ngày</b></span>
          <span>Nghỉ hưởng lương: <b>${congNghiHuongLuong} ngày</b></span>
          <span>Nghỉ không lương: <b>${congNghiKhongLuong} ngày</b></span>
          <span>Nghỉ không phép: <b style="color:#ef4444">${congNghiKhongPhep} ngày</b></span>
          <span style="color:#7c3aed">Làm thêm giờ (OT): <b>${soGioOT} giờ</b></span>
          <span style="color:#0284c7">Tổng công tính lương: <b>${congTinhLuong} ngày</b></span>
        </div>
      </div>

      <!-- Bang chi tiet Thu nhap va Khau tru -->
      <table style="width: 100%; font-size: 12.5px; border-collapse: collapse; margin-bottom: 12px">
        <thead style="background:#f1f5f9;border-bottom:1px solid #cbd5e1">
          <tr>
            <th style="padding:6px;text-align:left;width:55%">I. CÁC KHOẢN THU NHẬP</th>
            <th style="padding:6px;text-align:right">SỐ TIỀN (VNĐ)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:5px 6px">1. Lương theo ngày công (${congTinhLuong}/${congChuan} ngày)</td>
            <td style="padding:5px 6px;text-align:right;font-weight:600">${window.dinhDangTien(luongTheoCong)}</td>
          </tr>
          <tr>
            <td style="padding:5px 6px">
              <div>2. Lương làm thêm giờ (${soGioOT > 0 ? `Tăng ca: <b>${soGioOT} giờ</b>` : 'Không có tăng ca'})</div>
              ${soGioOT > 0 ? `
              <div style="font-size:11px;color:#64748b;margin-top:2px">
                (Đơn giá: ${window.dinhDangTien(luongGio)}/giờ · Hệ số 1.5x - 3.0x · ${soGioOT} giờ)
              </div>
              ` : ''}
            </td>
            <td style="padding:5px 6px;text-align:right;font-weight:600;color:#7c3aed">${luongOT > 0 ? '+' + window.dinhDangTien(luongOT) : '0 đ'}</td>
          </tr>
          <tr>
            <td style="padding:5px 6px">3. Phụ cấp trách nhiệm / công việc</td>
            <td style="padding:5px 6px;text-align:right;font-weight:600;color:#16a34a">+${window.dinhDangTien(phuCap)}</td>
          </tr>
          <tr>
            <td style="padding:5px 6px">4. Thưởng chuyên cần theo quy chế</td>
            <td style="padding:5px 6px;text-align:right;font-weight:600;color:#16a34a">+${window.dinhDangTien(thuongChuyenCan)}</td>
          </tr>
          ${thuongKhac > 0 ? `
          <tr>
            <td style="padding:5px 6px">5. Thưởng hiệu suất / Thưởng khác</td>
            <td style="padding:5px 6px;text-align:right;font-weight:600;color:#16a34a">+${window.dinhDangTien(thuongKhac)}</td>
          </tr>
          ` : ''}
          <tr style="background:#f0fdf4;border-top:1px solid #bbf7d0;font-weight:700">
            <td style="padding:6px;color:#15803d">TỔNG THU NHẬP CHỊU THUẾ</td>
            <td style="padding:6px;text-align:right;color:#15803d">${window.dinhDangTien(tongThuNhap)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Khau tru -->
      <table style="width: 100%; font-size: 12.5px; border-collapse: collapse; margin-bottom: 12px">
        <thead style="background:#fef2f2;border-bottom:1px solid #fecaca">
          <tr>
            <th style="padding:6px;text-align:left;width:55%;color:#991b1b">II. CÁC KHOẢN KHẤU TRỪ BẮT BUỘC</th>
            <th style="padding:6px;text-align:right;color:#991b1b">SỐ TIỀN (VNĐ)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:5px 6px">1. Bảo hiểm Xã hội (8% x Lương CB)</td>
            <td style="padding:5px 6px;text-align:right;color:#ef4444">${window.dinhDangTien(bhxh)}</td>
          </tr>
          <tr>
            <td style="padding:5px 6px">2. Bảo hiểm Y tế (1.5% x Lương CB)</td>
            <td style="padding:5px 6px;text-align:right;color:#ef4444">${window.dinhDangTien(bhyt)}</td>
          </tr>
          <tr>
            <td style="padding:5px 6px">3. Bảo hiểm Thất nghiệp (1% x Lương CB)</td>
            <td style="padding:5px 6px;text-align:right;color:#ef4444">${window.dinhDangTien(bhtn)}</td>
          </tr>
          <tr>
            <td style="padding:5px 6px">4. Thuế Thu nhập Cá nhân (Biểu lũy tiến 7 bậc)</td>
            <td style="padding:5px 6px;text-align:right;color:#ef4444">${window.dinhDangTien(thueTNCN)}</td>
          </tr>
          ${khauTruPhat > 0 ? `
          <tr>
            <td style="padding:5px 6px">5. Khấu trừ phạt vắng mặt không phép (${congNghiKhongPhep} ngày x 300k)</td>
            <td style="padding:5px 6px;text-align:right;color:#ef4444">${window.dinhDangTien(khauTruPhat)}</td>
          </tr>
          ` : ''}
          <tr style="background:#fef2f2;border-top:1px solid #fecaca;font-weight:700">
            <td style="padding:6px;color:#991b1b">TỔNG CÁC KHOẢN KHẤU TRỪ</td>
            <td style="padding:6px;text-align:right;color:#991b1b">-${window.dinhDangTien(tongKhauTru)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Thuc linh -->
      <div style="border-top: 2px solid #0f172a; padding-top: 10px; display:flex; justify-content:space-between; align-items:center">
        <span style="font-size: 15px; font-weight: 800">THỰC LĨNH CHUYỂN KHOẢN:</span>
        <span style="font-size: 20px; font-weight: 800; color: #0284c7">${window.dinhDangTien(thucLinh)}</span>
      </div>
      <div style="margin-top: 10px; font-size: 11px; color: #94a3b8; text-align: center">
        Trạng thái: ${bl.trang_thai === 'daThanhToan' ? '✅ Đã thanh toán' : '⏳ Chờ thanh toán'}
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.dongModal()">Đóng</button>
    <button class="btn btn-primary" onclick="inPhieuLuong()">🖨️ In phiếu lương</button>
  `);
}

function inPhieuLuong() {
  const printArea = document.getElementById('payslip-print-area');
  if (!printArea) return;
  const printWindow = window.open('', '_blank', 'width=650,height=750');
  if (printWindow) {
    printWindow.document.write(`
      <html>
        <head>
          <title>Phiếu Báo Lương</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 25px; }
            table { width: 100%; border-collapse: collapse; }
          </style>
        </head>
        <body>${printArea.innerHTML}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  } else {
    window.print();
  }
}

window.xacNhanThanhToan   = xacNhanThanhToan;
window.xoaYeuCauBL        = xoaYeuCauBL;
window.hienPhieuLuong     = hienPhieuLuong;
window.inPhieuLuong       = inPhieuLuong;
window.hienModalChinhSach = hienModalChinhSach;
window.chuyenTabCS        = chuyenTabCS;
window.xoaNgayLe          = xoaNgayLe;
window.batDauSuaNgayLe    = batDauSuaNgayLe;
window.huySuaNgayLe       = huySuaNgayLe;

