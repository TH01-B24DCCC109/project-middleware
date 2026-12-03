
const amqp = require('amqplib');
const { writeLog } = require('../shared/logger');

const RABBITMQ_URL = process.env.AMQP_URL || 'amqp://localhost:5672';
const QUEUE = process.env.TUITION_QUEUE || 'tuition.create';

async function sendMessage() {
    const connection = await amqp.connect(RABBITMQ_URL);

    try {
        const channel = await connection.createConfirmChannel();

        // Khai báo hàng đợi bền vững
        await channel.assertQueue(QUEUE, {
            durable: true
        });

        // Dữ liệu học phí kiểm thử
        const data = {
            requestId: process.argv[2] || `REQ-${Date.now()}`,
            studentId: 'SV001',
            term: '2026-2027-1',
            amount: 5000000,
            description: 'Học phí học kỳ 1'
        };

        // Ghi log trước khi gửi
        writeLog(
            'Academic-Test',
            'ASYNC',
            data.requestId,
            'SENT',
            'PENDING',
            'Bắt đầu gửi yêu cầu tạo học phí'
        );

        // Gửi thông điệp bền vững
        channel.sendToQueue(
            QUEUE,
            Buffer.from(JSON.stringify(data)),
            {
                persistent: true,
                contentType: 'application/json',
                messageId: data.requestId,
                type: 'tuition.create'
            }
        );

        // Chờ RabbitMQ xác nhận tiếp nhận
        await channel.waitForConfirms();

        console.log('RabbitMQ đã xác nhận tiếp nhận thông điệp');
        console.log('Queue:', QUEUE);
        console.log('Gửi thông điệp thành công:', data);

        await channel.close();

    } finally {
        await connection.close();
    }
}

sendMessage().catch(error => {
    console.error('Lỗi gửi thông điệp:', error.message);
    process.exitCode = 1;
});
