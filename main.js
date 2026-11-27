/**
 * Electron Main Process
 * Entry point cua ung dung desktop
 */

const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const { khoiTaoDB, layDB, dongDB } = require('./src/database/db');
const { dangKyHandlers, setContext } = require('./src/ipc/handlers');

// Tat GPU cache ghi xuong dia tren Windows de tranh loi khoa tap tin cache (Access is denied 0x5)
app.commandLine.appendSwitch('disable-gpu-cache');

let cuaSoChinh = null;
let cuaSoDangNhap = null;

/**
 * Tao cua so dang nhap
 */
function taoCuaSoDangNhap() {
  cuaSoDangNhap = new BrowserWindow({
    width: 860,
    height: 520,
    center: true,
    resizable: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'src', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'Quan Ly Nhan Su - Dang Nhap',
    backgroundColor: '#00000000',
  });

  cuaSoDangNhap.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  cuaSoDangNhap.once('ready-to-show', () => cuaSoDangNhap.show());

  // Nhan su kien mo cua so chinh sau khi dang nhap thanh cong
  ipcMain.removeAllListeners('mo-cua-so-chinh');
  ipcMain.once('mo-cua-so-chinh', (_, thongTinNguoiDung) => {
    setContext(thongTinNguoiDung);
    taoCuaSoChinh(thongTinNguoiDung);
  });
}

/**
 * Tao cua so chinh sau khi dang nhap
 */
function taoCuaSoChinh(thongTinNguoiDung) {
  cuaSoChinh = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'src', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'Quản Lý Nhân Sự',
    backgroundColor: '#ffffff',
  });

  // An menu mac dinh
  Menu.setApplicationMenu(null);

  cuaSoChinh.loadFile(path.join(__dirname, 'renderer', 'app.html'));

  cuaSoChinh.once('ready-to-show', () => {
    if (cuaSoChinh && !cuaSoChinh.isDestroyed()) {
      cuaSoChinh.maximize();
      cuaSoChinh.show();
      cuaSoChinh.focus();

      // Dong cua so dang nhap sau khi cua so chinh da hien thi muot ma
      if (cuaSoDangNhap && !cuaSoDangNhap.isDestroyed()) {
        cuaSoDangNhap.close();
        cuaSoDangNhap = null;
      }
    }
  });

  // Gui thong tin nguoi dung len renderer (gui moi khi finish load ke ca sau reload)
  cuaSoChinh.webContents.on('did-finish-load', () => {
    if (cuaSoChinh && !cuaSoChinh.isDestroyed()) {
      cuaSoChinh.webContents.send('nhan-thong-tin-nguoi-dung', thongTinNguoiDung);
    }
  });

  // Xu ly dang xuat - remove listener cu truoc de tranh dang ky nhieu lan
  ipcMain.removeAllListeners('dang-xuat');
  ipcMain.on('dang-xuat', () => {
    setContext(null);
    if (cuaSoChinh && !cuaSoChinh.isDestroyed()) {
      cuaSoChinh.close();
      cuaSoChinh = null;
    }
    taoCuaSoDangNhap();
  });

  cuaSoChinh.on('closed', () => { cuaSoChinh = null; });
}

// Khoa single-instance de tranh truong hop chay trung lap nhieu tien trinh gay xung dot cache va DB
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (cuaSoChinh && !cuaSoChinh.isDestroyed()) {
      if (cuaSoChinh.isMinimized()) cuaSoChinh.restore();
      cuaSoChinh.focus();
    } else if (cuaSoDangNhap && !cuaSoDangNhap.isDestroyed()) {
      if (cuaSoDangNhap.isMinimized()) cuaSoDangNhap.restore();
      cuaSoDangNhap.focus();
    }
  });

  // Khoi chay ung dung
  app.whenReady().then(() => {
    // Dang ky tat ca IPC handlers nghiep vu
    dangKyHandlers();

    // Window controls cho cua so dang nhap
    ipcMain.on('dong-cua-so-dang-nhap', () => {
      if (cuaSoDangNhap && !cuaSoDangNhap.isDestroyed()) cuaSoDangNhap.close();
      else app.quit();
    });
    ipcMain.on('thu-nho-cua-so-dang-nhap', () => {
      if (cuaSoDangNhap && !cuaSoDangNhap.isDestroyed()) cuaSoDangNhap.minimize();
    });

    taoCuaSoDangNhap();

    // Khoi tao database va khoi dong cac tien trinh nen he thong
    (async () => {
      try {
        const database = await khoiTaoDB();
        if (!database) {
          dialog.showMessageBox({
            type: 'error',
            title: 'Lỗi Kết Nối Database',
            message: 'Không thể kết nối tới MySQL XAMPP (localhost:3306).',
            detail: 'Vui lòng mở XAMPP Control Panel -> Start MySQL, sau đó khởi động lại ứng dụng.',
            buttons: ['Đóng']
          });
          return;
        }

        console.log('[App] He thong khoi dong che do van hanh thuc te (Production Mode). Co so du lieu san sang.');
        
        // Khoi dong tien trinh lap lich sao luu tu dong cuoi ngay (23:55)
        const saoLuu = require('./src/modules/saoLuu');
        saoLuu.khoiTaoLichSaoLuuTuDong();
      } catch(e) { 
        console.warn('[Main] Loi DB/AutoBackup:', e.message); 
      }
    })();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) taoCuaSoDangNhap();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  dongDB();
});

// Bat loi toan cuc
process.on('uncaughtException', (err) => {
  console.error('[Main] Loi khong xu ly duoc:', err);
});
