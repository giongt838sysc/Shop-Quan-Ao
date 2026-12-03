
const { sql, pool } = require('../config/database');

async function getProducts({
    page = 1,
    limit = 10,
    search = '',
    categoryId = ''
}) {
    try {
        const offset = (page - 1) * limit;

        let whereClause = 'WHERE TrangThai = 1';

        if (search) {
            whereClause += `
                AND TenSanPham LIKE N'%' + @Search + N'%'
            `;
        }

        if (categoryId) {
            whereClause += ' AND MaDanhMuc = @CategoryId';
        }

        // Dem tong so san pham
        console.log('[PRODUCT] Bat dau truy van COUNT');

        const countRequest = pool.request();

        if (search) {
            countRequest.input('Search', sql.NVarChar(150), search);
        }

        if (categoryId) {
            countRequest.input('CategoryId', sql.Int, categoryId);
        }

        const countResult = await countRequest.query(`
            SELECT COUNT(*) AS Total
            FROM dbo.vw_DanhSachSanPham
            ${whereClause}
        `);

        const total = countResult.recordset[0].Total;

        console.log('[PRODUCT] COUNT thanh cong:', total);

        // Lay danh sach san pham
        console.log('[PRODUCT] Bat dau truy van danh sach');

        const dataRequest = pool.request();

        if (search) {
            dataRequest.input('Search', sql.NVarChar(150), search);
        }

        if (categoryId) {
            dataRequest.input('CategoryId', sql.Int, categoryId);
        }

        dataRequest.input('Offset', sql.Int, offset);
        dataRequest.input('Limit', sql.Int, limit);

        const dataResult = await dataRequest.query(`
            SELECT
                MaSanPham,
                TenSanPham,
                MoTa,
                ChatLieu,
                GiaBan,
                MaDanhMuc,
                TenDanhMuc,
                AnhChinh,
                TongTonKho,
                SoLuotDanhGia,
                DiemTrungBinh
            FROM dbo.vw_DanhSachSanPham
            ${whereClause}
            ORDER BY NgayTao DESC, MaSanPham DESC
            OFFSET @Offset ROWS
            FETCH NEXT @Limit ROWS ONLY
        `);

        console.log('[PRODUCT] Truy van danh sach thanh cong');

        return {
            products: dataResult.recordset,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        };

    } catch (error) {
        console.error('PRODUCT SERVICE ERROR:', error);
        throw error;
    }
}

async function getProductById(id) {
    // 1. Lay thong tin san pham
    const productResult = await pool.request()
        .input('MaSanPham', sql.Int, id)
        .query(`
            SELECT
                MaSanPham,
                TenSanPham,
                MoTa,
                ChatLieu,
                GiaBan,
                MaDanhMuc,
                TenDanhMuc,
                TrangThai,
                NgayTao,
                AnhChinh,
                TongTonKho,
                SoLuotDanhGia,
                DiemTrungBinh
            FROM dbo.vw_DanhSachSanPham
            WHERE MaSanPham = @MaSanPham
        `);

    if (productResult.recordset.length === 0) {
        return null;
    }

    const product = productResult.recordset[0];

    // 2. Lay bien the san pham
    const variantResult = await pool.request()
        .input('MaSanPham', sql.Int, id)
        .query(`
            SELECT
                MaBienThe,
                MaSKU,
                MaKichThuoc,
                TenKichThuoc,
                MaMauSac,
                TenMauSac,
                MaHex,
                SoLuongTon,
                TrangThaiBienThe
            FROM dbo.vw_ChiTietSanPham
            WHERE MaSanPham = @MaSanPham
              AND TrangThaiSanPham = 1
              AND TrangThaiBienThe = 1
            ORDER BY MaKichThuoc, MaMauSac
        `);

    // 3. Lay hinh anh san pham
    const imageResult = await pool.request()
        .input('MaSanPham', sql.Int, id)
        .query(`
            SELECT
                MaHinhAnh,
                MaMauSac,
                TenMauSac,
                DuongDan,
                LaAnhChinh,
                ThuTu
            FROM dbo.vw_HinhAnhSanPham
            WHERE MaSanPham = @MaSanPham
            ORDER BY LaAnhChinh DESC, ThuTu ASC
        `);

    return {
        product,
        variants: variantResult.recordset,
        images: imageResult.recordset
    };
}

