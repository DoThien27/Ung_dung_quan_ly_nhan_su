/**
 * Module khoi tao va ket noi co so du lieu MySQL (XAMPP - Localhost)
 * Su dung mysql2 (bat dong bo, promise)
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

let pool = null;

// =====================================================
// CAU HINH KET NOI XAMPP - Chinh sua o day neu can
// =====================================================
const DB_CONFIG = {
  host:               'localhost',       // XAMPP dung localhost
  port:               3306,              // Cong mac dinh cua MySQL XAMPP
  user:               'root',            // Mac dinh XAMPP la root
  password:           '',                // De trong neu XAMPP chua dat mat khau
  database:           'quanlynhansu',    // Ten database se duoc tao tu dong
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  multipleStatements: true,              // Can thiet de chay init.sql (nhieu lenh 1 luc)
  charset:            'utf8mb4',
  enableKeepAlive:    true,              // Tu dong giu song ket noi tranh timeout
  keepAliveInitialDelay: 10000,          // Delay gui goi keepalive 10 giay
};
// =====================================================

/**
 * Lay duong dan file SQL khoi tao schema
 */
function layDuongDanSchema() {
  return path.join(__dirname, 'init.sql');
}

/**
 * Khoi tao ket noi database va kiem tra ket noi den MySQL XAMPP
 * CHI KET NOI CO SO DU LIEU, KHONG TU DONG CHAY DDL / TAO BANG MOI KHI KHOI DONG
 */
async function khoiTaoDB() {
  if (pool) return pool;

  try {
    // Tao Connection Pool chinh vao dung database
    pool = mysql.createPool(DB_CONFIG);

    // Kiem tra ket noi den co so du lieu
    const connection = await pool.getConnection();
    console.log('[DB] Ket noi thanh cong toi MySQL XAMPP (localhost:3306)!');
    console.log(`[DB] Co so du lieu "${DB_CONFIG.database}" da san sang.`);
    connection.release();
  } catch (err) {
    console.error('[DB] LOI KET NOI XAMPP MySQL:', err.message);

    if (err.code === 'ECONNREFUSED') {
      console.error('[DB] >>> XAMPP MySQL chua duoc bat! Vao XAMPP Control Panel -> Start MySQL.');
    } else if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('[DB] >>> Sai ten dang nhap/mat khau. Kiem tra lai DB_CONFIG.user va DB_CONFIG.password trong db.js');
    } else if (err.code === 'ENOTFOUND') {
      console.error('[DB] >>> Khong tim thay host. Kiem tra DB_CONFIG.host = "localhost"');
    } else if (err.code === 'ER_BAD_DB_ERROR') {
      console.error(`[DB] >>> Co so du lieu "${DB_CONFIG.database}" chua ton tai.`);
    }

    pool = null;
  }

  return pool;
}

/**
 * Ham khoi tao schema va cac bang (Chi chay khi co yeu cau chu dong / setup moi)
 */
async function khoiTaoSchemaVaBang() {
  const p = await khoiTaoDB();
  if (!p) return false;

  const connection = await p.getConnection();
  try {
    const schemaPath = layDuongDanSchema();
    if (fs.existsSync(schemaPath)) {
      const schema = fs.readFileSync(schemaPath, 'utf8');
      await connection.query(schema);
      console.log('[DB] Da chay schema DB thanh cong (tat ca cac bang da san sang).');
    }
    return true;
  } finally {
    connection.release();
  }
}

/**
 * Lay instance database (connection pool) de thuc hien truy van
 */
function layDB() {
  if (!pool) {
    // Fallback: tao pool neu chua co (truong hop goi truoc khoiTaoDB)
    pool = mysql.createPool(DB_CONFIG);
  }
  return pool;
}

/**
 * Dong ket noi database
 */
async function dongDB() {
  if (pool) {
    try {
      await pool.end();
      console.log('[DB] Da dong ket noi MySQL XAMPP.');
    } catch (e) {
      console.error('[DB] Loi khi dong ket noi:', e.message);
    }
    pool = null;
  }
}

/**
 * Kiem tra xem ket noi co dang san sang hay khong
 */
async function isKetNoiSanSang() {
  if (!pool) return false;
  try {
    const conn = await pool.getConnection();
    conn.release();
    return true;
  } catch (e) {
    return false;
  }
}

module.exports = { khoiTaoDB, khoiTaoSchemaVaBang, layDB, dongDB, isKetNoiSanSang, DB_CONFIG };
