
require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');

const { connectDB } = require('./config/database');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');
const orderRoutes = require('./routes/orderRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { normalizeError } = require('./utils/helpers');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware co ban
app.use(cors());
app.use(express.json({ limit: '10kb' }));

// Giao dien web (thu muc public)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Kiem tra server
app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'ShopQuanAo Backend dang hoat dong!' });
});

// API Auth
app.use('/api/auth', authRoutes);
// API Products
app.use('/api/products', productRoutes);
// API Cart
app.use('/api/cart', cartRoutes);
// API Orders
app.use('/api/orders', orderRoutes);
// API Categories (cong khai)
app.use('/api/categories', categoryRoutes);
// API quan tri (Admin + NhanVien)
app.use('/api/admin', adminRoutes);

// Xu ly loi chung
app.use((err, req, res, next) => {
    // Loi da biet (loi nghiep vu, loi tu stored procedure, trung du lieu...) -> tra thong bao ro rang
    const known = normalizeError(err);
    if (known) {
        return res.status(known.status).json({
            success: false,
            message: known.message
        });
    }

    console.error('SERVER ERROR:', err);
    res.status(500).json({
        success: false,
        message: 'Loi may chu. Vui long thu lai sau.'
    });
});

// Khoi dong server
async function startServer() {
    try {
        if (!process.env.JWT_SECRET) {
            throw new Error('Thieu JWT_SECRET trong file .env');
        }

        await connectDB();

        console.log('Dang khoi dong HTTP Server...');

        const server = app.listen(PORT, () => {
            console.log('================================');
            console.log(`Backend: http://localhost:${PORT}`);
            console.log(`Auth API: http://localhost:${PORT}/api/auth`);
            console.log(`Product API: http://localhost:${PORT}/api/products`);
            console.log(`Admin API: http://localhost:${PORT}/api/admin`);
            console.log('================================');
        });

        server.on('close', () => {
            console.log('CANH BAO: HTTP Server da dong!');
        });

        server.on('error', (error) => {
            console.error('HTTP SERVER ERROR:', error);
        });

    } catch (error) {
        console.error('Khong the khoi dong Backend!');
        console.error(error);
        process.exit(1);
    }
}

startServer();
