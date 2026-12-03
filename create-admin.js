// Tao (hoac nang quyen) tai khoan Admin / NhanVien tu dong lenh.
// Cach dung:
//   npm run create-admin -- email@vd.com MatKhau123 "Ho Ten" [Admin|NhanVien]
// Neu email da ton tai: cap nhat vai tro va mat khau cho tai khoan do.
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { sql, pool, connectDB } = require('../src/config/database');

async function main() {
    const [emailArg, password, hoTenArg, roleArg] = process.argv.slice(2);
    const role = roleArg || 'Admin';

    if (!emailArg || !password) {
        console.log('Cach dung: npm run create-admin -- <email> <mat khau> ["Ho Ten"] [Admin|NhanVien]');
        process.exit(1);
    }
    if (!['Admin', 'NhanVien'].includes(role)) {
        console.error('Vai tro phai la Admin hoac NhanVien.');
        process.exit(1);
    }
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
        console.error('Mat khau phai co it nhat 8 ky tu va toi da 72 byte.');
        process.exit(1);
    }

    const email = emailArg.trim().toLowerCase();
    const hoTen = (hoTenArg || (role === 'Admin' ? 'Quan tri vien' : 'Nhan vien')).trim();

    await connectDB();

    const roleRes = await pool.request().input('Ten', sql.NVarChar(50), role)
        .query('SELECT MaVaiTro FROM dbo.VaiTro WHERE TenVaiTro = @Ten');
    if (roleRes.recordset.length === 0) {
        throw new Error(`Chua co vai tro ${role}. Hay chay file 4DuLieuMau.sql truoc.`);
    }
    const maVaiTro = roleRes.recordset[0].MaVaiTro;
    const hash = await bcrypt.hash(password, 12);

    const exist = await pool.request().input('Email', sql.NVarChar(150), email)
        .query('SELECT MaTaiKhoan FROM dbo.TaiKhoan WHERE Email = @Email');

    if (exist.recordset.length > 0) {
        await pool.request()
            .input('Id', sql.Int, exist.recordset[0].MaTaiKhoan)
            .input('R', sql.Int, maVaiTro).input('H', sql.NVarChar(255), hash)
            .query(`UPDATE dbo.TaiKhoan
                    SET MaVaiTro = @R, MatKhauHash = @H, TrangThai = 1, NgayCapNhat = SYSDATETIME()
                    WHERE MaTaiKhoan = @Id`);
        console.log(`Da cap nhat tai khoan ${email}: vai tro ${role}, mat khau moi.`);
    } else {
        await pool.request()
            .input('R', sql.Int, maVaiTro).input('Ten', sql.NVarChar(100), hoTen)
            .input('Email', sql.NVarChar(150), email).input('H', sql.NVarChar(255), hash)
            .query(`INSERT INTO dbo.TaiKhoan (MaVaiTro, HoTen, Email, MatKhauHash)
                    VALUES (@R, @Ten, @Email, @H)`);
        console.log(`Da tao tai khoan ${role}: ${email}`);
    }
    await pool.close();
}

main().catch((err) => {
    console.error('LOI:', err.message);
    process.exit(1);
});
