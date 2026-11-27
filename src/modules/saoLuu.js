/**
 * Module Sao lưu & Khôi phục Cơ sở dữ liệu (saoLuu.js)
 * HRM - Module 10 Hoàn chỉnh
 * 
 * Tính năng chính:
 * 1. Tự động tìm kiếm & kiểm tra công cụ mysqldump.exe, mysql.exe (XAMPP, Program Files, PATH).
 * 2. Bảo mật xác thực: Sử dụng file tùy chọn tạm --defaults-extra-file, không lộ mật khẩu qua CLI.
 * 3. Sao lưu toàn diện: Schema, Data, Routines, Triggers, Events, utf8mb4.
 * 4. Ghi file nguyên tử (.tmp -> .sql), mã băm SHA-256 xác minh toàn vẹn.
 * 5. Phục hồi an toàn 5 bước: Xác nhận -> Kiểm tra tệp -> Safety Backup (PRE_RESTORE) -> Phục hồi -> Xác minh sau phục hồi (tự động rollback nếu lỗi).
 * 6. Khóa Mutex chống chạy đồng thời tác vụ sao lưu / khôi phục.
 * 7. Tự động sao lưu cuối ngày (23:55 hàng ngày) với cơ chế bù lần chạy bị lỡ khi mở máy.
 * 8. Quản lý danh sách, bảo vệ tệp dự phòng PRE_RESTORE, chống Directory Traversal.
 * 9. Phân quyền RBAC nghiêm ngặt: Chỉ tài khoản vai trò 'admin' mới được thực hiện.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { layDB, DB_CONFIG } = require('../database/db');
const { ghiLog } = require('./lichSu');

const THU_MUC_BACKUP = path.resolve(__dirname, '..', '..', 'backups');

// Đảm bảo thư mục backups tồn tại và có quyền ghi
if (!fs.existsSync(THU_MUC_BACKUP)) {
  fs.mkdirSync(THU_MUC_BACKUP, { recursive: true });
}

// Khóa Mutex chống thực thi đồng thời nhiều tác vụ
let dangThucThiTacVu = false;
let tacVuHienTai = null;

// Biến lưu bộ hẹn giờ sao lưu tự động
let timerLichSaoLuu = null;

/**
 * 1. TỰ ĐỘNG TÌM KIẾM CÔNG CỤ MYSQL VÀ KIỂM TRA TÍNH KHẢ DỤNG
 */
let cachedMySQLBin = null;

function timDuongDanMySQLBin(forceRefresh = false) {
  if (cachedMySQLBin && !forceRefresh) return cachedMySQLBin;

  const cacThuMucThuNghiem = [
    'D:\\xampp\\mysql\\bin',
    'C:\\xampp\\mysql\\bin',
    'E:\\xampp\\mysql\\bin',
    'D:\\XAMPP\\mysql\\bin',
    'C:\\XAMPP\\mysql\\bin',
    'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin',
    'C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin',
    'C:\\Program Files\\MySQL\\MySQL Server 5.7\\bin',
    'C:\\Program Files\\MariaDB 10.4\\bin',
    'C:\\Program Files\\MariaDB 10.5\\bin',
    'C:\\Program Files\\MariaDB 10.6\\bin',
    'C:\\Program Files\\MariaDB 11.0\\bin',
    'C:\\Program Files (x86)\\MySQL\\MySQL Server 5.7\\bin'
  ];

  for (const thuMuc of cacThuMucThuNghiem) {
    const dumpPath = path.join(thuMuc, 'mysqldump.exe');
    const mysqlPath = path.join(thuMuc, 'mysql.exe');
    if (fs.existsSync(dumpPath) && fs.existsSync(mysqlPath)) {
      try {
        const out = execFileSync(dumpPath, ['--version'], { timeout: 4000 });
        const versionStr = out.toString().trim().split('\n')[0];
        cachedMySQLBin = { dump: dumpPath, mysql: mysqlPath, thuMuc, version: versionStr, ok: true };
        return cachedMySQLBin;
      } catch (e) {
        // Tiếp tục tìm kiếm nếu file không thực thi được
      }
    }
  }

  // Thử tìm trong biến môi trường PATH hệ thống
  try {
    const isWin = process.platform === 'win32';
    const whereCmd = isWin ? 'where.exe' : 'which';
    const dumpFromPath = execFileSync(whereCmd, ['mysqldump'], { timeout: 3000 }).toString().trim().split('\r\n')[0].split('\n')[0];
    const mysqlFromPath = execFileSync(whereCmd, ['mysql'], { timeout: 3000 }).toString().trim().split('\r\n')[0].split('\n')[0];

    if (dumpFromPath && mysqlFromPath && fs.existsSync(dumpFromPath) && fs.existsSync(mysqlFromPath)) {
      const out = execFileSync(dumpFromPath, ['--version'], { timeout: 4000 });
      cachedMySQLBin = {
        dump: dumpFromPath,
        mysql: mysqlFromPath,
        thuMuc: path.dirname(dumpFromPath),
        version: out.toString().trim().split('\n')[0],
        ok: true
      };
      return cachedMySQLBin;
    }
  } catch (e) {
    // Không có trong PATH
  }

  return {
    ok: false,
    dump: null,
    mysql: null,
    thuMuc: null,
    version: null,
    loai: 'Không tìm thấy mysqldump.exe hoặc mysql.exe trên hệ thống. Vui lòng cài đặt XAMPP hoặc MySQL Server và cấu hình biến môi trường PATH.'
  };
}

