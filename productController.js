
const servicePath = require.resolve('../services/productService');
const productService = require(servicePath);

console.log('[DEBUG] Service path:', servicePath);
console.log('[DEBUG] Service exports:', Object.keys(productService));
console.log('[DEBUG] updateProduct:', typeof productService.updateProduct);
// GET /api/products
async function getProducts(req, res, next) {
    try {
        let {
            page = '1',
            limit = '10',
            search = '',
            categoryId = ''
        } = req.query;

        page = Number(page);
        limit = Number(limit);

        if (!Number.isInteger(page) || page < 1) {
            return res.status(400).json({
                success: false,
                message: 'Page phai la so nguyen lon hon 0.'
            });
        }

        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                message: 'Limit phai tu 1 den 100.'
            });
        }

        if (typeof search !== 'string' || search.length > 150) {
            return res.status(400).json({
                success: false,
                message: 'Tu khoa tim kiem khong hop le.'
            });
        }

        if (categoryId !== '') {
            categoryId = Number(categoryId);

            if (!Number.isInteger(categoryId) || categoryId < 1) {
                return res.status(400).json({
                    success: false,
                    message: 'CategoryId khong hop le.'
                });
            }
        }

        const result = await productService.getProducts({
            page,
            limit,
            search: search.trim(),
            categoryId
        });

        res.status(200).json({
            success: true,
            data: result.products,
            pagination: result.pagination
        });

    } catch (error) {
        console.error('PRODUCT API ERROR:', error);
        next(error);
    }
}

// GET /api/products/:id
async function getProductById(req, res, next) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma san pham khong hop le.'
            });
        }

        const result = await productService.getProductById(id);

        if (!result) {
            return res.status(404).json({
                success: false,
                message: 'Khong tim thay san pham.'
            });
        }

        res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('GET PRODUCT DETAIL ERROR:', error);
        next(error);
    }
}

// POST /api/products
// Them san pham moi - Admin
async function createProduct(req, res, next) {
    try {
        let {
            TenSanPham,
            MaDanhMuc,
            MoTa = null,
            ChatLieu = null,
            GiaBan
        } = req.body;

        // Kiem tra ten san pham
        if (
            typeof TenSanPham !== 'string' ||
            TenSanPham.trim().length === 0 ||
            TenSanPham.trim().length > 200
        ) {
            return res.status(400).json({
                success: false,
                message: 'Ten san pham phai tu 1 den 200 ky tu.'
            });
        }

        // Kiem tra ma danh muc
        MaDanhMuc = Number(MaDanhMuc);

        if (!Number.isInteger(MaDanhMuc) || MaDanhMuc < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma danh muc khong hop le.'
            });
        }

        // Kiem tra mo ta
        if (MoTa !== null && typeof MoTa !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Mo ta khong hop le.'
            });
        }

        // Kiem tra chat lieu
        if (
            ChatLieu !== null &&
            (typeof ChatLieu !== 'string' || ChatLieu.length > 100)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Chat lieu khong hop le.'
            });
        }

        // Kiem tra gia ban
        GiaBan = Number(GiaBan);

        if (!Number.isFinite(GiaBan) || GiaBan <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Gia ban phai la so lon hon 0.'
            });
        }

        const product = await productService.createProduct({
            TenSanPham: TenSanPham.trim(),
            MaDanhMuc,
            MoTa: MoTa ? MoTa.trim() : null,
            ChatLieu: ChatLieu ? ChatLieu.trim() : null,
            GiaBan
        });

        return res.status(201).json({
            success: true,
            message: 'Them san pham thanh cong.',
            data: product
        });

    } catch (error) {
        console.error('CREATE PRODUCT API ERROR:', error);
        next(error);
    }
}


// PUT /api/products/:id
// Cap nhat thong tin san pham - Admin
async function updateProduct(req, res, next) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma san pham khong hop le.'
            });
        }

        let {
            TenSanPham,
            MaDanhMuc,
            MoTa = null,
            ChatLieu = null,
            GiaBan
        } = req.body || {};

        // Kiem tra ten san pham
        if (
            typeof TenSanPham !== 'string' ||
            TenSanPham.trim().length === 0 ||
            TenSanPham.trim().length > 200
        ) {
            return res.status(400).json({
                success: false,
                message: 'Ten san pham phai tu 1 den 200 ky tu.'
            });
        }

        // Kiem tra ma danh muc
        MaDanhMuc = Number(MaDanhMuc);

        if (!Number.isInteger(MaDanhMuc) || MaDanhMuc < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma danh muc khong hop le.'
            });
        }

        // Kiem tra mo ta
        if (MoTa !== null && typeof MoTa !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Mo ta khong hop le.'
            });
        }

        // Kiem tra chat lieu
        if (
            ChatLieu !== null &&
            (typeof ChatLieu !== 'string' || ChatLieu.length > 100)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Chat lieu khong hop le.'
            });
        }

        // Kiem tra gia ban
        GiaBan = Number(GiaBan);

        if (!Number.isFinite(GiaBan) || GiaBan <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Gia ban phai la so lon hon 0.'
            });
        }

        const product = await productService.updateProduct(id, {
            TenSanPham: TenSanPham.trim(),
            MaDanhMuc,
            MoTa: MoTa ? MoTa.trim() : null,
            ChatLieu: ChatLieu ? ChatLieu.trim() : null,
            GiaBan
        });

        return res.status(200).json({
            success: true,
            message: 'Cap nhat san pham thanh cong.',
            data: product
        });

    } catch (error) {
        console.error('UPDATE PRODUCT API ERROR:', error);
        next(error);
    }
}
// PATCH /api/products/:id/status
// An / hien san pham - Admin
async function updateProductStatus(req, res, next) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: 'Ma san pham khong hop le.'
            });
        }

        const { TrangThai } = req.body || {};

        if (typeof TrangThai !== 'boolean') {
            return res.status(400).json({
                success: false,
                message: 'TrangThai phai la true hoac false.'
            });
        }

        const product = await productService.updateProductStatus(
            id,
            TrangThai
        );

        return res.status(200).json({
            success: true,
            message: TrangThai
                ? 'Hien san pham thanh cong.'
                : 'An san pham thanh cong.',
            data: product
        });

    } catch (error) {
        console.error('UPDATE PRODUCT STATUS API ERROR:', error);
        next(error);
    }
}


module.exports = {
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    updateProductStatus
};

