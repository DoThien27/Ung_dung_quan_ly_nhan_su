/**
 * login.js - Xử lý màn hình đăng nhập hệ thống HRM
 * Chạy trong renderer process với contextIsolation=true
 * Sử dụng window.api (từ preload) và window.ipc (từ preload)
 */

// === Các phần tử DOM ===
const formDangNhap     = document.getElementById('form-dang-nhap');
const inputTenDN       = document.getElementById('ten-dang-nhap');
const inputMatKhau     = document.getElementById('mat-khau');
const btnDangNhap      = document.getElementById('btn-dang-nhap');
const btnHienMK        = document.getElementById('btn-hien-mat-khau');
const iconEye          = document.getElementById('icon-eye');
const iconEyeOff       = document.getElementById('icon-eye-off');
const thongBaoLoi      = document.getElementById('thong-bao-loi');
const noiDungLoi       = document.getElementById('noi-dung-loi');
const loginTextContent = document.querySelector('.btn-login-content');
const loginSpinner     = document.getElementById('login-spinner');
const btnDongApp       = document.getElementById('btn-dong-app');
const btnThuNho        = document.getElementById('btn-thu-nho');

let thoiGianAnLoi = null;
let dangXuLyDangNhap = false;

/**
 * Hiển thị thông báo lỗi trên Alert Banner và đánh dấu viền cảnh báo
 * @param {string} thongBao
 * @param {HTMLElement|null} truongLoi
 */
function hienThiLoi(thongBao, truongLoi = null) {
  if (thoiGianAnLoi) {
    clearTimeout(thoiGianAnLoi);
  }
  noiDungLoi.textContent = thongBao;
  thongBaoLoi.classList.add('show');

  if (truongLoi) {
    truongLoi.classList.add('is-error');
  } else {
    inputTenDN.classList.add('is-error');
    inputMatKhau.classList.add('is-error');
  }

  thoiGianAnLoi = setTimeout(() => {
    thongBaoLoi.classList.remove('show');
  }, 4000);
}

/**
 * Ẩn thông báo lỗi và bỏ viền cảnh báo
 */
function anLoi() {
  if (thoiGianAnLoi) {
    clearTimeout(thoiGianAnLoi);
  }
  thongBaoLoi.classList.remove('show');
  inputTenDN.classList.remove('is-error');
  inputMatKhau.classList.remove('is-error');
}

/**
 * Bật/tắt trạng thái loading xác thực
 * @param {boolean} dangTai
 */
function datTrangThaiLoading(dangTai) {
  dangXuLyDangNhap = dangTai;
  btnDangNhap.disabled = dangTai;
  btnDangNhap.classList.toggle('loading', dangTai);
  if (loginTextContent) loginTextContent.style.display = dangTai ? 'none' : 'inline-flex';
  if (loginSpinner)     loginSpinner.style.display     = dangTai ? 'inline-flex' : 'none';
}

/**
 * Xử lý sự kiện đăng nhập khi submit form
 */
formDangNhap.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (dangXuLyDangNhap) return; // Tránh gửi nhiều yêu cầu liên tiếp khi đang tải

  const tenDN   = inputTenDN.value.trim();
  const matKhau = inputMatKhau.value;

  if (!tenDN) {
    hienThiLoi('Vui lòng nhập tên đăng nhập', inputTenDN);
    inputTenDN.focus();
    return;
  }

  if (!matKhau) {
    hienThiLoi('Vui lòng nhập mật khẩu của bạn', inputMatKhau);
    inputMatKhau.focus();
    return;
  }

  anLoi();
  datTrangThaiLoading(true);

  try {
    // Gọi API đăng nhập thông qua preload bridge
    const ketQua = await window.api.taiKhoan.dangNhap(tenDN, matKhau);
    if (ketQua && ketQua.ok) {
      // Gửi lệnh mở cửa sổ làm việc chính với thông tin tài khoản
      window.ipc.send('mo-cua-so-chinh', ketQua.data);
    } else {
      hienThiLoi((ketQua && ketQua.loi) ? ketQua.loi : 'Tên tài khoản hoặc mật khẩu không chính xác');
      inputMatKhau.value = '';
      inputMatKhau.focus();
      datTrangThaiLoading(false);
    }
  } catch (err) {
    hienThiLoi('Lỗi hệ thống: ' + (err.message || 'Không thể kết nối CSDL'));
    datTrangThaiLoading(false);
  }
});

// Xóa viền cảnh báo lỗi ngay khi người dùng gõ phím
inputTenDN.addEventListener('input', () => {
  inputTenDN.classList.remove('is-error');
  if (!inputMatKhau.classList.contains('is-error')) {
    thongBaoLoi.classList.remove('show');
  }
});

inputMatKhau.addEventListener('input', () => {
  inputMatKhau.classList.remove('is-error');
  if (!inputTenDN.classList.contains('is-error')) {
    thongBaoLoi.classList.remove('show');
  }
});

// === Ẩn / Hiện mật khẩu ===
if (btnHienMK && iconEye && iconEyeOff) {
  btnHienMK.addEventListener('click', () => {
    const isPassword = inputMatKhau.type === 'password';
    inputMatKhau.type = isPassword ? 'text' : 'password';
    iconEye.style.display    = isPassword ? 'none' : 'inline-flex';
    iconEyeOff.style.display = isPassword ? 'inline-flex' : 'none';
    inputMatKhau.focus();
  });
}

// === Nút điều khiển cửa sổ Frameless ===
if (btnDongApp) {
  btnDongApp.addEventListener('click', () => {
    window.ipc.send('dong-cua-so-dang-nhap');
  });
}

if (btnThuNho) {
  btnThuNho.addEventListener('click', () => {
    window.ipc.send('thu-nho-cua-so-dang-nhap');
  });
}

// Chuyển tiêu điểm khi nhấn Enter ở ô tên đăng nhập
inputTenDN.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    inputMatKhau.focus();
  }
});

// Tự động focus ô tên đăng nhập khi mở giao diện
window.addEventListener('DOMContentLoaded', () => {
  if (inputTenDN) inputTenDN.focus();
});
