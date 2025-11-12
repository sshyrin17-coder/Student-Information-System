// IndexedDB utilities
const DB_NAME = 'StudentDB';
const DB_VERSION = 1;
const STORE_NAME = 'students';

let db = null;
let students = [];
let sortDirection = { id: 1, name: 1 };  // 1: ascending, -1: descending

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject('Database failed to open');
        request.onsuccess = () => {
            db = request.result;
            resolve();
        };
        request.onupgradeneeded = (e) => {
            db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'studentId' });
            }
        };
    });
}

function getAllStudents() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_NAME], 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject('Failed to retrieve records');
    });
}

function addStudent(student) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.add(student);
        request.onsuccess = () => resolve();
        request.onerror = () => reject('Student ID must be unique.');
    });
}

function updateStudent(student) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(student);
        request.onsuccess = () => resolve();
        request.onerror = () => reject('Failed to update student.');
    });
}

function deleteStudent(studentId) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(studentId);
        request.onsuccess = () => resolve();
        request.onerror = () => reject('Failed to delete student.');
    });
}

// DOM Elements
const studentForm = document.getElementById('studentForm');
const fullNameInput = document.getElementById('fullName');
const studentIdInput = document.getElementById('studentId');
const courseInput = document.getElementById('course');
const yearLevelInput = document.getElementById('yearLevel');
const emailInput = document.getElementById('email');
const submitBtn = document.getElementById('submitBtn');
const editModeInput = document.getElementById('editMode');
const searchBar = document.getElementById('searchBar');
const sortByIdBtn = document.getElementById('sortById');
const sortByNameBtn = document.getElementById('sortByName');
const tableBody = document.querySelector('#studentTable tbody');

// Utility Functions
function validateEmail(email) {
    // Simple regex for email validation
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function clearForm() {
    studentForm.reset();
    editModeInput.value = '';
    studentIdInput.disabled = false;
    submitBtn.textContent = "Add Student";
}

function showAlert(msg) {
    alert(msg);
}

function renderTable(filtered = null) {
    let records = filtered !== null ? filtered : students;
    tableBody.innerHTML = '';
    if (records.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#888">No records found.</td></tr>`;
        return;
    }
    records.forEach(student => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${student.fullName}</td>
            <td>${student.studentId}</td>
            <td>${student.course}</td>
            <td>${student.yearLevel}</td>
            <td>${student.email}</td>
            <td>
                <button class="action-btn edit-btn" data-id="${student.studentId}">Edit</button>
                <button class="action-btn delete-btn" data-id="${student.studentId}">Delete</button>
            </td>`;
        tableBody.appendChild(tr);
    });
}

function filterStudents(query) {
    query = query.trim().toLowerCase();
    if (!query) return students;
    return students.filter(s => 
        s.studentId.toLowerCase().includes(query) ||
        s.course.toLowerCase().includes(query) ||
        String(s.yearLevel).includes(query)
    );
}

function sortStudents(by) {
    let dir = sortDirection[by];
    students.sort((a, b) => {
        if (by === 'id') {
            if (a.studentId < b.studentId) return -1 * dir;
            if (a.studentId > b.studentId) return 1 * dir;
            return 0;
        } else if (by === 'name') {
            if (a.fullName.toLowerCase() < b.fullName.toLowerCase()) return -1 * dir;
            if (a.fullName.toLowerCase() > b.fullName.toLowerCase()) return 1 * dir;
            return 0;
        }
    });
    sortDirection[by] *= -1;
    renderTable();
}

// Event Handlers
studentForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    const fullName = fullNameInput.value.trim();
    const studentId = studentIdInput.value.trim();
    const course = courseInput.value.trim();
    const yearLevel = yearLevelInput.value.trim();
    const email = emailInput.value.trim();

    // Validation
    if (!fullName || !studentId || !course || !yearLevel || !email) {
        showAlert("All fields are required.");
        return;
    }
    if (!validateEmail(email)) {
        showAlert("Please enter a valid email address.");
        return;
    }
    if (isNaN(yearLevel) || yearLevel < 1) {
        showAlert("Year Level must be a valid number (>=1).");
        return;
    }

    const editingId = editModeInput.value;
    if (editingId) {
        // Update mode
        if (editingId !== studentId) {
            // Student ID cannot be changed (for simplicity)
            showAlert("Student ID cannot be changed.");
            return;
        }
        const updatedStudent = { fullName, studentId, course, yearLevel, email };
        if (!confirm("Are you sure you want to update this student record?")) return;
        try {
            await updateStudent(updatedStudent);
            await refreshStudents();
            clearForm();
        } catch (err) {
            showAlert(err);
        }
    } else {
        // Add mode
        if (students.some(s => s.studentId === studentId)) {
            showAlert("Student ID must be unique.");
            return;
        }
        const newStudent = { fullName, studentId, course, yearLevel, email };
        try {
            await addStudent(newStudent);
            await refreshStudents();
            clearForm();
        } catch (err) {
            showAlert(err);
        }
    }
});

tableBody.addEventListener('click', async function(e) {
    if (e.target.classList.contains('edit-btn')) {
        const id = e.target.getAttribute('data-id');
        const student = students.find(s => s.studentId === id);
        if (student) {
            fullNameInput.value = student.fullName;
            studentIdInput.value = student.studentId;
            courseInput.value = student.course;
            yearLevelInput.value = student.yearLevel;
            emailInput.value = student.email;
            editModeInput.value = student.studentId;
            studentIdInput.disabled = true;
            submitBtn.textContent = "Update Student";
        }
    } else if (e.target.classList.contains('delete-btn')) {
        const id = e.target.getAttribute('data-id');
        if (confirm("Are you sure you want to delete this student record?")) {
            try {
                await deleteStudent(id);
                await refreshStudents();
                clearForm();
            } catch (err) {
                showAlert(err);
            }
        }
    }
});

searchBar.addEventListener('input', function() {
    const query = searchBar.value;
    const filtered = filterStudents(query);
    renderTable(filtered);
});

sortByIdBtn.addEventListener('click', function() {
    sortStudents('id');
});
sortByNameBtn.addEventListener('click', function() {
    sortStudents('name');
});

async function refreshStudents() {
    students = await getAllStudents();
    renderTable();
}

// On page load
window.onload = async function() {
    await openDB();
    await refreshStudents();
};