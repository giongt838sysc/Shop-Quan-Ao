
require('dotenv').config();

const sql = require('mssql/msnodesqlv8');

const config = {
    server: process.env.DB_SERVER || '.\\SQLEXPRESS',
    database: process.env.DB_DATABASE || 'ShopQuanAo',

    options: {
        trustedConnection: true,
        trustServerCertificate: true
    },

    driver: process.env.DB_DRIVER || 'ODBC Driver 18 for SQL Server'
};

const pool = new sql.ConnectionPool(config);

async function connectDB() {
    try {
        await pool.connect();

        console.log('================================');
        console.log('KET NOI SQL SERVER THANH CONG!');
        console.log(`Database: ${config.database}`);
        console.log(`Server: ${config.server}`);
        console.log('================================');

        return pool;
    } catch (error) {
        console.error('KET NOI SQL SERVER THAT BAI!');
        console.error(error.message);
        throw error;
    }
}

module.exports = {
    sql,
    pool,
    connectDB
};