// Them san pham moi
async function createProduct({
    TenSanPham,
    MaDanhMuc,
    MoTa,
    ChatLieu,
    GiaBan
}) {
    try {
        // Kiem tra danh muc co ton tai va dang hoat dong
        const categoryResult = await pool.request()
            .input('MaDanhMuc', sql.Int, MaDanhMuc)
            .query(`
                SELECT MaDanhMuc
                FROM dbo.DanhMuc
                WHERE MaDanhMuc = @MaDanhMuc
                  AND TrangThai = 1
            `);

        if (categoryResult.recordset.length === 0) {
            const error = new Error('Danh muc khong ton tai hoac da ngung hoat dong.');
            error.statusCode = 400;
            throw error;
        }

        // Them san pham
        const result = await pool.request()
            .input('TenSanPham', sql.NVarChar(200), TenSanPham)
            .input('MaDanhMuc', sql.Int, MaDanhMuc)
            .input('MoTa', sql.NVarChar(sql.MAX), MoTa || null)
            .input('ChatLieu', sql.NVarChar(100), ChatLieu || null)
            .input('GiaBan', sql.Decimal(18, 2), GiaBan)
            .query(`
                INSERT INTO dbo.SanPham (
                    MaDanhMuc,
                    TenSanPham,
                    MoTa,
                    ChatLieu,
                    GiaBan
                )
                OUTPUT
                    INSERTED.MaSanPham,
                    INSERTED.MaDanhMuc,
                    INSERTED.TenSanPham,
                    INSERTED.MoTa,
                    INSERTED.ChatLieu,
                    INSERTED.GiaBan,
                    INSERTED.TrangThai,
                    INSERTED.NgayTao
                VALUES (
                    @MaDanhMuc,
                    @TenSanPham,
                    @MoTa,
                    @ChatLieu,
                    @GiaBan
                )
            `);

        return result.recordset[0];

    } catch (error) {
        console.error('CREATE PRODUCT ERROR:', error);
        throw error;
    }
}

// Cap nhat thong tin san pham
async function updateProduct(id, {
    TenSanPham,
    MaDanhMuc,
    MoTa,
    ChatLieu,
    GiaBan
}) {
    try {
        // Kiem tra san pham co ton tai
        const productResult = await pool.request()
            .input('MaSanPham', sql.Int, id)
            .query(`
                SELECT MaSanPham
                FROM dbo.SanPham
                WHERE MaSanPham = @MaSanPham
            `);

        if (productResult.recordset.length === 0) {
            const error = new Error('Khong tim thay san pham.');
            error.statusCode = 404;
            throw error;
        }

        // Kiem tra danh muc co ton tai va dang hoat dong
        const categoryResult = await pool.request()
            .input('MaDanhMuc', sql.Int, MaDanhMuc)
            .query(`
                SELECT MaDanhMuc
                FROM dbo.DanhMuc
                WHERE MaDanhMuc = @MaDanhMuc
                  AND TrangThai = 1
            `);

        if (categoryResult.recordset.length === 0) {
            const error = new Error('Danh muc khong ton tai hoac da ngung hoat dong.');
            error.statusCode = 400;
            throw error;
        }

        // Cap nhat thong tin san pham
        const result = await pool.request()
            .input('MaSanPham', sql.Int, id)
            .input('TenSanPham', sql.NVarChar(200), TenSanPham)
            .input('MaDanhMuc', sql.Int, MaDanhMuc)
            .input('MoTa', sql.NVarChar(sql.MAX), MoTa)
            .input('ChatLieu', sql.NVarChar(100), ChatLieu)
            .input('GiaBan', sql.Decimal(18, 2), GiaBan)
            .query(`
                UPDATE dbo.SanPham
                SET
                    TenSanPham = @TenSanPham,
                    MaDanhMuc = @MaDanhMuc,
                    MoTa = @MoTa,
                    ChatLieu = @ChatLieu,
                    GiaBan = @GiaBan,
                    NgayCapNhat = SYSDATETIME()
                OUTPUT
                    INSERTED.MaSanPham,
                    INSERTED.MaDanhMuc,
                    INSERTED.TenSanPham,
                    INSERTED.MoTa,
                    INSERTED.ChatLieu,
                    INSERTED.GiaBan,
                    INSERTED.TrangThai,
                    INSERTED.NgayTao,
                    INSERTED.NgayCapNhat
                WHERE MaSanPham = @MaSanPham
            `);

        return result.recordset[0];

    } catch (error) {
        console.error('UPDATE PRODUCT ERROR:', error);
        throw error;
    }
}

// An / hien san pham
async function updateProductStatus(id, TrangThai) {
    try {
        // Kiem tra san pham co ton tai
        const productResult = await pool.request()
            .input('MaSanPham', sql.Int, id)
            .query(`
                SELECT MaSanPham
                FROM dbo.SanPham
                WHERE MaSanPham = @MaSanPham
            `);

        if (productResult.recordset.length === 0) {
            const error = new Error('Khong tim thay san pham.');
            error.statusCode = 404;
            throw error;
        }

        // Cap nhat trang thai san pham
        const result = await pool.request()
            .input('MaSanPham', sql.Int, id)
            .input('TrangThai', sql.Bit, TrangThai)
            .query(`
                UPDATE dbo.SanPham
                SET
                    TrangThai = @TrangThai,
                    NgayCapNhat = SYSDATETIME()
                OUTPUT
                    INSERTED.MaSanPham,
                    INSERTED.MaDanhMuc,
                    INSERTED.TenSanPham,
                    INSERTED.GiaBan,
                    INSERTED.TrangThai,
                    INSERTED.NgayCapNhat
                WHERE MaSanPham = @MaSanPham
            `);

        return result.recordset[0];

    } catch (error) {
        console.error('UPDATE PRODUCT STATUS ERROR:', error);
        throw error;
    }
}

module.exports = {
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    updateProductStatus
};
