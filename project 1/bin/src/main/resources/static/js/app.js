// app.js - Core Logic

const API_BASE = '/api';

// Auth functions
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const res = await fetch(`${API_BASE}/users/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (res.ok) {
            const user = await res.json();
            localStorage.setItem('user', JSON.stringify(user));
            window.location.href = '/dashboard.html';
        } else {
            alert('Invalid credentials');
        }
    } catch (err) {
        console.error(err);
        alert('Server error');
    }
});

document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    try {
        const res = await fetch(`${API_BASE}/users/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        if (res.ok) {
            alert('Registration successful! Please login.');
            toggleAuth(); // from index.html
        } else {
            const text = await res.text();
            alert(`Registration failed: ${text}`);
        }
    } catch (err) {
        console.error(err);
        alert('Server error');
    }
});

function logout() {
    localStorage.removeItem('user');
    window.location.href = '/index.html';
}

function getUser() {
    const user = localStorage.getItem('user');
    if (!user) {
        window.location.href = '/index.html';
        return null;
    }
    return JSON.parse(user);
}

// Medicine Functions
async function loadMedicines() {
    const user = getUser();
    if(!user) return;

    try {
        const res = await fetch(`${API_BASE}/medicines/user/${user.id}`);
        const medicines = await res.json();
        renderMedicines(medicines);
    } catch (err) {
        console.error('Failed to load medicines', err);
    }
}

function renderMedicines(medicines) {
    const grid = document.getElementById('medicineGrid');
    if(!grid) return;
    
    grid.innerHTML = '';
    if(medicines.length === 0) {
        grid.innerHTML = '<p>No medicines scheduled. Add one to get started!</p>';
        return;
    }

    medicines.forEach(med => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-title">${med.name}</div>
            <div class="card-details">
                <p><strong>Dosage:</strong> ${med.dosage}</p>
                <p><strong>Time:</strong> <span class="time-display">${med.time}</span></p>
                <p><strong>Duration:</strong> ${med.startDate} to ${med.endDate}</p>
            </div>
            <div class="card-actions">
                <button class="btn btn-secondary" onclick="markTaken(${med.id})" style="padding: 0.5rem; font-size: 0.8rem;">Mark Taken</button>
                <button class="btn btn-danger" onclick="deleteMedicine(${med.id})" style="padding: 0.5rem; font-size: 0.8rem;">Delete</button>
            </div>
        `;
        grid.appendChild(card);
    });
}

async function markTaken(medId) {
    try {
        const res = await fetch(`${API_BASE}/logs/${medId}/mark?status=TAKEN`, { method: 'POST' });
        if(res.ok) {
            alert('Marked as taken for today!');
        }
    } catch (err) {
        console.error(err);
    }
}

async function deleteMedicine(id) {
    if(!confirm('Are you sure?')) return;
    try {
        const res = await fetch(`${API_BASE}/medicines/${id}`, { method: 'DELETE' });
        if(res.ok) {
            loadMedicines();
        }
    } catch (err) {
        console.error(err);
    }
}
