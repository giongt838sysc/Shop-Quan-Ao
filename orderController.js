
const orderService = require('../services/orderService');

// POST /api/orders - Tao don hang
async function createOrder(req, res, next) {
    try {
        const {
            TenNguoiNhan,
            SoDienThoaiNhan,
            DiaChiGiaoHang,
            MaGiamGia,
            PhuongThuc,
            PhiVanChuyen,
            GhiChu
        } = req.body;

        if (
            typeof TenNguoiNhan !== 'string' ||
            !TenNguoiNhan.trim() ||
            typeof SoDienThoaiNhan !== 'string' ||
            !SoDienThoaiNhan.trim() ||
            typeof DiaChiGiaoHang !== 'string' ||
            !DiaChiGiaoHang.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Vui long nhap day du thong tin nguoi nhan.'
            });
        }

        if (
            PhiVanChuyen !== undefined &&
            (!Number.isFinite(PhiVanChuyen) || PhiVanChuyen < 0)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Phi van chuyen khong hop le.'
            });
        }

        if (
            PhuongThuc !== undefined &&
            !['COD', 'ChuyenKhoan', 'QRCode'].includes(PhuongThuc)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Phuong thuc thanh toan khong hop le.'
            });
        }

        const data = await orderService.createOrder(
            req.user.MaTaiKhoan,
            {
                TenNguoiNhan: TenNguoiNhan.trim(),
                SoDienThoaiNhan: SoDienThoaiNhan.trim(),
                DiaChiGiaoHang: DiaChiGiaoHang.trim(),
                MaGiamGia,
                PhuongThuc,
                PhiVanChuyen,
                GhiChu
            }
        );

        res.status(201).json({
            success: true,
            message: 'Tao don hang thanh cong.',
            data
        });
    } catch (error) {
        console.error('CREATE ORDER ERROR:', error);
        next(error);
    }
}

// GET /api/orders - Lay danh sach don hang
async function getMyOrders(req, res, next) {
    try {
        const data = await orderService.getMyOrders(
            req.user.MaTaiKhoan
        );

        res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        console.error('GET ORDERS ERROR:', error);
        next(error);
    }
}

// GET /api/orders/:id - Lay chi tiet don hang
async function getOrderById(req, res, next) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma don hang khong hop le.'
            });
        }

        // Khach hang chi duoc xem don hang cua minh.
        // Admin va NhanVien duoc xem don hang bat ky.
        const maTaiKhoan = req.user.VaiTro === 'KhachHang'
            ? req.user.MaTaiKhoan
            : null;

        const data = await orderService.getOrderById(
            id,
            maTaiKhoan
        );

        res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        console.error('GET ORDER DETAIL ERROR:', error);
        next(error);
    }
}

// PATCH /api/orders/:id/status - Cap nhat trang thai
async function updateOrderStatus(req, res, next) {
    try {
        const id = Number(req.params.id);
        const { TrangThaiMoi, LyDoHuy } = req.body;

        const trangThaiHopLe = [
            'ChoXacNhan',
            'DaXacNhan',
            'DangGiaoHang',
            'HoanThanh',
            'DaHuy'
        ];

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma don hang khong hop le.'
            });
        }

        if (!trangThaiHopLe.includes(TrangThaiMoi)) {
            return res.status(400).json({
                success: false,
                message: 'Trang thai don hang khong hop le.'
            });
        }

        if (
            TrangThaiMoi === 'DaHuy' &&
            (typeof LyDoHuy !== 'string' || !LyDoHuy.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: 'Vui long nhap ly do huy don.'
            });
        }

        const data = await orderService.updateOrderStatus(
            id,
            TrangThaiMoi,
            LyDoHuy,
            req.user.MaTaiKhoan
        );

        res.status(200).json({
            success: true,
            message: 'Cap nhat trang thai don hang thanh cong.',
            data
        });
    } catch (error) {
        console.error('UPDATE ORDER STATUS ERROR:', error);
        next(error);
    }
}

module.exports = {
    createOrder,
    getMyOrders,
    getOrderById,
    updateOrderStatus
};
