/**
 * src/modules/chamCongDisplay.js
 * Helper để tính toán các thông tin hiển thị mở rộng cho bản ghi chấm công.
 * TUYỆT ĐỐI không thay đổi dữ liệu gốc trong database.
 */

const labels = {
  diLam: 'Đúng giờ',
  nuaNgay: 'Làm nửa ngày',
  nghi: 'Vắng mặt',
  diMuon: 'Trễ giờ',
  nghiPhep: 'Nghỉ phép',
  khongLuong: 'Nghỉ không lương',
  ngayLe: 'Nghỉ lễ',
  nghiTuan: 'Nghỉ tuần',
  congTac: 'Công tác',
  veSom: 'Về sớm',
  tangCa: 'Tăng ca',
  thieuCheckIn: 'Thiếu check-in',
  thieuCheckOut: 'Thiếu check-out',
  chuaChamCong: 'Chờ làm việc'
};

const badges = {
  diLam: 'success',
  nghi: 'danger',
  diMuon: 'warning',
  nghiPhep: 'info',
  khongLuong: 'warning',
  ngayLe: 'success',
  nghiTuan: 'secondary',
  congTac: 'purple',
  veSom: 'warning',
  tangCa: 'purple',
  thieuCheckIn: 'danger',
  thieuCheckOut: 'warning',
  chuaChamCong: 'purple'
};

/**
 * Tính toán trạng thái hiển thị mở rộng của một bản ghi chấm công
 */
function applyExtendedInfo(record) {
  if (!record) return record;

  const { trang_thai, ngay } = record;

  // 1. Xác định ngày cuối tuần
  const dateObj = new Date(ngay);
  const dayOfWeek = dateObj.getDay(); // 0: CN, 1: T2, ..., 6: T7
  const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);

  let ghi_chu_hien_thi = record.ghi_chu;
  let so_gio_lam_hien_thi = record.so_gio_lam;
  let gio_vao_hien_thi = record.gio_vao;
  let gio_ra_hien_thi = record.gio_ra;

  // Logic đặc biệt cho Vắng mặt (nghi)
  if (trang_thai === 'nghi') {
    so_gio_lam_hien_thi = 0;
    ghi_chu_hien_thi = ghi_chu_hien_thi || 'Vắng mặt không phép (Không có dữ liệu check-in)';
  }

  // Logic đặc biệt cho Nghỉ không lương (khongLuong)
  if (trang_thai === 'khongLuong') {
    so_gio_lam_hien_thi = 0;
    gio_vao_hien_thi = null;
    gio_ra_hien_thi = null;
    ghi_chu_hien_thi = ghi_chu_hien_thi || 'Nghỉ không lương (Đã duyệt)';
  }

  // Logic đặc biệt cho Nghỉ phép (nghiPhep)
  if (trang_thai === 'nghiPhep') {
    so_gio_lam_hien_thi = 8;
    gio_vao_hien_thi = null; // Sẽ hiển thị là '-' ở frontend
    gio_ra_hien_thi = null;
    ghi_chu_hien_thi = ghi_chu_hien_thi || 'Nghỉ phép hưởng lương (Đã duyệt)';
  }

  // Logic đặc biệt cho Nghỉ lễ (ngayLe)
  if (trang_thai === 'ngayLe') {
    so_gio_lam_hien_thi = 8;
    gio_vao_hien_thi = null;
    gio_ra_hien_thi = null;
    ghi_chu_hien_thi = ghi_chu_hien_thi || 'Nghỉ lễ hưởng 100% lương';
  }

  // Logic đặc biệt cho Nghỉ hàng tuần (nghiTuan)
  if (trang_thai === 'nghiTuan') {
    so_gio_lam_hien_thi = 0;
    gio_vao_hien_thi = null;
    gio_ra_hien_thi = null;
    ghi_chu_hien_thi = ghi_chu_hien_thi || (dayOfWeek === 6 ? 'Nghỉ hàng tuần (Thứ 7)' : 'Nghỉ hàng tuần (Chủ Nhật)');
  }

  // Logic đặc biệt cho Kế hoạch làm việc (chuaChamCong)
  if (trang_thai === 'chuaChamCong') {
    so_gio_lam_hien_thi = 0;
    gio_vao_hien_thi = null;
    gio_ra_hien_thi = null;
    ghi_chu_hien_thi = ghi_chu_hien_thi || 'Kế hoạch làm việc (Chưa đến ca)';
  }

  return {
    ...record,
    trang_thai_hien_thi: labels[trang_thai] || trang_thai,
    badge_type: badges[trang_thai] || 'gray',
    is_weekend: isWeekend,
    day_name: dayOfWeek === 0 ? 'CN' : (dayOfWeek === 6 ? 'T7' : `T${dayOfWeek + 1}`),
    // Ghi đè các trường hiển thị
    so_gio_lam: so_gio_lam_hien_thi,
    ghi_chu: ghi_chu_hien_thi,
    gio_vao: gio_vao_hien_thi,
    gio_ra: gio_ra_hien_thi
  };
}

module.exports = {
  applyExtendedInfo,
  processList: (list) => (Array.isArray(list) ? list.map(applyExtendedInfo) : list)
};
