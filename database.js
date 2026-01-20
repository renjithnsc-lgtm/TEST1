const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password TEXT
        )`);

        // Schedule Table
        db.run(`CREATE TABLE IF NOT EXISTS schedule (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            programmeName TEXT,
            transmission TEXT,
            dateFrom TEXT,
            dateTo TEXT,
            notes TEXT
        )`);

        // Records Table
        db.run(`CREATE TABLE IF NOT EXISTS records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            programmeName TEXT,
            transmission TEXT,
            broadcastDate TEXT,
            broadcastTime TEXT,
            notes TEXT,
            enteredBy TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);

        // Seed Default Users
        const stmt = db.prepare("INSERT OR IGNORE INTO users (username, password) VALUES (?, ?)");
        stmt.run('admin', 'password123');
        stmt.run('BA', 'password123');
        stmt.finalize();
    });
}

module.exports = db;
