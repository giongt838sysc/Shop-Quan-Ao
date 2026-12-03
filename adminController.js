const admin = require('../services/adminService');
const {
    bad, toId, toText, toNumber, toBit, toDateTime, toPaging,
    toEmail, toPassword
} = require('../utils/helpers');

const ORDER_STATUS = ['ChoXacNhan', 'DaXacNhan', 'DangGiaoHang', 'HoanThanh', 'DaHuy'];
const ROLES = ['Admin', 'NhanVien', 'KhachHang'];

// Boc ham xu ly: loi bat ky se chuyen sang bo xu ly loi chung trong server.js
const handle = (fn) => async (req, res, next) => {
    try {
        await fn(req, res);
    } catch (error) {
        next(error);
    }
};

const ok = (res, data, message, status = 200) =>
    res.status(status).json({ success: true, ...(message && { message }), data });

/* ---------- Tong quan, don hang, san pham (Admin + NhanVien) ---------- */

const getStats = handle(async (req, res) => ok(res, await admin.getStats()));

const listOrders = handle(async (req, res) => {
    const { page, limit } = toPaging(req.query);
    let status = req.query.status || '';
    if (status && !ORDER_STATUS.includes(status)) throw bad('Trang thai don hang khong hop le.');
    const search = toText(req.query.search, 'Tu khoa', { max: 150, required: false }) || '';
    const r = await admin.listOrders({ status, search, page, limit });
    res.json({ success: true, data: r.rows, pagination: r.pagination });
});

const listProducts = handle(async (req, res) => {
    const { page, limit } = toPaging(req.query);
    const search = toText(req.query.search, 'Tu khoa', { max: 150, required: false }) || '';
    const status = req.query.status === undefined || req.query.status === ''
        ? '' : toBit(req.query.status, 'Trang thai');
    const r = await admin.listProducts({ search, status, page, limit });
    res.json({ success: true, data: r.rows, pagination: r.pagination });
});

const getProductDetail = handle(async (req, res) =>
    ok(res, await admin.getProductAdminDetail(toId(req.params.id, 'Ma san pham'))));

/* ---------- Danh muc ---------- */

const listCategories = handle(async (req, res) => ok(res, await admin.listCategories()));

// Cong khai: chi danh muc dang hoat dong (dung cho bo loc ngoai trang chu)
const publicCategories = handle(async (req, res) =>
    ok(res, await admin.listCategories({ onlyActive: true })));

function categoryBody(body) {
    return {
        TenDanhMuc: toText(body.TenDanhMuc, 'Ten danh muc', { max: 100 }),
        MoTa: toText(body.MoTa, 'Mo ta', { max: 500, required: false }),
        MaDanhMucCha: body.MaDanhMucCha === undefined || body.MaDanhMucCha === null || body.MaDanhMucCha === ''
            ? null : toId(body.MaDanhMucCha, 'Ma danh muc cha')
    };
}

const createCategory = handle(async (req, res) =>
    ok(res, await admin.createCategory(categoryBody(req.body || {})), 'Them danh muc thanh cong.', 201));

const updateCategory = handle(async (req, res) =>
    ok(res, await admin.updateCategory(toId(req.params.id, 'Ma danh muc'), categoryBody(req.body || {})),
        'Cap nhat danh muc thanh cong.'));

const setCategoryStatus = handle(async (req, res) =>
    ok(res, await admin.setCategoryStatus(toId(req.params.id, 'Ma danh muc'),
        toBit((req.body || {}).TrangThai, 'Trang thai')), 'Cap nhat trang thai thanh cong.'));

/* ---------- Ma giam gia ---------- */

