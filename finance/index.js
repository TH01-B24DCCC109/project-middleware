
const express = require('express');
const { getAllTuition } = require('./database');
const { startConsumer } = require('./consumer');

const app = express();
const PORT = 3002;

app.use(express.json());

// Kiểm tra trạng thái Finance
app.get('/health', (req, res) => {
    res.json({
        service: 'Finance',
        status: 'UP',
        mode: 'ASYNC'
    });
});

// Lấy danh sách học phí đã xử lý
app.get('/tuition', (req, res) => {
    try {
        const data = getAllTuition();

        res.json({
            success: true,
            total: data.length,
            data: data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Khởi động Finance Consumer và REST API
async function startFinance() {
    await startConsumer();

    app.listen(PORT, () => {
        console.log(`Finance API: http://localhost:${PORT}`);
        console.log('Finance Service đang hoạt động');
    });
}

startFinance().catch(error => {
    console.error('Lỗi khởi động Finance:', error.message);
    process.exit(1);
});
