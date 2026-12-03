
const express = require('express');
const router = express.Router();

const cartController = require('../controllers/cartController');
const { protect } = require('../middleware/authMiddleware');

// Tat ca API gio hang deu can dang nhap
router.use(protect);

router.get('/', cartController.getCart);
router.post('/', cartController.addToCart);
router.put('/:id', cartController.updateCart);
router.delete('/:id', cartController.removeFromCart);

module.exports = router;