function couponBody(body) {
    const LoaiGiam = body.LoaiGiam;
    if (!['PhanTram', 'SoTien'].includes(LoaiGiam)) throw bad('Loai giam phai la PhanTram hoac SoTien.');

    const GiaTriGiam = toNumber(body.GiaTriGiam, 'Gia tri giam', { min: 0.01 });
    if (LoaiGiam === 'PhanTram' && GiaTriGiam > 100) throw bad('Giam theo phan tram toi da 100.');

    const NgayBatDau = toDateTime(body.NgayBatDau, 'Ngay bat dau');
    const NgayKetThuc = toDateTime(body.NgayKetThuc, 'Ngay ket thuc');
    if (NgayKetThuc <= NgayBatDau) throw bad('Ngay ket thuc phai sau ngay bat dau.');

    return {
        MaCode: toText(body.MaCode, 'Ma code', { max: 50 }),
        MoTa: toText(body.MoTa, 'Mo ta', { max: 300, required: false }),
        LoaiGiam,
        GiaTriGiam,
        GiaTriDonToiThieu: toNumber(body.GiaTriDonToiThieu ?? 0, 'Don toi thieu', { min: 0 }),
        // Tran giam chi co y nghia voi loai phan tram
        SoTienGiamToiDa: LoaiGiam === 'PhanTram'
            ? toNumber(body.SoTienGiamToiDa, 'So tien giam toi da', { min: 0.01, required: false })
            : null,
        NgayBatDau,
        NgayKetThuc,
        GioiHanSuDung: toNumber(body.GioiHanSuDung, 'Gioi han su dung', { min: 1, int: true, required: false }),
        GioiHanMoiTaiKhoan: toNumber(body.GioiHanMoiTaiKhoan ?? 1, 'Gioi han moi tai khoan', { min: 1, int: true })
    };
}

const listCoupons = handle(async (req, res) => ok(res, await admin.listCoupons()));

const createCoupon = handle(async (req, res) =>
    ok(res, await admin.createCoupon(couponBody(req.body || {})), 'Tao ma giam gia thanh cong.', 201));

const updateCoupon = handle(async (req, res) =>
    ok(res, await admin.updateCoupon(toId(req.params.id, 'Ma giam gia'), couponBody(req.body || {})),
        'Cap nhat ma giam gia thanh cong.'));

const setCouponStatus = handle(async (req, res) =>
    ok(res, await admin.setCouponStatus(toId(req.params.id, 'Ma giam gia'),
        toBit((req.body || {}).TrangThai, 'Trang thai')), 'Cap nhat trang thai thanh cong.'));

/* ---------- Tai khoan ---------- */

const listUsers = handle(async (req, res) => {
    const { page, limit } = toPaging(req.query);
    const role = req.query.role || '';
    if (role && !ROLES.includes(role)) throw bad('Vai tro khong hop le.');
    const search = toText(req.query.search, 'Tu khoa', { max: 150, required: false }) || '';
    const r = await admin.listUsers({ role, search, page, limit });
    res.json({ success: true, data: r.rows, pagination: r.pagination });
});

function roleOf(value) {
    if (!ROLES.includes(value)) throw bad('Vai tro phai la Admin, NhanVien hoac KhachHang.');
    return value;
}

// Admin tao tai khoan Nhan vien hoac Admin
const createUser = handle(async (req, res) => {
    const b = req.body || {};
    const user = await admin.createUser({
        HoTen: toText(b.HoTen, 'Ho ten', { max: 100 }),
        Email: toEmail(b.Email),
        MatKhau: toPassword(b.MatKhau),
        SoDienThoai: toText(b.SoDienThoai, 'So dien thoai', { max: 20, required: false }),
        VaiTro: roleOf(b.VaiTro)
    });
    ok(res, user, 'Tao tai khoan thanh cong.', 201);
});

const setUserRole = handle(async (req, res) =>
    ok(res, await admin.setUserRole(toId(req.params.id, 'Ma tai khoan'),
        roleOf((req.body || {}).VaiTro), req.user.MaTaiKhoan), 'Doi vai tro thanh cong.'));

const setUserStatus = handle(async (req, res) =>
    ok(res, await admin.setUserStatus(toId(req.params.id, 'Ma tai khoan'),
        toBit((req.body || {}).TrangThai, 'Trang thai'), req.user.MaTaiKhoan),
        'Cap nhat trang thai tai khoan thanh cong.'));

const resetUserPassword = handle(async (req, res) =>
    ok(res, await admin.resetUserPassword(toId(req.params.id, 'Ma tai khoan'),
        toPassword((req.body || {}).MatKhau)), 'Dat lai mat khau thanh cong.'));

/* ---------- Thuoc tinh, bien the, hinh anh ---------- */

const getAttributes = handle(async (req, res) => ok(res, await admin.getAttributes()));

const createSize = handle(async (req, res) => {
    const b = req.body || {};
    ok(res, await admin.createSize({
        TenKichThuoc: toText(b.TenKichThuoc, 'Ten kich thuoc', { max: 20 }),
        ThuTu: toNumber(b.ThuTu ?? 0, 'Thu tu', { int: true, min: 0 })
    }), 'Them kich thuoc thanh cong.', 201);
});

