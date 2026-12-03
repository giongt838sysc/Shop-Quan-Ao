
const { sql, pool } = require('../config/database');

// Xem gio hang
async function getCart(maTaiKhoan) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .execute('dbo.sp_LayGioHang');

    return result.recordset;
}

// Them san pham vao gio
async function addToCart(maTaiKhoan, maBienThe, soLuong) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .input('MaBienThe', sql.Int, maBienThe)
        .input('SoLuong', sql.Int, soLuong)
        .execute('dbo.sp_ThemVaoGioHang');

    return result.recordset[0];
}

// Cap nhat so luong
async function updateCart(maTaiKhoan, maChiTietGioHang, soLuong) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .input('MaChiTietGioHang', sql.Int, maChiTietGioHang)
        .input('SoLuong', sql.Int, soLuong)
        .execute('dbo.sp_CapNhatGioHang');

    return result.recordset[0];
}

// Xoa san pham khoi gio
async function removeFromCart(maTaiKhoan, maChiTietGioHang) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .input('MaChiTietGioHang', sql.Int, maChiTietGioHang)
        .execute('dbo.sp_XoaKhoiGioHang');

    return result.recordset[0];
}

module.exports = {
    getCart,
    addToCart,
    updateCart,
    removeFromCart
};
