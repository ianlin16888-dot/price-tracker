const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./price.db', (err) => {
    if (err) {
        console.error('資料庫連線失敗：', err.message);
    } else {
        console.log('SQLite 資料庫連線成功');
    }
});

db.run(`
    CREATE TABLE IF NOT EXISTS prices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        price_date TEXT NOT NULL,
        product_name TEXT NOT NULL,
        price INTEGER NOT NULL,
        source TEXT,
        note TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/prices', (req, res) => {
    const keyword = req.query.keyword || '';

    const sql = `
        SELECT *
        FROM prices
        WHERE product_name LIKE ?
        ORDER BY price_date DESC, id DESC
    `;

    db.all(sql, [`%${keyword}%`], (err, rows) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: '查詢失敗',
                error: err.message
            });
        }

        res.json({
            success: true,
            data: rows
        });
    });
});

app.post('/api/prices', (req, res) => {
    const { price_date, product_name, price, source, note } = req.body;

    if (!price_date || !product_name || !price) {
        return res.status(400).json({
            success: false,
            message: '日期、商品名稱、價格為必填'
        });
    }

    const sql = `
        INSERT INTO prices (price_date, product_name, price, source, note)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.run(sql, [price_date, product_name, price, source || '', note || ''], function (err) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: '新增失敗',
                error: err.message
            });
        }

        res.json({
            success: true,
            message: '新增成功',
            id: this.lastID
        });
    });
});

app.delete('/api/prices/:id', (req, res) => {
    const id = req.params.id;

    db.run('DELETE FROM prices WHERE id = ?', [id], function (err) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: '刪除失敗',
                error: err.message
            });
        }

        res.json({
            success: true,
            message: '刪除成功'
        });
    });
});

app.get('/api/summary', (req, res) => {
    const sql = `
        SELECT 
            product_name,
            MIN(price) AS min_price,
            MAX(price) AS max_price,
            ROUND(AVG(price), 1) AS avg_price,
            COUNT(*) AS total_count
        FROM prices
        GROUP BY product_name
        ORDER BY product_name ASC
    `;

    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: '統計失敗',
                error: err.message
            });
        }

        res.json({
            success: true,
            data: rows
        });
    });
});

app.listen(PORT, () => {
    console.log(`網站已啟動：http://localhost:${PORT}`);
});