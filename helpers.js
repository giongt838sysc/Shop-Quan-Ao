// Ham dung chung: tao loi, kiem tra du lieu dau vao, chuyen loi SQL thanh thong bao de hieu

function httpError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

const bad = (message) => httpError(message, 400);

function toId(value, name = 'Ma') {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) throw bad(`${name} khong hop le.`);
    return n;
}

function toText(value, name, { max, required = true } = {}) {
    if (value === undefined || value === null || value === '') {
        if (required) throw bad(`Vui long nhap ${name}.`);
        return null;
    }
    if (typeof value !== 'string') throw bad(`${name} khong hop le.`);
    const s = value.trim();
    if (!s) {
        if (required) throw bad(`Vui long nhap ${name}.`);
        return null;
    }
    if (max && s.length > max) throw bad(`${name} toi da ${max} ky tu.`);
    return s;
}

function toNumber(value, name, { min, max, int = false, required = true } = {}) {
    if (value === undefined || value === null || value === '') {
        if (required) throw bad(`Vui long nhap ${name}.`);
        return null;
    }
    const n = Number(value);
    if (!Number.isFinite(n) || (int && !Number.isInteger(n))) throw bad(`${name} khong hop le.`);
    if (min !== undefined && n < min) throw bad(`${name} phai tu ${min} tro len.`);
    if (max !== undefined && n > max) throw bad(`${name} toi da ${max}.`);
    return n;
}

function toBit(value, name) {
    if (value === true || value === 1 || value === '1' || value === 'true') return 1;
    if (value === false || value === 0 || value === '0' || value === 'false') return 0;
    throw bad(`${name} khong hop le.`);
}

// Nhan 'YYYY-MM-DD' hoac 'YYYY-MM-DDTHH:mm[:ss]' va tra ve 'YYYY-MM-DD HH:mm:ss'
// (khong doi mui gio, de SQL Server tu hieu theo gio cua may chu)
function toDateTime(value, name) {
    if (typeof value !== 'string') throw bad(`${name} khong hop le.`);
    const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (!m) throw bad(`${name} khong hop le (dinh dang YYYY-MM-DD HH:mm).`);
    const [, y, mo, d, h = '00', mi = '00', s = '00'] = m;
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59 || +s > 59) {
        throw bad(`${name} khong hop le.`);
    }
    return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

function toPaging(query) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    if (!Number.isInteger(page) || page < 1) throw bad('Page khong hop le.');
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw bad('Limit phai tu 1 den 100.');
    return { page, limit };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toEmail(value) {
    const s = toText(value, 'Email', { max: 150 }).toLowerCase();
    if (!EMAIL_REGEX.test(s)) throw bad('Email khong hop le.');
    return s;
}

function toPassword(value) {
    if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value, 'utf8') > 72) {
        throw bad('Mat khau phai co it nhat 8 ky tu va toi da 72 byte.');
    }
    return value;
}

// Chuyen loi SQL / loi thuong thanh { status, message }. Tra ve null neu la loi khong ro (se thanh 500)
function normalizeError(err) {
    if (err && err.statusCode) {
        return { status: err.statusCode, message: err.message };
    }
    const num =
        err?.number ??
        (typeof err?.code === 'number' ? err.code : undefined) ??
        err?.originalError?.info?.number ??
        err?.precedingErrors?.[0]?.number;

    // Bo tien to kieu [Microsoft][ODBC Driver 18 for SQL Server][SQL Server]
    const message = String(err?.message || '').replace(/^(\[[^\]]*\])+\s*/, '');

    // Loi THROW 50xxx trong stored procedure (vi du: vuot ton kho, ma giam gia het han)
    if (num >= 50000 && num < 60000) {
        const notFound = [50040, 50042].includes(num);
        return { status: notFound ? 404 : 400, message };
    }
    if (num === 2601 || num === 2627) {
        return { status: 409, message: 'Du lieu bi trung (da ton tai).' };
    }
    if (num === 547) {
        return { status: 400, message: 'Du lieu khong hop le hoac dang duoc su dung o noi khac.' };
    }
    return null;
}

module.exports = {
    httpError, bad, toId, toText, toNumber, toBit, toDateTime, toPaging,
    toEmail, toPassword, normalizeError
};
