const express = require('express');
const router = express.Router();

const c = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

// Tat ca API /api/admin deu can dang nhap
router.use(protect);

const staff = authorize('Admin', 'NhanVien'); // Admin va Nhan vien
const adminOnly = authorize('Admin');          // Chi Admin

/* ===== Admin + Nhan vien ===== */
router.get('/stats', staff, c.getStats);
router.get('/orders', staff, c.listOrders);                 // danh sach TAT CA don hang
router.get('/products', staff, c.listProducts);             // ke ca san pham dang an
router.get('/products/:id/detail', staff, c.getProductDetail);
router.get('/categories', staff, c.listCategories);
router.get('/attributes', staff, c.getAttributes);          // kich thuoc + mau sac

router.get('/inventory', staff, c.listInventory);
router.get('/inventory/:id/history', staff, c.getStockHistory);
router.post('/inventory/:id/adjust', staff, c.adjustStock); // nhap kho / dieu chinh

/* ===== Chi Admin ===== */
// Danh muc
router.post('/categories', adminOnly, c.createCategory);
router.put('/categories/:id', adminOnly, c.updateCategory);
router.patch('/categories/:id/status', adminOnly, c.setCategoryStatus);

// Ma giam gia
router.get('/coupons', adminOnly, c.listCoupons);
router.post('/coupons', adminOnly, c.createCoupon);
router.put('/coupons/:id', adminOnly, c.updateCoupon);
router.patch('/coupons/:id/status', adminOnly, c.setCouponStatus);

// Tai khoan (tao nhan vien / admin, doi vai tro, khoa, dat lai mat khau)
router.get('/users', adminOnly, c.listUsers);
router.post('/users', adminOnly, c.createUser);
router.patch('/users/:id/role', adminOnly, c.setUserRole);
router.patch('/users/:id/status', adminOnly, c.setUserStatus);
router.patch('/users/:id/password', adminOnly, c.resetUserPassword);

// Kich thuoc, mau sac, bien the, hinh anh
router.post('/sizes', adminOnly, c.createSize);
router.post('/colors', adminOnly, c.createColor);
router.post('/products/:id/variants', adminOnly, c.createVariant);
router.patch('/variants/:id/status', adminOnly, c.setVariantStatus);
router.post('/products/:id/images', adminOnly, c.addImage);
router.delete('/images/:id', adminOnly, c.deleteImage);

module.exports = router;
