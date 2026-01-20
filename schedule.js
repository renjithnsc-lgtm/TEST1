document.addEventListener('DOMContentLoaded', async () => {
    // State
    let scheduleRecords = [];

    // DOM Elements
    const form = document.getElementById('scheduleForm');
    const programmeNameInput = document.getElementById('programmeName');
    const typeInput = document.getElementById('type'); // Maps to 'transmission' in DB
    const dateFromInput = document.getElementById('dateFrom');
    const dateToInput = document.getElementById('dateTo');
    const notesInput = document.getElementById('notes');
    const editIndexInput = document.getElementById('editIndex');

    const btnAdd = document.getElementById('btnAdd');
    const btnUpdate = document.getElementById('btnUpdate');
    const btnSave = document.getElementById('btnSave');
    const btnPrint = document.getElementById('btnPrint');
    const btnExport = document.getElementById('btnExport');
    const btnReset = document.getElementById('btnReset');

    const tableBody = document.querySelector('#scheduleTable tbody');
    const emptyState = document.getElementById('emptyState');

    // --- Core Functions ---

    async function loadSchedule() {
        try {
            const res = await fetch('/api/schedule');
            scheduleRecords = await res.json();

            // Map transmission back to 'type' if needed for local logic, 
            // but effectively we just use the API data.
            // The DB has 'transmission', UI input says 'type'.
            scheduleRecords.forEach(r => {
                if (r.transmission && !r.type) r.type = r.transmission;
            });

            renderTable();
        } catch (e) {
            console.error(e);
            alert('Error loading schedule');
        }
    }

    function renderTable() {
        tableBody.innerHTML = '';

        if (scheduleRecords.length === 0) {
            emptyState.style.display = 'block';
            return;
        } else {
            emptyState.style.display = 'none';
        }

        scheduleRecords.forEach((record, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(record.programmeName)}</td>
                <td>${escapeHtml(record.type || record.transmission)}</td>
                <td>${record.dateFrom}</td>
                <td>${record.dateTo}</td>
                <td>${escapeHtml(record.notes || '')}</td>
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
            transmission: typeInput.value, // Mapping 'type' input to 'transmission' field
            dateFrom: dateFromInput.value,
            dateTo: dateToInput.value,
            notes: notesInput.value
        };

        try {
            const res = await fetch('/api/schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newRecord)
            });

            if (res.ok) {
                loadSchedule();
                alert('Record added successfully');
                resetForm();
            } else {
                alert('Add failed');
            }
        } catch (e) {
            alert('Server error');
        }
    }

    async function updateRecord() {
        if (!validateForm()) return;

        const index = parseInt(editIndexInput.value);
        if (index === -1) return;

        const record = scheduleRecords[index];
        if (!record || !record.id) return;

        const updatedRecord = {
            programmeName: programmeNameInput.value,
            transmission: typeInput.value,
            dateFrom: dateFromInput.value,
            dateTo: dateToInput.value,
            notes: notesInput.value
        };

        try {
            const res = await fetch(`/api/schedule/${record.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedRecord)
            });

            if (res.ok) {
                loadSchedule();
                alert('Record updated successfully');
                resetForm();
            } else {
                alert('Update failed');
            }
        } catch (e) {
            alert('Server error');
        }
    }

    async function deleteRecord(index) {
        const record = scheduleRecords[index];
        if (!record || !record.id) return;

        if (confirm('Are you sure you want to delete this record?')) {
            try {
                const res = await fetch(`/api/schedule/${record.id}`, {
                    method: 'DELETE'
                });
                if (res.ok) {
                    loadSchedule();

                    if (parseInt(editIndexInput.value) === index) {
                        resetForm();
                    }
                }
            } catch (e) {
                alert('Delete failed');
            }
        }
    }

    function saveRecords() {
        loadSchedule();
        alert('Refreshed from server');
    }

    function exportToCSV() {
        if (scheduleRecords.length === 0) {
            alert('No data to export!');
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Programme Name,Type,Date From,Date To,Notes\n";

        scheduleRecords.forEach(function (rowArray) {
            let row = [
                `"${rowArray.programmeName.replace(/"/g, '""')}"`,
                `"${(rowArray.type || rowArray.transmission || '').replace(/"/g, '""')}"`,
                rowArray.dateFrom,
                rowArray.dateTo,
                `"${(rowArray.notes || '').replace(/"/g, '""')}"`
            ].join(",");
            csvContent += row + "\n";
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "schedule_data.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        alert('Data exported to CSV!');
    }

    // Exposed to global scope
    window.startEdit = function (index) {
        const record = scheduleRecords[index];
        programmeNameInput.value = record.programmeName;
        typeInput.value = record.type || record.transmission;
        dateFromInput.value = record.dateFrom;
        dateToInput.value = record.dateTo;
        notesInput.value = record.notes || '';

        editIndexInput.value = index;

        btnAdd.classList.add('hidden');
        btnUpdate.classList.remove('hidden');

        form.scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteRecord = deleteRecord;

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
        return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }

    // --- Listener Setup ---
    btnAdd.addEventListener('click', (e) => { e.preventDefault(); addRecord(); });
    btnUpdate.addEventListener('click', (e) => { e.preventDefault(); updateRecord(); });
    btnSave.addEventListener('click', (e) => { e.preventDefault(); saveRecords(); });
    btnPrint.addEventListener('click', (e) => { e.preventDefault(); window.print(); });
    btnExport.addEventListener('click', (e) => { e.preventDefault(); exportToCSV(); });
    btnReset.addEventListener('click', (e) => { e.preventDefault(); resetForm(); });

    loadSchedule();
});
