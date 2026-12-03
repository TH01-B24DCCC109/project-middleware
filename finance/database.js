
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
        amount INTEGER NOT NULL,
        createdAt TEXT NOT NULL
    )
`);

// Kiểm tra dữ liệu đầu vào
function isValid(data) {
    return data &&
        typeof data.requestId === 'string' &&
        data.requestId.trim() !== '' &&
        typeof data.studentId === 'string' &&
        data.studentId.trim() !== '' &&
        Number.isSafeInteger(data.amount) &&
        data.amount > 0;
}

// Tạo khoản học phí và chống trùng lặp
function createTuition(data) {
    if (!isValid(data)) {
        throw new Error('Dữ liệu không hợp lệ');
    }

    const result = db.prepare(`
        INSERT INTO tuition
        (requestId, studentId, amount, createdAt)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(requestId) DO NOTHING
    `).run(
        data.requestId,
        data.studentId,
        data.amount,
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
