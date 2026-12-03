
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

// Khởi tạo cơ sở dữ liệu SQLite
const db = new DatabaseSync(
    path.join(__dirname, 'tuition.db')
);

// Tạo bảng lưu khoản học phí
db.exec(`
    CREATE TABLE IF NOT EXISTS tuition (
        requestId TEXT PRIMARY KEY,
        studentId TEXT NOT NULL,
        term TEXT,
        amount NUMERIC NOT NULL,
        description TEXT,
        createdAt TEXT NOT NULL
    )
`);

// Bổ sung cột cho database cũ mà không mất dữ liệu
const columns = db.prepare('PRAGMA table_info(tuition)').all();

if (!columns.some(column => column.name === 'term')) {
    db.exec('ALTER TABLE tuition ADD COLUMN term TEXT');
}

if (!columns.some(column => column.name === 'description')) {
    db.exec('ALTER TABLE tuition ADD COLUMN description TEXT');
}

// Kiểm tra dữ liệu đầu vào
function isValid(data) {
    return data &&
        typeof data.requestId === 'string' &&
        data.requestId.trim() !== '' &&
        typeof data.studentId === 'string' &&
        data.studentId.trim() !== '' &&
        typeof data.term === 'string' &&
        data.term.trim() !== '' &&
        typeof data.amount === 'number' &&
        Number.isFinite(data.amount) &&
        data.amount > 0;
}

// Tạo khoản học phí và chống trùng lặp
function createTuition(data) {
    if (!isValid(data)) {
        throw new Error('Dữ liệu không hợp lệ');
    }

    const description =
        typeof data.description === 'string' &&
        data.description.trim()
            ? data.description.trim()
            : `Học phí kỳ ${data.term.trim()}`;

    const result = db.prepare(`
        INSERT INTO tuition
        (requestId, studentId, term, amount, description, createdAt)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(requestId) DO NOTHING
    `).run(
        data.requestId.trim(),
        data.studentId.trim(),
        data.term.trim(),
        data.amount,
        description,
        new Date().toISOString()
    );

    return result.changes > 0;
}

// Lấy danh sách khoản học phí
function getAllTuition() {
    return db.prepare('SELECT * FROM tuition').all();
}

module.exports = {
    isValid,
    createTuition,
    getAllTuition
};