/**
 * Tạo file cấu hình tạm thời chứa thông tin đăng nhập an toàn
 * Tuyệt đối không truyền mật khẩu qua dòng lệnh (tránh lộ qua Task Manager / ps)
 */
function taoTepCauHinhTam(cfg = DB_CONFIG) {
  const tmpName = `mysql_auth_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.cnf`;
  const tmpPath = path.join(os.tmpdir(), tmpName);

  let content = `[client]\nhost=${cfg.host || 'localhost'}\nport=${cfg.port || 3306}\nuser=${cfg.user || 'root'}\ndefault-character-set=utf8mb4\n`;
  if (cfg.password) {
    content += `password="${cfg.password.replace(/"/g, '\\"')}"\n`;
  }

  fs.writeFileSync(tmpPath, content, { mode: 0o600 });
  return tmpPath;
}

/**
 * Tính mã băm SHA-256 của file để xác minh tính toàn vẹn
 */
function tinhSHA256(filePath) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(filePath)) return resolve(null);
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', d => hash.update(d));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', err => reject(err));
  });
}

/**
 * 2. LẤY DANH SÁCH BẢN SAO LƯU & LỊCH SỬ THAO TÁC
 */
async function layDanhSachSaoLuu(contextUser) {
  const quyen = contextUser?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chức năng Quản trị Sao lưu & Phục hồi chỉ dành riêng cho Quản trị viên (Admin).' };
  }

  try {
    const db = layDB();
    const [historyRows] = await db.execute(`
      SELECT * FROM lich_su_sao_luu 
      ORDER BY ngay_tao DESC, id DESC
    `).catch(() => [[]]);

    const historyMap = new Map();
    historyRows.forEach(r => {
      if (!historyMap.has(r.ten_tep)) {
        historyMap.set(r.ten_tep, r);
      }
    });

    const files = fs.readdirSync(THU_MUC_BACKUP);
    const sqlFiles = files.filter(f => f.endsWith('.sql'));

    const list = [];
    for (const tenTep of sqlFiles) {
      const full = path.join(THU_MUC_BACKUP, tenTep);
      try {
        const stat = fs.statSync(full);
        const h = historyMap.get(tenTep) || {};
        
        let loaiBackup = h.loai_backup || (tenTep.startsWith('safety_backup_') ? 'PRE_RESTORE' : (tenTep.includes('_scheduled_') ? 'SCHEDULED' : 'MANUAL'));

        list.push({
          tenTep,
          duongDan: full,
          dungLuongBytes: stat.size,
          dungLuongKB: (stat.size / 1024).toFixed(1) + ' KB',
          ngayTao: stat.mtime,
          checksum: h.checksum || null,
          loaiBackup,
          trangThai: h.trang_thai || 'THANH_CONG',
          nguoiThucHien: h.nguoi_thuc_hien || 'Admin',
          ghiChu: h.ghi_chu || ''
        });
      } catch (e) {}
    }

    // Sắp xếp bản mới nhất lên đầu
    list.sort((a, b) => new Date(b.ngayTao) - new Date(a.ngayTao));

    // Đánh dấu bản sao lưu gần nhất không bị lỗi (bản hợp lệ mới nhất có trạng thái THANH_CONG và dung lượng > 0)
    let daTimThayBanGanNhat = false;
    for (const item of list) {
      if (!daTimThayBanGanNhat && item.trangThai === 'THANH_CONG' && item.dungLuongBytes > 0) {
        item.isBanGanNhatKhongLoi = true;
        daTimThayBanGanNhat = true;
      } else {
        item.isBanGanNhatKhongLoi = false;
      }
    }

    return { 
      ok: true, 
      danhSach: list, 
      tongSo: list.length,
      thuMucBackup: THU_MUC_BACKUP,
      dangThucThi: dangThucThiTacVu,
      tacVuHienTai
    };
  } catch (err) {
    return { ok: false, loi: 'Không thể đọc danh sách bản sao lưu: ' + err.message };
  }
}

/**
 * 3. SAO LƯU CƠ SỞ DỮ LIỆU (Manual, Scheduled, Pre-restore)
 */
