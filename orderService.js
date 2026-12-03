
const { sql, pool } = require('../config/database');

// Tao don hang
async function createOrder(maTaiKhoan, orderData) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .input('TenNguoiNhan', sql.NVarChar(100), orderData.TenNguoiNhan)
        .input('SoDienThoaiNhan', sql.NVarChar(20), orderData.SoDienThoaiNhan)
        .input('DiaChiGiaoHang', sql.NVarChar(500), orderData.DiaChiGiaoHang)
        .input('MaGiamGia', sql.NVarChar(50), orderData.MaGiamGia || null)
        .input('PhuongThuc', sql.NVarChar(30), orderData.PhuongThuc || 'COD')
        .input('PhiVanChuyen', sql.Decimal(18, 2), orderData.PhiVanChuyen ?? 0)
        .input('GhiChu', sql.NVarChar(500), orderData.GhiChu || null)
        .execute('dbo.sp_TaoDonHang');

    return result.recordset[0];
}

// Lay danh sach don hang cua khach hang
async function getMyOrders(maTaiKhoan) {
    const result = await pool.request()
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .execute('dbo.sp_LayDonHangKhachHang');

    return result.recordset;
}

// Lay chi tiet don hang
async function getOrderById(maDonHang, maTaiKhoan) {
    const result = await pool.request()
        .input('MaDonHang', sql.Int, maDonHang)
        .input('MaTaiKhoan', sql.Int, maTaiKhoan)
        .execute('dbo.sp_LayChiTietDonHang');

    return {
        order: result.recordsets[0]?.[0] || null,
        details: result.recordsets[1] || []
    };
}

// Cap nhat trang thai don hang
async function updateOrderStatus(
    maDonHang,
    trangThaiMoi,
    lyDoHuy,
    maNguoiThucHien
) {
    const result = await pool.request()
        .input('MaDonHang', sql.Int, maDonHang)
        .input('TrangThaiMoi', sql.NVarChar(30), trangThaiMoi)
        .input('LyDoHuy', sql.NVarChar(500), lyDoHuy || null)
        .input('MaNguoiThucHien', sql.Int, maNguoiThucHien)
        .execute('dbo.sp_CapNhatTrangThaiDonHang');

    return result.recordset[0];
}

module.exports = {
    createOrder,
    getMyOrders,
    getOrderById,
    updateOrderStatus
};
