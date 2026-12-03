const express = require('express');
const router = express.Router();

const { publicCategories } = require('../controllers/adminController');

// GET /api/categories - cong khai, chi danh muc dang hoat dong
router.get('/', publicCategories);

module.exports = router;
