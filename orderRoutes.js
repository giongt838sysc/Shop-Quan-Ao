
const express = require('express');
const router = express.Router();

const orderController = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/authMiddleware');

// Tat ca API don hang deu can dang nhap
router.use(protect);

// Khach hang
router.post('/', orderController.createOrder);
router.get('/', orderController.getMyOrders);
router.get('/:id', orderController.getOrderById);

// Chi Admin va NhanVien duoc cap nhat trang thai
router.patch(
    '/:id/status',
    authorize('Admin', 'NhanVien'),
    orderController.updateOrderStatus
);

module.exports = router;
