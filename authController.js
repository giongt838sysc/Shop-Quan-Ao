
const authService = require('../services/authService');
const generateToken = require('../utils/generateToken');

// POST /api/auth/register
async function register(req, res, next) {
    try {
        const user = await authService.register(req.body|| {});

        res.status(201).json({
            success: true,
            message: 'Dang ky tai khoan thanh cong.',
            data: user
        });
    } catch (error) {
        next(error);
    }
}

// POST /api/auth/login
async function login(req, res, next) {
    try {
        const user = await authService.login(req.body|| {});
        const token = generateToken(user);

        res.status(200).json({
            success: true,
            message: 'Dang nhap thanh cong.',
            data: {
                user,
                token
            }
        });
    } catch (error) {
        next(error);
    }
}

// GET /api/auth/me
async function getMe(req, res, next) {
    try {
        const user = await authService.getMe(
            req.user.MaTaiKhoan
        );

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    register,
    login,
    getMe
};