const createColor = handle(async (req, res) => {
    const b = req.body || {};
    const hex = toText(b.MaHex, 'Ma mau', { max: 7, required: false });
    if (hex && !/^#[0-9A-Fa-f]{6}$/.test(hex)) throw bad('Ma mau phai co dang #RRGGBB.');
    ok(res, await admin.createColor({
        TenMauSac: toText(b.TenMauSac, 'Ten mau', { max: 50 }),
        MaHex: hex
    }), 'Them mau sac thanh cong.', 201);
});

const createVariant = handle(async (req, res) => {
    const b = req.body || {};
    ok(res, await admin.createVariant(toId(req.params.id, 'Ma san pham'), {
        MaKichThuoc: toId(b.MaKichThuoc, 'Ma kich thuoc'),
        MaMauSac: toId(b.MaMauSac, 'Ma mau sac'),
        MaSKU: toText(b.MaSKU, 'Ma SKU', { max: 50 }),
        SoLuongTon: toNumber(b.SoLuongTon ?? 0, 'So luong ton', { int: true, min: 0, max: 1000000 })
    }, req.user.MaTaiKhoan), 'Them bien the thanh cong.', 201);
});

const setVariantStatus = handle(async (req, res) =>
    ok(res, await admin.setVariantStatus(toId(req.params.id, 'Ma bien the'),
        toBit((req.body || {}).TrangThai, 'Trang thai')), 'Cap nhat bien the thanh cong.'));

const addImage = handle(async (req, res) => {
    const b = req.body || {};
    const url = toText(b.DuongDan, 'Duong dan anh', { max: 500 });
    if (!/^(https?:\/\/|\/)/i.test(url)) throw bad('Duong dan anh phai bat dau bang http://, https:// hoac /.');
    ok(res, await admin.addImage(toId(req.params.id, 'Ma san pham'), {
        DuongDan: url,
        MaMauSac: b.MaMauSac === undefined || b.MaMauSac === null || b.MaMauSac === ''
            ? null : toId(b.MaMauSac, 'Ma mau sac'),
        LaAnhChinh: b.LaAnhChinh ? 1 : 0
    }), 'Them hinh anh thanh cong.', 201);
});

const deleteImage = handle(async (req, res) =>
    ok(res, await admin.deleteImage(toId(req.params.id, 'Ma hinh anh')), 'Da xoa hinh anh.'));

/* ---------- Kho hang ---------- */

const listInventory = handle(async (req, res) => {
    const { page, limit } = toPaging(req.query);
    const search = toText(req.query.search, 'Tu khoa', { max: 150, required: false }) || '';
    const lowOnly = req.query.low === '1' || req.query.low === 'true';
    const r = await admin.listInventory({ search, lowOnly, page, limit });
    res.json({ success: true, data: r.rows, pagination: r.pagination });
});

const adjustStock = handle(async (req, res) => {
    const b = req.body || {};
    const delta = toNumber(b.SoLuongThayDoi, 'So luong thay doi', { int: true, min: -1000000, max: 1000000 });
    if (delta === 0) throw bad('So luong thay doi phai khac 0.');
    const loai = b.LoaiBienDong || (delta > 0 ? 'NhapKho' : 'DieuChinh');
    if (!['NhapKho', 'DieuChinh'].includes(loai)) throw bad('Loai bien dong phai la NhapKho hoac DieuChinh.');
    if (loai === 'NhapKho' && delta < 0) throw bad('Nhap kho phai la so duong. Hay dung DieuChinh de giam.');
    const ghiChu = toText(b.GhiChu, 'Ghi chu', { max: 300, required: false });
    ok(res, await admin.adjustStock(toId(req.params.id, 'Ma bien the'), delta, loai, ghiChu, req.user.MaTaiKhoan),
        'Cap nhat ton kho thanh cong.');
});

const getStockHistory = handle(async (req, res) =>
    ok(res, await admin.getStockHistory(toId(req.params.id, 'Ma bien the'))));

module.exports = {
    getStats, listOrders, listProducts, getProductDetail,
    listCategories, publicCategories, createCategory, updateCategory, setCategoryStatus,
    listCoupons, createCoupon, updateCoupon, setCouponStatus,
    listUsers, createUser, setUserRole, setUserStatus, resetUserPassword,
    getAttributes, createSize, createColor, createVariant, setVariantStatus,
    addImage, deleteImage, listInventory, adjustStock, getStockHistory
};
