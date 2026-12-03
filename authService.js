
const { sql, pool } = require('../config/database');
const bcrypt = require('bcryptjs');

function createError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// DANG KY
async function register({ HoTen, Email, MatKhau, SoDienThoai } = {}) {
    if (
        typeof HoTen !== 'string' ||
        typeof Email !== 'string' ||
        typeof MatKhau !== 'string' ||
        (SoDienThoai !== undefined && SoDienThoai !== null && typeof SoDienThoai !== 'string')
    ) {
        throw createError('Vui long nhap day du thong tin.', 400);
    }

    HoTen = HoTen.trim();
    Email = Email.trim().toLowerCase();

    if (!HoTen || !Email || !MatKhau) {
        throw createError('Vui long nhap day du thong tin.', 400);
    }

    if (HoTen.length > 100) {
        throw createError('Ho ten toi da 100 ky tu.', 400);
    }

    if (Email.length > 150) {
        throw createError('Email toi da 150 ky tu.', 400);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(Email)) {
        throw createError('Email khong hop le.', 400);
    }

    if (
        typeof MatKhau !== 'string' ||
        MatKhau.length < 8 ||
        Buffer.byteLength(MatKhau, 'utf8') > 72
    ) {
        throw createError(
            'Mat khau phai co it nhat 8 ky tu va toi da 72 byte.',
            400
        );
    }

    if (SoDienThoai && SoDienThoai.length > 20) {
        throw createError('So dien thoai toi da 20 ky tu.', 400);
    }

    const existingUser = await pool.request()
        .input('Email', sql.NVarChar(150), Email)
        .query(`
            SELECT MaTaiKhoan
            FROM dbo.TaiKhoan
            WHERE Email = @Email
        `);

    if (existingUser.recordset.length > 0) {
        throw createError('Email da duoc dang ky.', 409);
    }

    // Luon gan vai tro KhachHang tu database
    const roleResult = await pool.request().query(`
        SELECT MaVaiTro
        FROM dbo.VaiTro
        WHERE TenVaiTro = N'KhachHang'
    `);

    if (roleResult.recordset.length === 0) {
        throw createError('Khong tim thay vai tro KhachHang.', 500);
    }

    const MaVaiTro = roleResult.recordset[0].MaVaiTro;

    const MatKhauHash = await bcrypt.hash(MatKhau, 12);

    try {
        const result = await pool.request()
            .input('MaVaiTro', sql.Int, MaVaiTro)
            .input('HoTen', sql.NVarChar(100), HoTen)
            .input('Email', sql.NVarChar(150), Email)
            .input('MatKhauHash', sql.NVarChar(255), MatKhauHash)
            .input(
                'SoDienThoai',
                sql.NVarChar(20),
                SoDienThoai || null
            )
            .query(`
                INSERT INTO dbo.TaiKhoan (
                    MaVaiTro,
                    HoTen,
                    Email,
                    MatKhauHash,
                    SoDienThoai
                )
                OUTPUT
                    INSERTED.MaTaiKhoan,
                    INSERTED.HoTen,
                    INSERTED.Email,
                    INSERTED.SoDienThoai,
                    INSERTED.TrangThai
                VALUES (
                    @MaVaiTro,
                    @HoTen,
                    @Email,
                    @MatKhauHash,
                    @SoDienThoai
                )
            `);

        return result.recordset[0];

    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            throw createError('Email da duoc dang ky.', 409);
        }

        throw error;
    }
}

// DANG NHAP
async function login({ Email, MatKhau } = {}) {
    if (typeof Email !== 'string' || typeof MatKhau !== 'string' || !Email || !MatKhau) {
        throw createError('Vui long nhap Email va mat khau.', 400);
    }

    Email = Email.trim().toLowerCase();

    const result = await pool.request()
        .input('Email', sql.NVarChar(150), Email)
        .query(`
            SELECT
                TK.MaTaiKhoan,
                TK.HoTen,
                TK.Email,
                TK.MatKhauHash,
                TK.SoDienThoai,
                TK.TrangThai,
                VT.TenVaiTro
            FROM dbo.TaiKhoan TK
            INNER JOIN dbo.VaiTro VT
                ON TK.MaVaiTro = VT.MaVaiTro
            WHERE TK.Email = @Email
        `);

    if (result.recordset.length === 0) {
        throw createError('Email hoac mat khau khong chinh xac.', 401);
    }

    const user = result.recordset[0];

    if (!user.TrangThai) {
        throw createError('Tai khoan da bi khoa.', 403);
    }

    const isMatch = await bcrypt.compare(
        MatKhau,
        user.MatKhauHash
    );

    if (!isMatch) {
        throw createError('Email hoac mat khau khong chinh xac.', 401);
    }

    // Khong tra MatKhauHash ra ngoai
    delete user.MatKhauHash;

    return user;
}

// LAY THONG TIN TAI KHOAN
async function getMe(MaTaiKhoan) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, MaTaiKhoan)
        .query(`
            SELECT
                TK.MaTaiKhoan,
                TK.HoTen,
                TK.Email,
                TK.SoDienThoai,
                TK.GioiTinh,
                TK.NgaySinh,
                TK.ChieuCao,
                TK.CanNang,
                TK.TrangThai,
                TK.NgayTao,
                VT.TenVaiTro
            FROM dbo.TaiKhoan TK
            INNER JOIN dbo.VaiTro VT
                ON TK.MaVaiTro = VT.MaVaiTro
            WHERE TK.MaTaiKhoan = @MaTaiKhoan
        `);

    if (result.recordset.length === 0) {
        throw createError('Khong tim thay tai khoan.', 404);
    }

    if (!result.recordset[0].TrangThai) {
        throw createError('Tai khoan da bi khoa.', 403);
    }

    return result.recordset[0];
}

module.exports = {
    register,
    login,
    getMe
};
