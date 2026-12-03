
const jwt = require('jsonwebtoken');

function generateToken(user) {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error('Chua cau hinh JWT_SECRET trong file .env');
    }

    return jwt.sign(
        {
            MaTaiKhoan: user.MaTaiKhoan,
            Email: user.Email,
            VaiTro: user.TenVaiTro
        },
        secret,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || '1d'
        }
    );
}

module.exports = generateToken;
