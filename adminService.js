const bcrypt = require('bcryptjs');
const { sql, pool } = require('../config/database');
const { httpError } = require('../utils/helpers');

const LOW_STOCK = 5; // ton kho <= 5 duoc coi la sap het hang

/* ---------- Ham tro giup ---------- */

async function inTransaction(work) {
    const t = new sql.Transaction(pool);
    await t.begin();
    try {
        const result = await work(t);
        await t.commit();
        return result;
    } catch (error) {
        try { await t.rollback(); } catch (_) { /* bo qua */ }
        throw error;
    }
}

const txRequest = (t) => new sql.Request(t);

// Phan trang. select/from/where/order do lap trinh vien viet san (khong lay tu nguoi dung),
// gia tri nguoi dung di qua params nen khong bi SQL injection.
async function paged({ select, from, where = '', order, params = [], page, limit }) {
    const bind = (r) => {
        params.forEach(([name, type, value]) => r.input(name, type, value));
        return r;
    };

    const count = await bind(pool.request())
        .query(`SELECT COUNT(*) AS Total FROM ${from} ${where}`);

    const data = await bind(pool.request())
        .input('Offset', sql.Int, (page - 1) * limit)
        .input('Limit', sql.Int, limit)
        .query(`
            SELECT ${select}
            FROM ${from}
            ${where}
            ORDER BY ${order}
            OFFSET @Offset ROWS
            FETCH NEXT @Limit ROWS ONLY
        `);

    const total = count.recordset[0].Total;
    return {
        rows: data.recordset,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
}

function notFound(message) {
    return httpError(message, 404);
}

/* ---------- Tong quan ---------- */

async function getStats() {
    const r = await pool.request().query(`
        SELECT TrangThai, COUNT(*) AS SoDon
        FROM dbo.DonHang GROUP BY TrangThai;

        SELECT ISNULL(SUM(TongThanhToan), 0) AS DoanhThu
        FROM dbo.DonHang WHERE TrangThai = N'HoanThanh';

        SELECT COUNT(*) AS SoKhach
        FROM dbo.TaiKhoan TK
        INNER JOIN dbo.VaiTro VT ON TK.MaVaiTro = VT.MaVaiTro
        WHERE VT.TenVaiTro = N'KhachHang';

        SELECT COUNT(*) AS SapHetHang
        FROM dbo.BienTheSanPham BT
        INNER JOIN dbo.SanPham SP ON BT.MaSanPham = SP.MaSanPham
        WHERE BT.TrangThai = 1 AND SP.TrangThai = 1
          AND BT.SoLuongTon <= ${LOW_STOCK};

        SELECT COUNT(*) AS SoSanPham FROM dbo.SanPham WHERE TrangThai = 1;
    `);

    const [byStatus, revenue, customers, lowStock, products] = r.recordsets;
    return {
        donTheoTrangThai: byStatus,
        doanhThu: revenue[0].DoanhThu,
        soKhachHang: customers[0].SoKhach,
        sapHetHang: lowStock[0].SapHetHang,
        soSanPhamDangBan: products[0].SoSanPham,
        nguongSapHet: LOW_STOCK
    };
}

/* ---------- Don hang ---------- */

async function listOrders({ status, search, page, limit }) {
    const conds = [];
    const params = [];
    if (status) {
        conds.push('TrangThai = @TrangThai');
        params.push(['TrangThai', sql.NVarChar(30), status]);
    }
    if (search) {
        conds.push(`(SoDonHang LIKE @S OR TenNguoiNhan LIKE @S
                     OR SoDienThoaiNhan LIKE @S OR Email LIKE @S)`);
        params.push(['S', sql.NVarChar(160), `%${search}%`]);
    }
    return paged({
        select: `MaDonHang, SoDonHang, MaTaiKhoan, TenKhachHang, Email, TenNguoiNhan,
                 SoDienThoaiNhan, TongThanhToan, TrangThai, NgayDat,
                 PhuongThuc, TrangThaiThanhToan`,
        from: 'dbo.vw_TongQuanDonHang',
        where: conds.length ? 'WHERE ' + conds.join(' AND ') : '',
        order: 'NgayDat DESC, MaDonHang DESC',
        params, page, limit
    });
}

/* ---------- San pham (xem ca san pham dang an) ---------- */

async function listProducts({ search, status, page, limit }) {
    const conds = [];
    const params = [];
    if (search) {
        conds.push('TenSanPham LIKE @S');
        params.push(['S', sql.NVarChar(160), `%${search}%`]);
    }
    if (status !== undefined && status !== '') {
        conds.push('TrangThai = @TrangThai');
        params.push(['TrangThai', sql.Bit, status]);
    }
    return paged({
        select: `MaSanPham, TenSanPham, MoTa, ChatLieu, GiaBan, MaDanhMuc, TenDanhMuc,
                 TrangThai, AnhChinh, TongTonKho`,
        from: 'dbo.vw_DanhSachSanPham',
        where: conds.length ? 'WHERE ' + conds.join(' AND ') : '',
        order: 'NgayTao DESC, MaSanPham DESC',
        params, page, limit
    });
}

async function getProductAdminDetail(id) {
    const p = await pool.request().input('Id', sql.Int, id).query(`
        SELECT MaSanPham, TenSanPham, GiaBan, TrangThai
        FROM dbo.SanPham WHERE MaSanPham = @Id;

        SELECT BT.MaBienThe, BT.MaSKU, BT.SoLuongTon, BT.TrangThai,
               KT.MaKichThuoc, KT.TenKichThuoc, MS.MaMauSac, MS.TenMauSac
        FROM dbo.BienTheSanPham BT
        INNER JOIN dbo.KichThuoc KT ON BT.MaKichThuoc = KT.MaKichThuoc
        INNER JOIN dbo.MauSac MS ON BT.MaMauSac = MS.MaMauSac
        WHERE BT.MaSanPham = @Id
        ORDER BY KT.ThuTu, MS.TenMauSac;

        SELECT HA.MaHinhAnh, HA.MaMauSac, MS.TenMauSac, HA.DuongDan, HA.LaAnhChinh, HA.ThuTu
        FROM dbo.HinhAnhSanPham HA
        LEFT JOIN dbo.MauSac MS ON HA.MaMauSac = MS.MaMauSac
        WHERE HA.MaSanPham = @Id
        ORDER BY HA.LaAnhChinh DESC, HA.ThuTu;
    `);
    if (p.recordsets[0].length === 0) throw notFound('Khong tim thay san pham.');
    return {
        product: p.recordsets[0][0],
        variants: p.recordsets[1],
        images: p.recordsets[2]
    };
}

/* ---------- Danh muc ---------- */

async function listCategories({ onlyActive = false } = {}) {
    const r = await pool.request().query(`
        SELECT DM.MaDanhMuc, DM.MaDanhMucCha, DM.TenDanhMuc, DM.MoTa, DM.TrangThai,
               CHA.TenDanhMuc AS TenDanhMucCha,
               (SELECT COUNT(*) FROM dbo.SanPham SP WHERE SP.MaDanhMuc = DM.MaDanhMuc) AS SoSanPham
        FROM dbo.DanhMuc DM
        LEFT JOIN dbo.DanhMuc CHA ON DM.MaDanhMucCha = CHA.MaDanhMuc
        ${onlyActive ? 'WHERE DM.TrangThai = 1' : ''}
        ORDER BY DM.TenDanhMuc
    `);
    return r.recordset;
}

// Dam bao danh muc cha ton tai va khong tao vong lap (cha la con chau cua chinh no)
async function checkParent(request, id, parentId) {
    if (parentId === null) return;
    if (id !== null && parentId === id) throw httpError('Danh muc khong the la cha cua chinh no.', 400);

    const exists = await request().input('P', sql.Int, parentId)
        .query('SELECT 1 AS X FROM dbo.DanhMuc WHERE MaDanhMuc = @P');
    if (exists.recordset.length === 0) throw httpError('Danh muc cha khong ton tai.', 400);

    if (id !== null) {
        const loop = await request().input('Id', sql.Int, id).input('P', sql.Int, parentId).query(`
            WITH Con AS (
                SELECT MaDanhMuc FROM dbo.DanhMuc WHERE MaDanhMucCha = @Id
                UNION ALL
                SELECT D.MaDanhMuc FROM dbo.DanhMuc D INNER JOIN Con C ON D.MaDanhMucCha = C.MaDanhMuc
            )
            SELECT 1 AS X FROM Con WHERE MaDanhMuc = @P
        `);
        if (loop.recordset.length > 0) {
            throw httpError('Khong the chon danh muc con lam danh muc cha.', 400);
        }
    }
}

async function createCategory({ TenDanhMuc, MoTa, MaDanhMucCha }) {
    await checkParent(() => pool.request(), null, MaDanhMucCha);
    const r = await pool.request()
        .input('Ten', sql.NVarChar(100), TenDanhMuc)
        .input('MoTa', sql.NVarChar(500), MoTa)
        .input('Cha', sql.Int, MaDanhMucCha)
        .query(`
            INSERT INTO dbo.DanhMuc (TenDanhMuc, MoTa, MaDanhMucCha)
            OUTPUT INSERTED.*
            VALUES (@Ten, @MoTa, @Cha)
        `);
    return r.recordset[0];
}

async function updateCategory(id, { TenDanhMuc, MoTa, MaDanhMucCha }) {
    await checkParent(() => pool.request(), id, MaDanhMucCha);
    const r = await pool.request()
        .input('Id', sql.Int, id)
        .input('Ten', sql.NVarChar(100), TenDanhMuc)
        .input('MoTa', sql.NVarChar(500), MoTa)
        .input('Cha', sql.Int, MaDanhMucCha)
        .query(`
            UPDATE dbo.DanhMuc
            SET TenDanhMuc = @Ten, MoTa = @MoTa, MaDanhMucCha = @Cha
            OUTPUT INSERTED.*
            WHERE MaDanhMuc = @Id
        `);
    if (r.recordset.length === 0) throw notFound('Khong tim thay danh muc.');
    return r.recordset[0];
}

async function setCategoryStatus(id, trangThai) {
    const r = await pool.request()
        .input('Id', sql.Int, id).input('T', sql.Bit, trangThai)
        .query('UPDATE dbo.DanhMuc SET TrangThai = @T OUTPUT INSERTED.* WHERE MaDanhMuc = @Id');
    if (r.recordset.length === 0) throw notFound('Khong tim thay danh muc.');
    return r.recordset[0];
}

/* ---------- Ma giam gia ---------- */

const COUPON_COLS = `MaGiamGia, MaCode, MoTa, LoaiGiam, GiaTriGiam, GiaTriDonToiThieu,
    SoTienGiamToiDa, GioiHanSuDung, GioiHanMoiTaiKhoan, SoLuotDaDung, TrangThai,
    CONVERT(VARCHAR(19), NgayBatDau, 120) AS NgayBatDau,
    CONVERT(VARCHAR(19), NgayKetThuc, 120) AS NgayKetThuc`;

async function listCoupons() {
    const r = await pool.request()
        .query(`SELECT ${COUPON_COLS} FROM dbo.MaGiamGia ORDER BY NgayTao DESC, MaGiamGia DESC`);
    return r.recordset;
}

function bindCoupon(request, c) {
    return request
        .input('Code', sql.NVarChar(50), c.MaCode)
        .input('MoTa', sql.NVarChar(300), c.MoTa)
        .input('Loai', sql.NVarChar(20), c.LoaiGiam)
        .input('GiaTri', sql.Decimal(18, 2), c.GiaTriGiam)
        .input('DonToiThieu', sql.Decimal(18, 2), c.GiaTriDonToiThieu)
        .input('GiamToiDa', sql.Decimal(18, 2), c.SoTienGiamToiDa)
        .input('BatDau', sql.NVarChar(19), c.NgayBatDau)
        .input('KetThuc', sql.NVarChar(19), c.NgayKetThuc)
        .input('GioiHan', sql.Int, c.GioiHanSuDung)
        .input('GioiHanTK', sql.Int, c.GioiHanMoiTaiKhoan);
}

async function createCoupon(c) {
    const r = await bindCoupon(pool.request(), c).query(`
        INSERT INTO dbo.MaGiamGia
            (MaCode, MoTa, LoaiGiam, GiaTriGiam, GiaTriDonToiThieu, SoTienGiamToiDa,
             NgayBatDau, NgayKetThuc, GioiHanSuDung, GioiHanMoiTaiKhoan)
        OUTPUT INSERTED.MaGiamGia
        VALUES
            (@Code, @MoTa, @Loai, @GiaTri, @DonToiThieu, @GiamToiDa,
             CAST(@BatDau AS DATETIME2(0)), CAST(@KetThuc AS DATETIME2(0)), @GioiHan, @GioiHanTK)
    `);
    const id = r.recordset[0].MaGiamGia;
    const out = await pool.request().input('Id', sql.Int, id)
        .query(`SELECT ${COUPON_COLS} FROM dbo.MaGiamGia WHERE MaGiamGia = @Id`);
    return out.recordset[0];
}

async function updateCoupon(id, c) {
    const r = await bindCoupon(pool.request().input('Id', sql.Int, id), c).query(`
        UPDATE dbo.MaGiamGia SET
            MaCode = @Code, MoTa = @MoTa, LoaiGiam = @Loai, GiaTriGiam = @GiaTri,
            GiaTriDonToiThieu = @DonToiThieu, SoTienGiamToiDa = @GiamToiDa,
            NgayBatDau = CAST(@BatDau AS DATETIME2(0)), NgayKetThuc = CAST(@KetThuc AS DATETIME2(0)),
            GioiHanSuDung = @GioiHan, GioiHanMoiTaiKhoan = @GioiHanTK
        WHERE MaGiamGia = @Id;
        SELECT ${COUPON_COLS} FROM dbo.MaGiamGia WHERE MaGiamGia = @Id;
    `);
    if (r.recordset.length === 0) throw notFound('Khong tim thay ma giam gia.');
    return r.recordset[0];
}

async function setCouponStatus(id, trangThai) {
    const r = await pool.request().input('Id', sql.Int, id).input('T', sql.Bit, trangThai).query(`
        UPDATE dbo.MaGiamGia SET TrangThai = @T WHERE MaGiamGia = @Id;
        SELECT ${COUPON_COLS} FROM dbo.MaGiamGia WHERE MaGiamGia = @Id;
    `);
    if (r.recordset.length === 0) throw notFound('Khong tim thay ma giam gia.');
    return r.recordset[0];
}

/* ---------- Tai khoan (Admin tao nhan vien / admin khac) ---------- */

async function getRoleId(tenVaiTro) {
    const r = await pool.request().input('Ten', sql.NVarChar(50), tenVaiTro)
        .query('SELECT MaVaiTro FROM dbo.VaiTro WHERE TenVaiTro = @Ten');
    if (r.recordset.length === 0) throw httpError(`Khong tim thay vai tro ${tenVaiTro}.`, 400);
    return r.recordset[0].MaVaiTro;
}

async function listUsers({ role, search, page, limit }) {
    const conds = [];
    const params = [];
    if (role) {
        conds.push('VT.TenVaiTro = @Role');
        params.push(['Role', sql.NVarChar(50), role]);
    }
    if (search) {
        conds.push('(TK.HoTen LIKE @S OR TK.Email LIKE @S OR TK.SoDienThoai LIKE @S)');
        params.push(['S', sql.NVarChar(160), `%${search}%`]);
    }
    return paged({
        select: `TK.MaTaiKhoan, TK.HoTen, TK.Email, TK.SoDienThoai, TK.TrangThai,
                 TK.NgayTao, VT.TenVaiTro`,
        from: 'dbo.TaiKhoan TK INNER JOIN dbo.VaiTro VT ON TK.MaVaiTro = VT.MaVaiTro',
        where: conds.length ? 'WHERE ' + conds.join(' AND ') : '',
        order: 'TK.MaTaiKhoan DESC',
        params, page, limit
    });
}

async function createUser({ HoTen, Email, MatKhau, SoDienThoai, VaiTro }) {
    const maVaiTro = await getRoleId(VaiTro);

    const dup = await pool.request().input('Email', sql.NVarChar(150), Email)
        .query('SELECT 1 AS X FROM dbo.TaiKhoan WHERE Email = @Email');
    if (dup.recordset.length > 0) throw httpError('Email da duoc dang ky.', 409);

    const hash = await bcrypt.hash(MatKhau, 12);
    const r = await pool.request()
        .input('MaVaiTro', sql.Int, maVaiTro)
        .input('HoTen', sql.NVarChar(100), HoTen)
        .input('Email', sql.NVarChar(150), Email)
        .input('Hash', sql.NVarChar(255), hash)
        .input('Sdt', sql.NVarChar(20), SoDienThoai)
        .query(`
            INSERT INTO dbo.TaiKhoan (MaVaiTro, HoTen, Email, MatKhauHash, SoDienThoai)
            OUTPUT INSERTED.MaTaiKhoan, INSERTED.HoTen, INSERTED.Email,
                   INSERTED.SoDienThoai, INSERTED.TrangThai
            VALUES (@MaVaiTro, @HoTen, @Email, @Hash, @Sdt)
        `);
    return { ...r.recordset[0], TenVaiTro: VaiTro };
}

async function setUserRole(id, VaiTro, actorId) {
    if (id === actorId) throw httpError('Ban khong the tu doi vai tro cua chinh minh.', 400);
    const maVaiTro = await getRoleId(VaiTro);
    const r = await pool.request().input('Id', sql.Int, id).input('R', sql.Int, maVaiTro).query(`
        UPDATE dbo.TaiKhoan SET MaVaiTro = @R, NgayCapNhat = SYSDATETIME()
        WHERE MaTaiKhoan = @Id;
        SELECT @@ROWCOUNT AS Rows;
    `);
    if (r.recordset[0].Rows === 0) throw notFound('Khong tim thay tai khoan.');
    return { MaTaiKhoan: id, TenVaiTro: VaiTro };
}

async function setUserStatus(id, trangThai, actorId) {
    if (id === actorId && !trangThai) throw httpError('Ban khong the tu khoa tai khoan cua minh.', 400);
    const r = await pool.request().input('Id', sql.Int, id).input('T', sql.Bit, trangThai).query(`
        UPDATE dbo.TaiKhoan SET TrangThai = @T, NgayCapNhat = SYSDATETIME()
        WHERE MaTaiKhoan = @Id;
        SELECT @@ROWCOUNT AS Rows;
    `);
    if (r.recordset[0].Rows === 0) throw notFound('Khong tim thay tai khoan.');
    return { MaTaiKhoan: id, TrangThai: trangThai };
}

async function resetUserPassword(id, MatKhau) {
    const hash = await bcrypt.hash(MatKhau, 12);
    const r = await pool.request().input('Id', sql.Int, id).input('H', sql.NVarChar(255), hash).query(`
        UPDATE dbo.TaiKhoan SET MatKhauHash = @H, NgayCapNhat = SYSDATETIME()
        WHERE MaTaiKhoan = @Id;
        SELECT @@ROWCOUNT AS Rows;
    `);
    if (r.recordset[0].Rows === 0) throw notFound('Khong tim thay tai khoan.');
    return { MaTaiKhoan: id };
}

/* ---------- Kich thuoc, mau sac, bien the, hinh anh ---------- */

async function getAttributes() {
    const r = await pool.request().query(`
        SELECT MaKichThuoc, TenKichThuoc, ThuTu FROM dbo.KichThuoc ORDER BY ThuTu, TenKichThuoc;
        SELECT MaMauSac, TenMauSac, MaHex FROM dbo.MauSac ORDER BY TenMauSac;
    `);
    return { sizes: r.recordsets[0], colors: r.recordsets[1] };
}

async function createSize({ TenKichThuoc, ThuTu }) {
    const r = await pool.request()
        .input('Ten', sql.NVarChar(20), TenKichThuoc).input('ThuTu', sql.Int, ThuTu)
        .query('INSERT INTO dbo.KichThuoc (TenKichThuoc, ThuTu) OUTPUT INSERTED.* VALUES (@Ten, @ThuTu)');
    return r.recordset[0];
}

async function createColor({ TenMauSac, MaHex }) {
    const r = await pool.request()
        .input('Ten', sql.NVarChar(50), TenMauSac).input('Hex', sql.Char(7), MaHex)
        .query('INSERT INTO dbo.MauSac (TenMauSac, MaHex) OUTPUT INSERTED.* VALUES (@Ten, @Hex)');
    return r.recordset[0];
}

async function createVariant(maSanPham, { MaKichThuoc, MaMauSac, MaSKU, SoLuongTon }, actorId) {
    return inTransaction(async (t) => {
        const sp = await txRequest(t).input('Id', sql.Int, maSanPham)
            .query('SELECT 1 AS X FROM dbo.SanPham WHERE MaSanPham = @Id');
        if (sp.recordset.length === 0) throw notFound('Khong tim thay san pham.');

        const r = await txRequest(t)
            .input('SP', sql.Int, maSanPham).input('KT', sql.Int, MaKichThuoc)
            .input('MS', sql.Int, MaMauSac).input('SKU', sql.NVarChar(50), MaSKU)
            .input('SL', sql.Int, SoLuongTon)
            .query(`
                INSERT INTO dbo.BienTheSanPham (MaSanPham, MaKichThuoc, MaMauSac, MaSKU, SoLuongTon)
                OUTPUT INSERTED.MaBienThe, INSERTED.MaSKU, INSERTED.SoLuongTon
                VALUES (@SP, @KT, @MS, @SKU, @SL)
            `);
        const v = r.recordset[0];

        if (SoLuongTon > 0) {
            await txRequest(t)
                .input('BT', sql.Int, v.MaBienThe).input('SL', sql.Int, SoLuongTon)
                .input('NV', sql.Int, actorId)
                .query(`
                    INSERT INTO dbo.LichSuTonKho
                        (MaBienThe, LoaiBienDong, SoLuongThayDoi, SoLuongSau, MaNguoiThucHien, GhiChu)
                    VALUES (@BT, N'NhapKho', @SL, @SL, @NV, N'Ton kho ban dau khi tao bien the')
                `);
        }
        return v;
    });
}

async function setVariantStatus(id, trangThai) {
    const r = await pool.request().input('Id', sql.Int, id).input('T', sql.Bit, trangThai).query(`
        UPDATE dbo.BienTheSanPham SET TrangThai = @T WHERE MaBienThe = @Id;
        SELECT @@ROWCOUNT AS Rows;
    `);
    if (r.recordset[0].Rows === 0) throw notFound('Khong tim thay bien the.');
    return { MaBienThe: id, TrangThai: trangThai };
}

async function addImage(maSanPham, { DuongDan, MaMauSac, LaAnhChinh }) {
    return inTransaction(async (t) => {
        const sp = await txRequest(t).input('Id', sql.Int, maSanPham)
            .query('SELECT 1 AS X FROM dbo.SanPham WHERE MaSanPham = @Id');
        if (sp.recordset.length === 0) throw notFound('Khong tim thay san pham.');

        // Anh dau tien cua san pham tu dong tro thanh anh chinh
        const has = await txRequest(t).input('Id', sql.Int, maSanPham)
            .query('SELECT COUNT(*) AS N FROM dbo.HinhAnhSanPham WHERE MaSanPham = @Id AND LaAnhChinh = 1');
        const main = LaAnhChinh || has.recordset[0].N === 0 ? 1 : 0;

        if (main) {
            await txRequest(t).input('Id', sql.Int, maSanPham)
                .query('UPDATE dbo.HinhAnhSanPham SET LaAnhChinh = 0 WHERE MaSanPham = @Id');
        }

        const r = await txRequest(t)
            .input('SP', sql.Int, maSanPham).input('Url', sql.NVarChar(500), DuongDan)
            .input('MS', sql.Int, MaMauSac).input('Main', sql.Bit, main)
            .query(`
                INSERT INTO dbo.HinhAnhSanPham (MaSanPham, MaMauSac, DuongDan, LaAnhChinh, ThuTu)
                OUTPUT INSERTED.*
                VALUES (@SP, @MS, @Url, @Main,
                        ISNULL((SELECT MAX(ThuTu) + 1 FROM dbo.HinhAnhSanPham WHERE MaSanPham = @SP), 0))
            `);
        return r.recordset[0];
    });
}

async function deleteImage(id) {
    const r = await pool.request().input('Id', sql.Int, id).query(`
        DELETE FROM dbo.HinhAnhSanPham WHERE MaHinhAnh = @Id;
        SELECT @@ROWCOUNT AS Rows;
    `);
    if (r.recordset[0].Rows === 0) throw notFound('Khong tim thay hinh anh.');
    return { MaHinhAnh: id };
}

/* ---------- Kho hang ---------- */

async function listInventory({ search, lowOnly, page, limit }) {
    const conds = [];
    const params = [];
    if (search) {
        conds.push('(SP.TenSanPham LIKE @S OR BT.MaSKU LIKE @S)');
        params.push(['S', sql.NVarChar(160), `%${search}%`]);
    }
    if (lowOnly) {
        conds.push('BT.SoLuongTon <= @Low');
        params.push(['Low', sql.Int, LOW_STOCK]);
    }
    return paged({
        select: `BT.MaBienThe, BT.MaSKU, BT.SoLuongTon, BT.TrangThai AS TrangThaiBienThe,
                 SP.MaSanPham, SP.TenSanPham, SP.TrangThai AS TrangThaiSanPham,
                 KT.TenKichThuoc, MS.TenMauSac`,
        from: `dbo.BienTheSanPham BT
               INNER JOIN dbo.SanPham SP ON BT.MaSanPham = SP.MaSanPham
               INNER JOIN dbo.KichThuoc KT ON BT.MaKichThuoc = KT.MaKichThuoc
               INNER JOIN dbo.MauSac MS ON BT.MaMauSac = MS.MaMauSac`,
        where: conds.length ? 'WHERE ' + conds.join(' AND ') : '',
        order: 'BT.SoLuongTon ASC, SP.TenSanPham, BT.MaBienThe',
        params, page, limit
    });
}

async function adjustStock(maBienThe, delta, loai, ghiChu, actorId) {
    return inTransaction(async (t) => {
        const cur = await txRequest(t).input('Id', sql.Int, maBienThe).query(`
            SELECT SoLuongTon FROM dbo.BienTheSanPham WITH (UPDLOCK, HOLDLOCK)
            WHERE MaBienThe = @Id
        `);
        if (cur.recordset.length === 0) throw notFound('Khong tim thay bien the.');

        const after = cur.recordset[0].SoLuongTon + delta;
        if (after < 0) throw httpError('Ton kho khong the am.', 400);

        await txRequest(t).input('Id', sql.Int, maBienThe).input('Sau', sql.Int, after)
            .query('UPDATE dbo.BienTheSanPham SET SoLuongTon = @Sau WHERE MaBienThe = @Id');

        await txRequest(t)
            .input('Id', sql.Int, maBienThe).input('Loai', sql.NVarChar(30), loai)
            .input('D', sql.Int, delta).input('Sau', sql.Int, after)
            .input('NV', sql.Int, actorId).input('GC', sql.NVarChar(300), ghiChu)
            .query(`
                INSERT INTO dbo.LichSuTonKho
                    (MaBienThe, LoaiBienDong, SoLuongThayDoi, SoLuongSau, MaNguoiThucHien, GhiChu)
                VALUES (@Id, @Loai, @D, @Sau, @NV, @GC)
            `);

        return { MaBienThe: maBienThe, SoLuongTon: after };
    });
}

async function getStockHistory(maBienThe) {
    const r = await pool.request().input('Id', sql.Int, maBienThe).query(`
        SELECT TOP 50 LS.MaLichSu, LS.LoaiBienDong, LS.SoLuongThayDoi, LS.SoLuongSau,
               LS.MaDonHang, LS.GhiChu, LS.NgayTao, TK.HoTen AS NguoiThucHien
        FROM dbo.LichSuTonKho LS
        LEFT JOIN dbo.TaiKhoan TK ON LS.MaNguoiThucHien = TK.MaTaiKhoan
        WHERE LS.MaBienThe = @Id
        ORDER BY LS.MaLichSu DESC
    `);
    return r.recordset;
}

module.exports = {
    getStats, listOrders, listProducts, getProductAdminDetail,
    listCategories, createCategory, updateCategory, setCategoryStatus,
    listCoupons, createCoupon, updateCoupon, setCouponStatus,
    listUsers, createUser, setUserRole, setUserStatus, resetUserPassword,
    getAttributes, createSize, createColor, createVariant, setVariantStatus,
    addImage, deleteImage, listInventory, adjustStock, getStockHistory
};