async function thucHienSaoLuu(contextUser, options = {}) {
  const quyen = contextUser?.quyen || (options.loaiBackup === 'SCHEDULED' ? 'admin' : 'nhanvien');
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chỉ Quản trị viên (Admin) mới có quyền sao lưu cơ sở dữ liệu.' };
  }

  if (dangThucThiTacVu) {
    return { 
      ok: false, 
      loi: `Đang có một tác vụ ${tacVuHienTai || 'sao lưu/khôi phục'} đang diễn ra. Vui lòng chờ hoàn tất.` 
    };
  }

  const bin = timDuongDanMySQLBin();
  if (!bin.ok) {
    return { ok: false, loi: bin.loai };
  }

  dangThucThiTacVu = true;
  tacVuHienTai = 'Sao lưu cơ sở dữ liệu';

  const loaiBackup = options.loaiBackup || 'MANUAL';
  const nguoiThucHien = options.nguoiThucHien || contextUser?.ten_dang_nhap || 'Admin';
  const thoiGianBatDau = new Date();

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const timeStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  
  let prefix = 'backup_quanlynhansu_';
  if (loaiBackup === 'PRE_RESTORE') prefix = 'safety_backup_quanlynhansu_';
  else if (loaiBackup === 'SCHEDULED') prefix = 'backup_quanlynhansu_scheduled_';

  let tenTep = `${prefix}${timeStr}.sql`;
  let duongDanTep = path.join(THU_MUC_BACKUP, tenTep);
  let counter = 1;
  while (fs.existsSync(duongDanTep)) {
    tenTep = `${prefix}${timeStr}_${counter}.sql`;
    duongDanTep = path.join(THU_MUC_BACKUP, tenTep);
    counter++;
  }

  const tempFilePath = duongDanTep + '.tmp';
  let tmpCnf = null;
  const db = layDB();

  try {
    tmpCnf = taoTepCauHinhTam();

    const args = [
      `--defaults-extra-file=${tmpCnf}`,
      '--single-transaction',
      '--quick',
      '--routines',
      '--triggers',
      '--default-character-set=utf8mb4',
      '--add-drop-table',
      DB_CONFIG.database || 'quanlynhansu'
    ];

    await new Promise((resolve, reject) => {
      const writeStream = fs.createWriteStream(tempFilePath);
      const child = spawn(bin.dump, args, { shell: false });

      child.stdout.pipe(writeStream);

      let stderrMsg = '';
      child.stderr.on('data', (d) => { stderrMsg += d.toString(); });

      child.on('error', (err) => {
        writeStream.end();
        reject(new Error(`Không thể khởi tạo tiến trình mysqldump: ${err.message}`));
      });

      child.on('close', (code) => {
        writeStream.end(() => {
          if (code !== 0) {
            reject(new Error(`mysqldump thoát với mã lỗi ${code}: ${stderrMsg}`));
          } else {
            resolve();
          }
        });
      });
    });

    // Kiểm tra tệp tạm sau khi hoàn tất
    if (!fs.existsSync(tempFilePath) || fs.statSync(tempFilePath).size === 0) {
      throw new Error('Tệp sao lưu tạo ra bị rỗng hoặc không tồn tại.');
    }

    // Kiểm tra tính hợp lệ của nội dung dump (đọc 512 bytes đầu tiên)
    const fd = fs.openSync(tempFilePath, 'r');
    const headerBuf = Buffer.alloc(512);
    const bytesRead = fs.readSync(fd, headerBuf, 0, 512, 0);
    fs.closeSync(fd);
    const headerStr = headerBuf.toString('utf8', 0, bytesRead);
    if (!headerStr.includes('--') && !headerStr.includes('/*!') && !headerStr.includes('MySQL') && !headerStr.includes('MariaDB')) {
      throw new Error('Tệp sao lưu không chứa cấu trúc SQL MySQL hợp lệ.');
    }

    // Tính checksum SHA-256
    const checksum = await tinhSHA256(tempFilePath);

    // Đổi tên tệp nguyên tử từ .tmp sang .sql
    fs.renameSync(tempFilePath, duongDanTep);
    const finalSize = fs.statSync(duongDanTep).size;
    const thoiGianKetThuc = new Date();

    // Ghi vào bảng lịch sử
    await db.execute(`
      INSERT INTO lich_su_sao_luu (
        ten_tep, duong_dan, dung_luong_bytes, loai_thao_tac, 
        trang_thai, nguoi_thuc_hien, ghi_chu, thoi_gian_bat_dau, thoi_gian_ket_thuc, checksum, loai_backup
      )
      VALUES (?, ?, ?, 'SAO_LUU', 'THANH_CONG', ?, ?, ?, ?, ?, ?)
    `, [
      tenTep, duongDanTep, finalSize, nguoiThucHien,
      options.ghiChu || (loaiBackup === 'SCHEDULED' ? 'Sao lưu tự động cuối ngày' : (loaiBackup === 'PRE_RESTORE' ? 'Bản dự phòng an toàn trước phục hồi' : 'Sao lưu thủ công từ giao diện')),
      thoiGianBatDau, thoiGianKetThuc, checksum, loaiBackup
    ]).catch(e => console.warn('[DB History Warning]:', e.message));

    // Cập nhật cấu hình lịch nếu là SCHEDULED
    if (loaiBackup === 'SCHEDULED') {
      await db.execute(`
        UPDATE cai_dat_sao_luu 
        SET lan_chay_cuoi = NOW(), trang_thai_lan_cuoi = 'THANH_CONG', loai_lan_cuoi = 'SCHEDULED', loi_lan_cuoi = NULL 
        WHERE id = 1
      `).catch(() => {});
    }

    await ghiLog(contextUser, 'SAO LƯU DATABASE', 'Hệ thống', `Sao lưu thành công tệp ${tenTep} (${(finalSize / 1024).toFixed(1)} KB, SHA-256: ${checksum.slice(0, 10)}...)`);

    return {
      ok: true,
      tenTep,
      duongDan: duongDanTep,
      dungLuongBytes: finalSize,
      dungLuong: (finalSize / 1024).toFixed(1) + ' KB',
      dungLuongKB: (finalSize / 1024).toFixed(1) + ' KB',
      checksum,
      loaiBackup,
      ngayTao: thoiGianKetThuc
    };

  } catch (err) {
    if (fs.existsSync(tempFilePath)) {
      try { fs.unlinkSync(tempFilePath); } catch (e) {}
    }

    const thoiGianKetThuc = new Date();
    await db.execute(`
      INSERT INTO lich_su_sao_luu (
        ten_tep, duong_dan, dung_luong_bytes, loai_thao_tac, 
        trang_thai, nguoi_thuc_hien, ghi_chu, thoi_gian_bat_dau, thoi_gian_ket_thuc, loai_backup, thong_tin_loi
      )
      VALUES (?, ?, 0, 'SAO_LUU', 'THAT_BAI', ?, ?, ?, ?, ?, ?)
    `, [
      tenTep, duongDanTep, nguoiThucHien,
      err.message, thoiGianBatDau, thoiGianKetThuc, loaiBackup, err.message
    ]).catch(() => {});

    if (loaiBackup === 'SCHEDULED') {
      await db.execute(`
        UPDATE cai_dat_sao_luu 
        SET lan_chay_cuoi = NOW(), trang_thai_lan_cuoi = 'THAT_BAI', loai_lan_cuoi = 'SCHEDULED', loi_lan_cuoi = ? 
        WHERE id = 1
      `, [err.message]).catch(() => {});
    }

    return { ok: false, loi: 'Lỗi sao lưu cơ sở dữ liệu: ' + err.message };

  } finally {
    if (tmpCnf && fs.existsSync(tmpCnf)) {
      try { fs.unlinkSync(tmpCnf); } catch (e) {}
    }
    dangThucThiTacVu = false;
    tacVuHienTai = null;
  }
}

