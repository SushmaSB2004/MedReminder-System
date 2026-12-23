// notifications.js - Background interval checking

let notifiedMedicines = new Set();

function requestNotificationPermission() {
    if (!("Notification" in window)) {
        console.log("This browser does not support desktop notification");
    } else if (Notification.permission !== "denied" && Notification.permission !== "granted") {
        Notification.requestPermission();
    }
}

async function checkReminders() {
    const user = getUser();
    if(!user) return;

    try {
        const res = await fetch(`/api/medicines/user/${user.id}`);
        if (!res.ok) return;
        const medicines = await res.json();
        
        const now = new Date();
        const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        const todayStr = now.toISOString().split('T')[0];

        medicines.forEach(med => {
            // med.time from server is usually "HH:mm:ss"
            const medTimeFormatted = med.time.substring(0, 5); 
            
            // Check if within date range
            if (todayStr >= med.startDate && todayStr <= med.endDate) {
                if (medTimeFormatted === currentTime) {
                    const uniqueId = `${med.id}-${todayStr}-${medTimeFormatted}`;
                    
                    if (!notifiedMedicines.has(uniqueId)) {
                        triggerNotification(med);
                        notifiedMedicines.add(uniqueId);
                    }
                }
            }
        });

    } catch (err) {
        console.error("Reminder check failed", err);
    }
}

function triggerNotification(medicine) {
    if (Notification.permission === "granted") {
        const notification = new Notification("Time for Medicine!", {
            body: `It's time to take ${medicine.name} (${medicine.dosage}).`,
            icon: '/favicon.ico' // Default or fallback
        });
        
        notification.onclick = function() {
            window.focus();
            window.location.href = '/dashboard.html';
        };
    } else {
        // Fallback to alert if notifications not allowed
        alert(`Time for Medicine! Please take ${medicine.name} (${medicine.dosage}).`);
    }
}

// Check every 30 seconds
setInterval(checkReminders, 30000);
