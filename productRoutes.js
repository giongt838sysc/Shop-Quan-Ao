
const express = require('express');
const router = express.Router();

const productController = require('../controllers/productController');
const { protect, authorize } = require('../middleware/authMiddleware');

// GET /api/products
// Cong khai
router.get('/', productController.getProducts);

// GET /api/products/:id
// Cong khai
router.get('/:id', productController.getProductById);

// POST /api/products
// Chi Admin duoc them san pham
router.post(
    '/',
    protect,
    authorize('Admin'),
    productController.createProduct
);

// PUT /api/products/:id
// Chi Admin duoc cap nhat san pham
router.put(
    '/:id',
    protect,
    authorize('Admin'),
    productController.updateProduct
);
// Admin an / hien san pham
router.patch(
    '/:id/status',
    protect,
    authorize('Admin'),
    productController.updateProductStatus
);
module.exports = router;
