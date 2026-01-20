const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '.'))); // Serve static files

// --- AUTH API ---

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get("SELECT * FROM users WHERE username = ? AND password = ?", [username, password], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) {
            res.json({ success: true, user: { username: row.username } });
        } else {
            res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
    });
});

app.post('/api/change-password', (req, res) => {
    const { username, oldPassword, newPassword } = req.body;
    db.get("SELECT * FROM users WHERE username = ? AND password = ?", [username, oldPassword], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(401).json({ success: false, message: 'Incorrect old password' });

        db.run("UPDATE users SET password = ? WHERE id = ?", [newPassword, row.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, message: 'Password updated' });
        });
    });
});

app.get('/api/users', (req, res) => {
    db.all("SELECT username FROM users", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// --- SCHEDULE API ---

app.get('/api/schedule', (req, res) => {
    db.all("SELECT * FROM schedule", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/schedule', (req, res) => {
    const { programmeName, transmission, dateFrom, dateTo, notes } = req.body;
    const sql = "INSERT INTO schedule (programmeName, transmission, dateFrom, dateTo, notes) VALUES (?, ?, ?, ?, ?)";
    db.run(sql, [programmeName, transmission, dateFrom, dateTo, notes], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, message: 'Schedule added' });
    });
});

app.put('/api/schedule/:id', (req, res) => {
    const { programmeName, transmission, dateFrom, dateTo, notes } = req.body;
    const sql = "UPDATE schedule SET programmeName = ?, transmission = ?, dateFrom = ?, dateTo = ?, notes = ? WHERE id = ?";
    db.run(sql, [programmeName, transmission, dateFrom, dateTo, notes, req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Schedule updated' });
    });
});

// Update Schedule (assuming we have ID, but frontend might rely on index - we might need to adjust frontend to use ID)
// For simplicity in migration, assume we might need to clear/re-add or handle updates carefully.
// Let's implement Delete for now as that covers most 'edit' flows in simple apps (delete + add).
app.delete('/api/schedule/:id', (req, res) => {
    db.run("DELETE FROM schedule WHERE id = ?", req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Deleted', changes: this.changes });
    });
});

// --- RECORDS API ---

app.get('/api/records', (req, res) => {
    db.all("SELECT * FROM records ORDER BY created_at DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        // Map snake_case database columns to camelCase for frontend compatibility if needed, 
        // or update frontend. Let's map here to keep frontend changes minimal.
        const mapped = rows.map(r => ({
            id: r.id,
            programmeName: r.programmeName,
            transmission: r.transmission,
            date: r.broadcastDate, // DB has broadcastDate, Frontend expects 'date'
            broadcastTime: r.broadcastTime,
            notes: r.notes,
            enteredBy: r.enteredBy
        }));
        res.json(mapped);
    });
});

app.post('/api/records', (req, res) => {
    const { programmeName, transmission, date, broadcastTime, notes, enteredBy } = req.body;
    const sql = "INSERT INTO records (programmeName, transmission, broadcastDate, broadcastTime, notes, enteredBy) VALUES (?, ?, ?, ?, ?, ?)";
    db.run(sql, [programmeName, transmission, date, broadcastTime, notes, enteredBy], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, message: 'Record added' });
    });
});

app.put('/api/records/:id', (req, res) => {
    const { programmeName, transmission, date, broadcastTime, notes, enteredBy } = req.body;
    const sql = `UPDATE records SET programmeName = ?, transmission = ?, broadcastDate = ?, broadcastTime = ?, notes = ?, enteredBy = ? WHERE id = ?`;
    db.run(sql, [programmeName, transmission, date, broadcastTime, notes, enteredBy, req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Record updated' });
    });
});

app.delete('/api/records/:id', (req, res) => {
    db.run("DELETE FROM records WHERE id = ?", req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Record deleted' });
    });
});

// --- MIGRATION API ---
app.post('/api/migrate', (req, res) => {
    const { records, schedule } = req.body;

    // Batch Insert Records
    // Using a transaction would be better but keeping it simple
    db.serialize(() => {
        const stmtRec = db.prepare("INSERT INTO records (programmeName, transmission, broadcastDate, broadcastTime, notes, enteredBy) VALUES (?, ?, ?, ?, ?, ?)");
        if (records && Array.isArray(records)) {
            records.forEach(r => {
                stmtRec.run(r.programmeName, r.transmission, r.date, r.broadcastTime, r.notes, r.enteredBy);
            });
        }
        stmtRec.finalize();

        const stmtSch = db.prepare("INSERT INTO schedule (programmeName, transmission, dateFrom, dateTo, notes) VALUES (?, ?, ?, ?, ?)");
        if (schedule && Array.isArray(schedule)) {
            schedule.forEach(s => {
                stmtSch.run(s.programmeName, s.transmission || '', s.dateFrom, s.dateTo, s.notes);
            });
        }
        stmtSch.finalize();
    });

    res.json({ success: true, message: 'Data migrated successfully' });
});


const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
        console.error('Address in use, retrying...');
        setTimeout(() => {
            server.close();
            server.listen(PORT);
        }, 1000);
    } else {
        console.error('Server error', e);
    }
});
