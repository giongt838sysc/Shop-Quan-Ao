
const jwt = require('jsonwebtoken');
const { sql, pool } = require('../config/database');

// XAC THUC TOKEN
async function protect(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Ban chua dang nhap.'
            });
        }

        const token = authHeader.split(' ')[1];

        if (!process.env.JWT_SECRET) {
            throw new Error('Chua cau hinh JWT_SECRET.');
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Kiem tra tai khoan hien tai trong database
        const result = await pool.request()
            .input(
                'MaTaiKhoan',
                sql.Int,
                decoded.MaTaiKhoan
            )
            .query(`
                SELECT
                    TK.MaTaiKhoan,
                    TK.Email,
                    TK.TrangThai,
                    VT.TenVaiTro
                FROM dbo.TaiKhoan TK
                INNER JOIN dbo.VaiTro VT
                    ON TK.MaVaiTro = VT.MaVaiTro
                WHERE TK.MaTaiKhoan = @MaTaiKhoan
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Tai khoan khong ton tai.'
            });
        }

        const user = result.recordset[0];

        if (!user.TrangThai) {
            return res.status(403).json({
                success: false,
                message: 'Tai khoan da bi khoa.'
            });
        }

        req.user = {
            MaTaiKhoan: user.MaTaiKhoan,
            Email: user.Email,
            VaiTro: user.TenVaiTro
        };

        next();

    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return res.status(401).json({
                success: false,
                message: 'Token khong hop le hoac da het han.'
            });
        }

        next(error);
    }
}

// PHAN QUYEN
function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.VaiTro)) {
            return res.status(403).json({
                success: false,
                message: 'Ban khong co quyen truy cap.'
            });
        }

        next();
    };
}

module.exports = {
    protect,
    authorize
};
