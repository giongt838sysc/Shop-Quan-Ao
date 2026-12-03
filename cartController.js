
const cartService = require('../services/cartService');

// GET /api/cart
async function getCart(req, res, next) {
    try {
        const data = await cartService.getCart(
            req.user.MaTaiKhoan
        );

        res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        console.error('GET CART ERROR:', error);
        next(error);
    }
}

// POST /api/cart
async function addToCart(req, res, next) {
    try {
        const { MaBienThe, SoLuong } = req.body;

        if (
            !Number.isInteger(MaBienThe) ||
            MaBienThe < 1 ||
            !Number.isInteger(SoLuong) ||
            SoLuong < 1
        ) {
            return res.status(400).json({
                success: false,
                message: 'MaBienThe hoac SoLuong khong hop le.'
            });
        }

        const data = await cartService.addToCart(
            req.user.MaTaiKhoan,
            MaBienThe,
            SoLuong
        );

        res.status(200).json({
            success: true,
            message: 'Them vao gio hang thanh cong.',
            data
        });
    } catch (error) {
        console.error('ADD CART ERROR:', error);
        next(error);
    }
}

// PUT /api/cart/:id
async function updateCart(req, res, next) {
    try {
        const id = Number(req.params.id);
        const { SoLuong } = req.body;

        if (
            !Number.isInteger(id) ||
            id < 1 ||
            !Number.isInteger(SoLuong) ||
            SoLuong < 1
        ) {
            return res.status(400).json({
                success: false,
                message: 'Du lieu cap nhat khong hop le.'
            });
        }

        const data = await cartService.updateCart(
            req.user.MaTaiKhoan,
            id,
            SoLuong
        );

        res.status(200).json({
            success: true,
            message: 'Cap nhat gio hang thanh cong.',
            data
        });
    } catch (error) {
        console.error('UPDATE CART ERROR:', error);
        next(error);
    }
}

// DELETE /api/cart/:id
async function removeFromCart(req, res, next) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma chi tiet gio hang khong hop le.'
            });
        }

        const data = await cartService.removeFromCart(
            req.user.MaTaiKhoan,
            id
        );

        res.status(200).json({
            success: true,
            message: 'Da xoa san pham khoi gio hang.',
            data
        });
    } catch (error) {
        console.error('REMOVE CART ERROR:', error);
        next(error);
    }
}

module.exports = {
    getCart,
    addToCart,
    updateCart,
    removeFromCart
};
