document.addEventListener('DOMContentLoaded', async () => {
    // State
    let records = [];
    let scheduleRecords = [];

    // DOM Elements
    const form = document.getElementById('entryForm');
    const programmeNameInput = document.getElementById('programmeName');
    const transmissionInput = document.getElementById('transmission');
    const dateInput = document.getElementById('date');
    const broadcastTimeInput = document.getElementById('broadcastTime');
    const notesInput = document.getElementById('notes');
    const editIndexInput = document.getElementById('editIndex'); // Now stores ID, or we map index to ID

    const btnAdd = document.getElementById('btnAdd');
    const btnUpdate = document.getElementById('btnUpdate');
    const btnSave = document.getElementById('btnSave'); // Becomes Refresh or Removed
    const btnPrint = document.getElementById('btnPrint');
    const btnExport = document.getElementById('btnExport');
    const btnReset = document.getElementById('btnReset');

    const tableBody = document.querySelector('#dataTable tbody');
    const emptyState = document.getElementById('emptyState');

    // --- Data Loading ---

    async function fetchData() {
        try {
            const [recRes, schRes] = await Promise.all([
                fetch('/api/records'),
                fetch('/api/schedule')
            ]);
            records = await recRes.json();
            scheduleRecords = await schRes.json();

            populateProgrammeNames();
            renderTable();
        } catch (e) {
            console.error('Error loading data', e);
            showNotification('Error loading data from server', 'danger');
        }
    }

    // --- Populate Programme Names ---
    function populateProgrammeNames() {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Normalize to start of day

        const validProgrammes = scheduleRecords.filter(item => {
            if (!item.dateFrom || !item.dateTo) return false;
            const fromDate = new Date(item.dateFrom);
            fromDate.setHours(0, 0, 0, 0);

            const toDate = new Date(item.dateTo);
            toDate.setHours(0, 0, 0, 0);

            return today >= fromDate && today <= toDate;
        });

        const uniqueProgrammes = [...new Set(validProgrammes.map(item => item.programmeName))];

        // Clear existing, keep default
        programmeNameInput.innerHTML = '<option value="" disabled selected>Select Programme</option>';

        uniqueProgrammes.forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            programmeNameInput.appendChild(option);
        });
    }

    // --- Auto-populate Notes ---
    programmeNameInput.addEventListener('change', () => {
        const selectedName = programmeNameInput.value;
        const record = scheduleRecords.find(item => item.programmeName === selectedName);
        if (record) {
            notesInput.value = record.notes || '';
        } else {
            notesInput.value = '';
        }
    });

    // --- Core Functions ---

    function renderTable() {
        tableBody.innerHTML = '';

        if (records.length === 0) {
            emptyState.style.display = 'block';
            return;
        } else {
            emptyState.style.display = 'none';
        }

        records.forEach((record, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(record.programmeName)}</td>
                <td>${escapeHtml(record.transmission)}</td>
                <td>${record.broadcastTime}</td> <!-- Note: Using broadcastTime as broadcastDate might be separate in DB but UI maps it -->
                <td>${record.broadcastTime}</td> <!-- Wait, original had Date and Time. Check logic below -->
                <td>${escapeHtml(record.notes || '')}</td>
                <td><small style="opacity: 0.7;">${escapeHtml(record.enteredBy || 'System')}</small></td>
                <td class="row-actions">
                    <button class="icon-btn edit-btn" onclick="startEdit(${index})" title="Edit">✎</button>
                    <button class="icon-btn delete-btn" onclick="deleteRecord(${index})" title="Delete">🗑</button>
                </td>
            `;

            // Fix for Date/Time column mapping
            row.innerHTML = `
                <td>${escapeHtml(record.programmeName)}</td>
                <td>${escapeHtml(record.transmission)}</td>
                <td>${record.date}</td>
                <td>${record.broadcastTime}</td>
                <td>${escapeHtml(record.notes || '')}</td>
                <td><small style="opacity: 0.7;">${escapeHtml(record.enteredBy || 'System')}</small></td>
                <td class="row-actions">
                    <button class="icon-btn edit-btn" onclick="startEdit(${index})" title="Edit">✎</button>
                    <button class="icon-btn delete-btn" onclick="deleteRecord(${index})" title="Delete">🗑</button>
                </td>
            `;
            tableBody.appendChild(row);
        });
    }

    async function addRecord() {
        if (!validateForm()) return;

        const newRecord = {
            programmeName: programmeNameInput.value,
            transmission: transmissionInput.value,
            date: dateInput.value,
            broadcastTime: broadcastTimeInput.value,
            notes: notesInput.value,
            enteredBy: Auth.getCurrentUser()
        };

        try {
            const res = await fetch('/api/records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newRecord)
            });
            const data = await res.json();

            if (res.ok) {
                // Determine ID if needed, or just reload
                fetchData(); // Reload to get IDs and fresh state
                resetForm();
                showNotification('Record added successfully', 'success');
            } else {
                showNotification('Error: ' + data.error, 'danger');
            }
        } catch (e) {
            showNotification('Server error', 'danger');
        }
    }

    async function updateRecord() {
        if (!validateForm()) return;

        const index = parseInt(editIndexInput.value);
        if (index === -1) return;

        const record = records[index]; // Get current object to find ID
        if (!record || !record.id) {
            showNotification('Error: Cannot find record ID', 'danger');
            return;
        }

        const updatedRecord = {
            programmeName: programmeNameInput.value,
            transmission: transmissionInput.value,
            date: dateInput.value,
            broadcastTime: broadcastTimeInput.value,
            notes: notesInput.value,
            enteredBy: Auth.getCurrentUser() // Update last modified user
        };

        try {
            const res = await fetch(`/api/records/${record.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedRecord)
            });

            if (res.ok) {
                fetchData();
                resetForm();
                showNotification('Record updated successfully', 'info');
            } else {
                showNotification('Update failed', 'danger');
            }
        } catch (e) {
            showNotification('Server error', 'danger');
        }
    }

    async function deleteRecord(index) {
        const record = records[index];
        if (!record || !record.id) return;

        if (confirm('Are you sure you want to delete this record?')) {
            try {
                const res = await fetch(`/api/records/${record.id}`, {
                    method: 'DELETE'
                });
                if (res.ok) {
                    fetchData();
                    showNotification('Record deleted', 'danger');
                    if (parseInt(editIndexInput.value) === index) {
                        resetForm();
                    }
                }
            } catch (e) {
                showNotification('Delete failed', 'danger');
            }
        }
    }

    // Exposed to window for inline onclick handlers
    window.startEdit = function (index) {
        const record = records[index];
        programmeNameInput.value = record.programmeName;
        transmissionInput.value = record.transmission;
        dateInput.value = record.date;
        broadcastTimeInput.value = record.broadcastTime;
        notesInput.value = record.notes || '';

        editIndexInput.value = index;

        // Toggle buttons
        btnAdd.classList.add('hidden');
        btnUpdate.classList.remove('hidden');

        // Scroll to form
        form.scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteRecord = deleteRecord;

    function saveRecords() {
        // No-op or Refresh
        fetchData();
        showNotification('Data refreshed from server', 'info');
    }

    function exportToCSV() {
        if (records.length === 0) {
            showNotification('No data to export!', 'info');
            return;
        }

        // CSV Header
        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Programme Name,Transmission,Date,Broadcast Time,Notes,Entered By\n";

        // CSV Rows
        records.forEach(function (rowArray) {
            let row = [
                `"${rowArray.programmeName.replace(/"/g, '""')}"`, // Handle commas/quotes
                `"${rowArray.transmission.replace(/"/g, '""')}"`,
                rowArray.date,
                rowArray.broadcastTime,
                `"${(rowArray.notes || '').replace(/"/g, '""')}"`,
                `"${(rowArray.enteredBy || 'System').replace(/"/g, '""')}"`
            ].join(",");
            csvContent += row + "\n";
        });

        // Download Trigger
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "broadcast_data.csv");
        document.body.appendChild(link); // Required for FF
        link.click();
        document.body.removeChild(link);

        showNotification('Data exported to CSV!', 'success');
    }

    function validateForm() {
        if (!form.checkValidity()) {
            form.reportValidity();
            return false;
        }
        return true;
    }

    function resetForm() {
        form.reset();
        editIndexInput.value = "-1";
        btnAdd.classList.remove('hidden');
        btnUpdate.classList.add('hidden');
    }

    function escapeHtml(text) {
        if (!text) return text;
        return text.replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Notification System (Simple Toast)
    function showNotification(message, type = 'primary') {
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.style.position = 'fixed';
        toast.style.bottom = '20px';
        toast.style.right = '20px';
        toast.style.padding = '1rem 2rem';
        toast.style.borderRadius = '0.5rem';
        toast.style.color = 'white';
        toast.style.fontWeight = 'bold';
        toast.style.zIndex = '1000';
        toast.style.background = type === 'success' ? '#10b981' :
            type === 'danger' ? '#ef4444' :
                type === 'info' ? '#3b82f6' : '#6366f1';
        toast.style.boxShadow = '0 4px 6px rgba(0,0,0,0.1)';
        toast.style.animation = 'fadeInUp 0.3s forwards';

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // --- Event Listeners ---

    btnAdd.addEventListener('click', (e) => {
        e.preventDefault(); // Prevent submit
        addRecord();
    });

    btnUpdate.addEventListener('click', (e) => {
        e.preventDefault();
        updateRecord();
    });

    btnSave.addEventListener('click', (e) => {
        e.preventDefault();
        saveRecords();
    });

    btnPrint.addEventListener('click', (e) => {
        e.preventDefault();
        window.print();
    });

    btnExport.addEventListener('click', (e) => {
        e.preventDefault();
        exportToCSV();
    });

    btnReset.addEventListener('click', (e) => {
        e.preventDefault();
        resetForm();
    });

    // Handle Enter key in form
    form.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (editIndexInput.value === "-1") {
                addRecord();
            } else {
                updateRecord();
            }
        }
    });

    // Initial Render
    await fetchData();
});
