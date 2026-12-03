
const amqp = require('amqplib');
const { writeLog } = require('../shared/logger');
const { isValid, createTuition } = require('./database');

const RABBITMQ_URL = process.env.AMQP_URL || 'amqp://localhost:5672';
const QUEUE = process.env.TUITION_QUEUE || 'tuition.create';

// Thời gian xử lý, mặc định 2 giây
const PROCESS_DELAY_MS = Number(process.env.PROCESS_DELAY_MS || 2000);

async function startConsumer() {
    // Kết nối RabbitMQ
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    // Khai báo hàng đợi bền vững
    await channel.assertQueue(QUEUE, {
        durable: true
    });

    // Chỉ xử lý một thông điệp tại một thời điểm
    await channel.prefetch(1);

    console.log('Finance Consumer đang hoạt động...');
    console.log('Đang lắng nghe queue:', QUEUE);
    console.log('Thời gian xử lý:', PROCESS_DELAY_MS, 'ms');

    await channel.consume(QUEUE, async (msg) => {
        if (!msg) return;

        let data;

        // Kiểm tra thông điệp đầu vào
        try {
            data = JSON.parse(msg.content.toString());

            if (!isValid(data)) {
                throw new Error('Dữ liệu không hợp lệ');
            }
        } catch (error) {
            console.error('Thông điệp lỗi:', error.message);

            // Từ chối thông điệp không hợp lệ
            channel.nack(msg, false, false);
            return;
        }

        const { requestId } = data;

        // Kiểm tra thông điệp được gửi lại
        console.log(
            'Request ID:', requestId,
            '| Redelivered:', msg.fields.redelivered
        );

        try {
            // Ghi log thời điểm tiếp nhận
            writeLog(
                'Finance',
                'ASYNC',
                requestId,
                'RECEIVED',
                'PROCESSING',
                'Đã nhận thông điệp từ RabbitMQ'
            );

            // Giả lập thời gian xử lý
            await new Promise(resolve =>
                setTimeout(resolve, PROCESS_DELAY_MS)
            );

            // Tạo học phí và kiểm tra trùng lặp
            const created = createTuition(data);

            if (created) {
                writeLog(
                    'Finance',
                    'ASYNC',
                    requestId,
                    'PROCESSED',
                    'SUCCESS',
                    'Tạo khoản học phí thành công'
                );
            } else {
                writeLog(
                    'Finance',
                    'ASYNC',
                    requestId,
                    'DUPLICATE_IGNORED',
                    'DUPLICATE',
                    'Bỏ qua yêu cầu trùng lặp'
                );
            }

            // Xác nhận sau khi xử lý thành công
            channel.ack(msg);

            console.log('ACK thành công:', requestId);

        } catch (error) {
            console.error('Lỗi xử lý:', error.message);

            try {
                writeLog(
                    'Finance',
                    'ASYNC',
                    requestId,
                    'ERROR',
                    'FAILED',
                    error.message
                );
            } catch (logError) {
                console.error(logError.message);
            }

            // Tránh gửi lại liên tục quá nhanh
            await new Promise(resolve =>
                setTimeout(resolve, 3000)
            );

            // Đưa thông điệp trở lại hàng đợi
            channel.nack(msg, false, true);
        }

    }, {
        noAck: false
    });
}

module.exports = { startConsumer };

if (require.main === module) {
    startConsumer().catch(error => {
        console.error('Lỗi Consumer:', error.message);
        process.exit(1);
    });
}