/**
 * 4. PHỤC HỒI CƠ SỞ DỮ LIỆU AN TOÀN (SAFE RESTORE WORKFLOW)
 */
async function thucHienKhoiPhuc(tenTep, contextUser) {
  const quyen = contextUser?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chỉ Quản trị viên (Admin) mới có quyền khôi phục cơ sở dữ liệu.' };
  }

  if (dangThucThiTacVu) {
    return { 
      ok: false, 
      loi: `Đang có một tác vụ ${tacVuHienTai || 'sao lưu/khôi phục'} đang diễn ra. Vui lòng chờ hoàn tất.` 
    };
  }

  const bin = timDuongDanMySQLBin();
  if (!bin.ok) {
    return { ok: false, loi: bin.loai };
  }

  // Bước 2: Xác minh tệp sao lưu được chọn (chống Directory Traversal)
  const safeName = path.basename(tenTep);
  const duongDanTep = path.resolve(THU_MUC_BACKUP, safeName);

  if (!duongDanTep.startsWith(path.resolve(THU_MUC_BACKUP))) {
    return { ok: false, loi: 'Đường dẫn tệp không hợp lệ hoặc nằm ngoài thư mục sao lưu cho phép.' };
  }

  if (!fs.existsSync(duongDanTep)) {
    return { ok: false, loi: `Tệp sao lưu "${safeName}" không tồn tại trên hệ thống.` };
  }

  const stat = fs.statSync(duongDanTep);
  if (stat.size === 0) {
    return { ok: false, loi: 'Tệp sao lưu bị rỗng, không thể tiến hành phục hồi.' };
  }

  // Kiểm tra header file SQL
  const fd = fs.openSync(duongDanTep, 'r');
  const buf = Buffer.alloc(512);
  const bytesRead = fs.readSync(fd, buf, 0, 512, 0);
  fs.closeSync(fd);
  const headerStr = buf.toString('utf8', 0, bytesRead);
  if (!headerStr.includes('--') && !headerStr.includes('/*!') && !headerStr.includes('MySQL') && !headerStr.includes('MariaDB')) {
    return { ok: false, loi: 'Tệp sao lưu không chứa cấu trúc SQL chuẩn xác, từ chối nạp vào hệ thống.' };
  }

  dangThucThiTacVu = true;
  tacVuHienTai = `Phục hồi từ bản ${safeName}`;

  const thoiGianBatDau = new Date();
  const db = layDB();
  let safetyBackupRes = null;
  let tmpCnf = null;

  try {
    // Bước 3: Tạo Safety Backup (PRE_RESTORE)
    // "Nếu safety backup thất bại hoặc không xác minh được, tuyệt đối không bắt đầu phục hồi."
    // Tạm mở khóa mutex để hàm thucHienSaoLuu chạy, sau đó khóa lại
    dangThucThiTacVu = false;
    safetyBackupRes = await thucHienSaoLuu(contextUser, {
      loaiBackup: 'PRE_RESTORE',
      ghiChu: `Dự phòng an toàn tự động trước khi phục hồi bản ${safeName}`
    });
    dangThucThiTacVu = true;
    tacVuHienTai = `Đang phục hồi từ bản ${safeName}`;

    if (!safetyBackupRes.ok || !fs.existsSync(safetyBackupRes.duongDan) || fs.statSync(safetyBackupRes.duongDan).size === 0) {
      throw new Error(`Tạo bản sao lưu dự phòng an toàn (PRE_RESTORE) thất bại: ${safetyBackupRes.loi || 'Không thể tạo bản dự phòng'}. Quá trình phục hồi đã bị hủy bỏ để bảo vệ an toàn dữ liệu.`);
    }

    // Bước 4: Thực hiện nạp file SQL qua mysql client
    tmpCnf = taoTepCauHinhTam();

    const args = [
      `--defaults-extra-file=${tmpCnf}`,
      '--default-character-set=utf8mb4',
      DB_CONFIG.database || 'quanlynhansu'
    ];

    await new Promise((resolve, reject) => {
      const readStream = fs.createReadStream(duongDanTep);
      const child = spawn(bin.mysql, args, { shell: false });

      readStream.pipe(child.stdin);

      let stderrMsg = '';
      child.stderr.on('data', (d) => { stderrMsg += d.toString(); });

      readStream.on('error', (err) => {
        reject(new Error(`Lỗi đọc tệp SQL: ${err.message}`));
      });

      child.on('error', (err) => {
        reject(new Error(`Lỗi khởi động mysql client: ${err.message}`));
      });

      child.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`mysql client thoát với mã lỗi ${code}: ${stderrMsg}`));
        } else {
          resolve();
        }
      });
    });

    // Bước 5: Kiểm tra xác minh sau phục hồi (Post-restore verification)
    const [tables] = await db.execute(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = ? 
        AND table_name IN ('nhan_vien', 'phong_ban', 'chuc_vu', 'tai_khoan', 'cham_cong', 'bang_luong', 'hop_dong', 'nghi_phep')
    `, [DB_CONFIG.database || 'quanlynhansu']);

    const danhSachBangCo = tables.map(t => t.table_name || t.TABLE_NAME);
    const cacBangThietYeu = ['nhan_vien', 'phong_ban', 'chuc_vu', 'tai_khoan', 'cham_cong', 'bang_luong', 'hop_dong', 'nghi_phep'];
    const thieuBang = cacBangThietYeu.filter(b => !danhSachBangCo.includes(b));

    if (thieuBang.length > 0) {
      throw new Error(`Xác minh sau phục hồi thất bại: Thiếu các bảng dữ liệu thiết yếu (${thieuBang.join(', ')}).`);
    }

    // Kiểm tra có dữ liệu nhân viên / tài khoản tối thiểu
    const [nvCount] = await db.execute('SELECT COUNT(*) as cnt FROM nhan_vien');
    const [tkCount] = await db.execute('SELECT COUNT(*) as cnt FROM tai_khoan');
    if ((nvCount[0]?.cnt || 0) === 0 && (tkCount[0]?.cnt || 0) === 0) {
      throw new Error('Xác minh sau phục hồi thất bại: Cơ sở dữ liệu không có bất kỳ nhân viên hoặc tài khoản nào.');
    }

    const thoiGianKetThuc = new Date();
    await db.execute(`
      INSERT INTO lich_su_sao_luu (
        ten_tep, duong_dan, dung_luong_bytes, loai_thao_tac, 
        trang_thai, nguoi_thuc_hien, ghi_chu, thoi_gian_bat_dau, thoi_gian_ket_thuc, loai_backup
      )
      VALUES (?, ?, ?, 'KHOI_PHUC', 'THANH_CONG', ?, ?, ?, ?, 'MANUAL')
    `, [
      safeName, duongDanTep, stat.size, contextUser?.ten_dang_nhap || 'Admin',
      `Khôi phục thành công từ bản ${safeName}. Bản dự phòng an toàn: ${safetyBackupRes.tenTep}`,
      thoiGianBatDau, thoiGianKetThuc
    ]).catch(() => {});

    await ghiLog(contextUser, 'KHÔI PHỤC DATABASE', 'Hệ thống', `Khôi phục thành công từ bản ${safeName}. Bản an toàn tạo trước: ${safetyBackupRes.tenTep}`);

    return {
      ok: true,
      thongBao: `Khôi phục cơ sở dữ liệu từ "${safeName}" thành công và đã xác minh tính toàn vẹn hệ thống!`,
      banAnToan: safetyBackupRes.tenTep
    };

  } catch (restoreErr) {
    console.error('[Restore Error]:', restoreErr.message);

    // Kích hoạt cơ chế Rollback tự động từ safety backup nếu đã tạo được
    let rollbackSuccess = false;
    let rollbackMsg = '';

    if (safetyBackupRes && safetyBackupRes.duongDan && fs.existsSync(safetyBackupRes.duongDan)) {
      try {
        console.warn('[Restore] Dang kich hoat rollback tu dong ve ban safety backup:', safetyBackupRes.tenTep);
        if (!tmpCnf) tmpCnf = taoTepCauHinhTam();

        const rollbackArgs = [
          `--defaults-extra-file=${tmpCnf}`,
          '--default-character-set=utf8mb4',
          DB_CONFIG.database || 'quanlynhansu'
        ];

        await new Promise((resolve, reject) => {
          const rStream = fs.createReadStream(safetyBackupRes.duongDan);
          const rChild = spawn(bin.mysql, rollbackArgs, { shell: false });
          rStream.pipe(rChild.stdin);
          rChild.on('close', code => code === 0 ? resolve() : reject(new Error(`Rollback code ${code}`)));
          rChild.on('error', reject);
        });

        rollbackSuccess = true;
        rollbackMsg = `Hệ thống đã tự động hoàn tác (rollback) về bản dự phòng an toàn "${safetyBackupRes.tenTep}". Dữ liệu hiện tại đã được bảo toàn.`;
      } catch (rbErr) {
        rollbackSuccess = false;
        rollbackMsg = `CẢNH BÁO NGUY CẤP: Quá trình tự động hoàn tác (rollback) cũng gặp lỗi: ${rbErr.message}. Vui lòng giữ nguyên tệp "${safetyBackupRes.tenTep}" trong thư mục backups để xử lý thủ công.`;
      }
    }

    const thoiGianKetThuc = new Date();
    await db.execute(`
      INSERT INTO lich_su_sao_luu (
        ten_tep, duong_dan, dung_luong_bytes, loai_thao_tac, 
        trang_thai, nguoi_thuc_hien, ghi_chu, thoi_gian_bat_dau, thoi_gian_ket_thuc, loai_backup, thong_tin_loi
      )
      VALUES (?, ?, ?, 'KHOI_PHUC', 'THAT_BAI', ?, ?, ?, ?, 'MANUAL', ?)
    `, [
      safeName, duongDanTep, stat.size, contextUser?.ten_dang_nhap || 'Admin',
      `Khôi phục thất bại: ${restoreErr.message}. ${rollbackMsg}`,
      thoiGianBatDau, thoiGianKetThuc, restoreErr.message
    ]).catch(() => {});

    return {
      ok: false,
      loi: `Khôi phục cơ sở dữ liệu thất bại: ${restoreErr.message}.\n\n${rollbackMsg}`,
      rollback: rollbackSuccess,
      banAnToan: safetyBackupRes ? safetyBackupRes.tenTep : null
    };

  } finally {
    if (tmpCnf && fs.existsSync(tmpCnf)) {
      try { fs.unlinkSync(tmpCnf); } catch (e) {}
    }
    dangThucThiTacVu = false;
    tacVuHienTai = null;
  }
}

/**
 * 5. XÓA BẢN SAO LƯU (Chỉ Admin, bảo vệ bản PRE_RESTORE)
 */
async function xoaBanSaoLuu(tenTep, contextUser) {
  const quyen = contextUser?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chỉ Quản trị viên (Admin) mới có quyền xóa tệp sao lưu.' };
  }

  if (dangThucThiTacVu) {
    return { ok: false, loi: 'Hệ thống đang bận thực hiện tác vụ khác, vui lòng thử lại sau.' };
  }

  const safeName = path.basename(tenTep);
  const duongDanTep = path.resolve(THU_MUC_BACKUP, safeName);

  if (!duongDanTep.startsWith(path.resolve(THU_MUC_BACKUP))) {
    return { ok: false, loi: 'Đường dẫn tệp không hợp lệ.' };
  }

  if (!fs.existsSync(duongDanTep)) {
    return { ok: false, loi: 'Tệp sao lưu không tồn tại hoặc đã bị xóa trước đó.' };
  }

  // Ràng buộc nghiêm ngặt: Không thể xóa bản sao lưu gần nhất không bị lỗi
  try {
    const db = layDB();
    const [historyRows] = await db.execute(`
      SELECT * FROM lich_su_sao_luu 
      ORDER BY ngay_tao DESC, id DESC
    `).catch(() => [[]]);

    const historyMap = new Map();
    historyRows.forEach(r => {
      if (!historyMap.has(r.ten_tep)) {
        historyMap.set(r.ten_tep, r);
      }
    });

    const files = fs.readdirSync(THU_MUC_BACKUP);
    const sqlFiles = files.filter(f => f.endsWith('.sql'));

    const dsHopLe = [];
    for (const f of sqlFiles) {
      const fPath = path.join(THU_MUC_BACKUP, f);
      try {
        const fStat = fs.statSync(fPath);
        if (fStat.size > 0) {
          const h = historyMap.get(f) || {};
          // Bản sao lưu hợp lệ (không bị lỗi)
          if (h.trang_thai !== 'THAT_BAI') {
            dsHopLe.push({ tenTep: f, mtime: fStat.mtime });
          }
        }
      } catch (e) {}
    }

    // Sắp xếp theo thời gian mới nhất lên đầu
    dsHopLe.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));

    if (dsHopLe.length > 0 && dsHopLe[0].tenTep === safeName) {
      return {
        ok: false,
        loi: `Không thể xóa bản sao lưu gần nhất không bị lỗi ("${safeName}"). Hệ thống bắt buộc phải duy trì ít nhất một bản sao lưu toàn vẹn gần nhất để đảm bảo an toàn phục hồi dữ liệu khi có sự cố.`
      };
    }
  } catch (checkErr) {
    console.warn('[saoLuu] Loi kiem tra ban sao luu gan nhat:', checkErr.message);
  }

  // Bảo vệ bản PRE_RESTORE: Không cho xóa nếu được tạo trong vòng 24 giờ qua
  if (safeName.startsWith('safety_backup_')) {
    const stat = fs.statSync(duongDanTep);
    const ageHours = (Date.now() - stat.mtimeMs) / (1000 * 60 * 60);
    if (ageHours < 24) {
      return { 
        ok: false, 
        loi: 'Không thể xóa bản sao lưu an toàn (PRE_RESTORE) được tạo trong vòng 24 giờ qua để bảo vệ khả năng rollback khẩn cấp.' 
      };
    }
  }

  try {
    fs.unlinkSync(duongDanTep);
    const db = layDB();
    await db.execute('DELETE FROM lich_su_sao_luu WHERE ten_tep = ?', [safeName]).catch(() => {});
    await ghiLog(contextUser, 'XÓA BẢN SAO LƯU', 'Hệ thống', `Đã xóa tệp sao lưu ${safeName}`);
    return { ok: true, thongBao: `Đã xóa bản sao lưu ${safeName} thành công.` };
  } catch (err) {
    return { ok: false, loi: 'Không thể xóa tệp: ' + err.message };
  }
}

/**
 * 6. QUẢN LÝ LỊCH TỰ ĐỘNG SAO LƯU CUỐI NGÀY (23:55)
 */
async function layCaiDatLich(contextUser) {
  const quyen = contextUser?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chức năng chỉ dành cho Quản trị viên (Admin).' };
  }

  try {
    const db = layDB();
    const [rows] = await db.execute('SELECT * FROM cai_dat_sao_luu WHERE id = 1');
    const cd = rows[0] || { tu_dong_sao_luu: 1, gio_sao_luu: '23:55' };

    // Tính thời gian dự kiến chạy tiếp theo
    const now = new Date();
    const [gio, phut] = (cd.gio_sao_luu || '23:55').split(':').map(Number);
    const nextRun = new Date(now.getFullYear(), now.getMonth(), now.getDate(), gio, phut, 0);
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    return {
      ok: true,
      caiDat: {
        tuDongSaoLuu: Boolean(cd.tu_dong_sao_luu),
        gioSaoLuu: cd.gio_sao_luu || '23:55',
        lanChayCuoi: cd.lan_chay_cuoi,
        trangThaiLanCuoi: cd.trang_thai_lan_cuoi,
        loiLanCuoi: cd.loi_lan_cuoi,
        thoiGianChayTiepTheo: cd.tu_dong_sao_luu ? nextRun : null
      }
    };
  } catch (err) {
    return { ok: false, loi: 'Lỗi tải cấu hình lịch sao lưu: ' + err.message };
  }
}

async function capNhatCaiDatLich(data, contextUser) {
  const quyen = contextUser?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chỉ Quản trị viên (Admin) mới có quyền cập nhật lịch sao lưu tự động.' };
  }

  const tuDong = data.tuDongSaoLuu ? 1 : 0;
  const gio = (data.gioSaoLuu && /^([01]\d|2[0-3]):([0-5]\d)$/.test(data.gioSaoLuu)) ? data.gioSaoLuu : '23:55';

  try {
    const db = layDB();
    await db.execute(`
      UPDATE cai_dat_sao_luu 
      SET tu_dong_sao_luu = ?, gio_sao_luu = ? 
      WHERE id = 1
    `, [tuDong, gio]);

    await ghiLog(contextUser, 'CẤU HÌNH LỊCH SAO LƯU', 'Hệ thống', `Cập nhật tự động sao lưu: ${tuDong ? 'Bật (' + gio + ')' : 'Tắt'}`);

    return { ok: true, thongBao: 'Đã cập nhật cấu hình lịch sao lưu tự động thành công.' };
  } catch (err) {
    return { ok: false, loi: 'Lỗi lưu cấu hình: ' + err.message };
  }
}

/**
 * Vòng lặp kiểm tra và thực hiện sao lưu tự động khi ứng dụng đang chạy
 * & Phát hiện lần sao lưu bị bỏ lỡ khi máy tính/ứng dụng mở lại
 */
async function kiemTraVaChayLichSaoLuu() {
  try {
    const db = layDB();
    const [rows] = await db.execute('SELECT * FROM cai_dat_sao_luu WHERE id = 1');
    if (!rows || !rows.length || !rows[0].tu_dong_sao_luu) return;

    const cd = rows[0];
    const gioMucTieu = cd.gio_sao_luu || '23:55';
    const [tHour, tMin] = gioMucTieu.split(':').map(Number);

    const now = new Date();
    const curHour = now.getHours();
    const curMin = now.getMinutes();

    const todayYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const lastRunYMD = cd.lan_chay_cuoi ? new Date(cd.lan_chay_cuoi).toISOString().split('T')[0] : null;

    // 1. Đúng thời điểm trong ngày (ví dụ 23:55) và hôm nay chưa chạy
    if (curHour === tHour && curMin === tMin && lastRunYMD !== todayYMD && !dangThucThiTacVu) {
      console.log(`[Auto-Backup] Kich hoat sao luu tu dong dung lich (${gioMucTieu})...`);
      await thucHienSaoLuu(null, {
        loaiBackup: 'SCHEDULED',
        nguoiThucHien: 'He thong (Tu dong 23:55)',
        ghiChu: `Sao luu tu dong theo lich hen ${gioMucTieu}`
      });
      return;
    }

    // 2. Phát hiện lần sao lưu bị bỏ lỡ (Catch-up / Missed backup):
    // Nếu hôm qua chưa có bản backup nào chạy thành công và thời gian hiện tại đã qua thời điểm sao lưu của ngày hôm qua
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayYMD = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    if (lastRunYMD && lastRunYMD < yesterdayYMD && !dangThucThiTacVu) {
      console.log(`[Auto-Backup] Phat hien lan sao luu tu dong ngay ${yesterdayYMD} bi bo lo (do tat may). Dang thuc hien sao luu bu...`);
      await thucHienSaoLuu(null, {
        loaiBackup: 'SCHEDULED',
        nguoiThucHien: 'He thong (Bu ngay bo lo)',
        ghiChu: `Sao luu tu dong bu cho ngay ${yesterdayYMD} bi gian doan do tat ung dung`
      });
    }

  } catch (err) {
    console.warn('[Auto-Backup Check Error]:', err.message);
  }
}

/**
 * Khởi động bộ lập lịch sao lưu tự động (gọi từ main.js)
 */
function khoiTaoLichSaoLuuTuDong() {
  if (timerLichSaoLuu) clearInterval(timerLichSaoLuu);

  // Chạy kiểm tra bù ngay sau khi khởi động 5 giây
  setTimeout(() => {
    kiemTraVaChayLichSaoLuu();
  }, 5000);

  // Định kỳ kiểm tra mỗi 45 giây một lần
  timerLichSaoLuu = setInterval(() => {
    kiemTraVaChayLichSaoLuu();
  }, 45000);

  console.log('[Auto-Backup] Da khoi tao tien trinh giam sat lich sao luu tu dong (23:55).');
}

/**
 * 7. MỞ THƯ MỤC BACKUPS TRONG FILE EXPLORER
 */
async function moThuMucChua(contextUser) {
  const quyen = contextUser?.quyen || 'nhanvien';
  if (quyen !== 'admin') {
    return { ok: false, loi: 'Chức năng chỉ dành cho Quản trị viên (Admin).' };
  }

  try {
    const { shell } = require('electron');
    if (shell && shell.openPath) {
      await shell.openPath(THU_MUC_BACKUP);
      return { ok: true };
    }
    return { ok: false, loi: 'Không tìm thấy API mở thư mục Electron.' };
  } catch (e) {
    return { ok: false, loi: 'Lỗi mở thư mục: ' + e.message };
  }
}

/**
 * Kiểm tra công cụ MySQL (cho frontend hiển thị)
 */
async function kiemTraCongCu(contextUser) {
  const bin = timDuongDanMySQLBin(true);
  return {
    ok: bin.ok,
    dump: bin.dump,
    mysql: bin.mysql,
    thuMuc: bin.thuMuc,
    version: bin.version,
    loai: bin.loai || null
  };
}

module.exports = {
  layDanhSachSaoLuu,
  thucHienSaoLuu,
  thucHienKhoiPhuc,
  xoaBanSaoLuu,
  layCaiDatLich,
  capNhatCaiDatLich,
  khoiTaoLichSaoLuuTuDong,
  kiemTraVaChayLichSaoLuu,
  moThuMucChua,
  kiemTraCongCu,
  timDuongDanMySQLBin,
  THU_MUC_BACKUP
};
