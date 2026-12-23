// notifications.js - Accurate Scheduled Alarms, Voice Alerts, and Missed Dose Tracking

let notifiedMedicines = new Set();
let snoozedMedicines = new Map();

function requestNotificationPermission() {
    if (!("Notification" in window)) {
        console.log("This browser does not support desktop notification");
    } else if (Notification.permission !== "denied" && Notification.permission !== "granted") {
        Notification.requestPermission();
    }
}

function getLocalDateStr(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function normalizeTimeHHMM(timeStr) {
    if (!timeStr) return '';
    const parts = timeStr.split(':');
    const hh = String(parseInt(parts[0], 10)).padStart(2, '0');
    const mm = String(parseInt(parts[1] || '0', 10)).padStart(2, '0');
    return `${hh}:${mm}`;
}

function toMinutesOfDay(hhmm) {
    const [hh, mm] = hhmm.split(':').map(n => parseInt(n, 10));
    return (hh * 60) + mm;
}

// Helper to make the browser speak
function speak(text) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.95;
        utterance.pitch = 1.05;
        window.speechSynthesis.speak(utterance);
    }
}

// Web Audio API fallback chime when browser blocks or external audio fails
function playFallbackBeep() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        const playPulse = () => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(0.18, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.45);
        };
        playPulse();
        const intervalId = setInterval(playPulse, 1200);
        return () => {
            clearInterval(intervalId);
            ctx.close().catch(() => {});
        };
    } catch (e) {
        return null;
    }
}

async function checkReminders() {
    const user = getUser();
    if (!user) return;

    try {
        const res = await fetch(`/api/medicines/user/${user.id}`);
        if (!res.ok) return;
        const medicines = await res.json();

        // Auto-refresh the dashboard grid if the doctor added/changed medicines
        const newHash = JSON.stringify(medicines);
        if (window.currentMedicinesHash && window.currentMedicinesHash !== newHash) {
            if (typeof loadMedicines === 'function') loadMedicines();
        }
        window.currentMedicinesHash = newHash;

        const now = new Date();
        const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const currentMinutes = toMinutesOfDay(currentHHMM);
        const todayStr = getLocalDateStr(now);

        medicines.forEach(med => {
            const medTimeFormatted = normalizeTimeHHMM(med.time);
            if (!medTimeFormatted) return;

            const uniqueId = `${med.id}-${todayStr}-${medTimeFormatted}`;

            // 1. Check Snoozed items
            if (snoozedMedicines.has(uniqueId)) {
                if (now.getTime() >= snoozedMedicines.get(uniqueId)) {
                    snoozedMedicines.delete(uniqueId);
                    triggerNotification(med, uniqueId, true, false);
                }
                return;
            }

            // 2. Active date range & exact scheduled minute / missed-dose check
            if (todayStr >= med.startDate && todayStr <= med.endDate) {
                const medMinutes = toMinutesOfDay(medTimeFormatted);
                const diffMinutes = currentMinutes - medMinutes;

                if (diffMinutes >= 0 && !notifiedMedicines.has(uniqueId)) {
                    notifiedMedicines.add(uniqueId);

                    fetch(`/api/logs/medicine/${med.id}`)
                        .then(r => r.ok ? r.json() : [])
                        .then(logs => {
                            const takenToday = logs.some(l => l.date === todayStr && l.status === 'TAKEN');
                            if (!takenToday) {
                                // Only mark as missed warning if more than 10 minutes past scheduled time
                                const isMissedWarning = diffMinutes > 10;
                                triggerNotification(med, uniqueId, false, isMissedWarning);
                            }
                        })
                        .catch(err => console.error(err));
                }
            }
        });
    } catch (err) {
        console.error("Reminder check failed", err);
    }
}

function triggerNotification(medicine, uniqueId, isSnooze, isMissedWarning) {
    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let title = "⏰ Medicine Reminder!";
    let voiceText = `Hello, it is ${timeString}. Time to take ${medicine.dosage} of ${medicine.name}.`;

    if (isSnooze) {
        title = "⏰ SNOOZE ALERT: Medicine Time!";
        voiceText = `Your snooze is over. It is ${timeString}. Please take ${medicine.name} right now.`;
    } else if (isMissedWarning) {
        title = "🚨 Missed Dose Reminder!";
        voiceText = `Reminder: you missed your scheduled dose of ${medicine.name}. Please take it or update your dashboard.`;
    }

    const bodyText = `Medicine: ${medicine.name}\nDosage: ${medicine.dosage}\nInstructions: ${medicine.instructions || 'N/A'}`;

    if ("Notification" in window && Notification.permission === "granted") {
        const notification = new Notification(title, {
            body: bodyText,
            icon: '/favicon.ico',
            requireInteraction: true
        });
        notification.onclick = function () {
            window.focus();
            window.location.href = '/dashboard.html';
        };
    }

    showAlarmModal(medicine, uniqueId, title, voiceText, isMissedWarning);
}

function showAlarmModal(medicine, uniqueId, title, voiceText, isMissedWarning) {
    if (document.getElementById('alarmModal_' + uniqueId)) return;

    if (!document.getElementById('alarmModalStyles')) {
        const style = document.createElement('style');
        style.id = 'alarmModalStyles';
        style.innerHTML = `
            @keyframes alarmPulse {
                0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
                70% { transform: scale(1.03); box-shadow: 0 0 0 18px rgba(239, 68, 68, 0); }
                100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
            }
        `;
        document.head.appendChild(style);
    }

    const modal = document.createElement('div');
    modal.id = 'alarmModal_' + uniqueId;
    modal.style.position = 'fixed';
    modal.style.top = '0';
    modal.style.left = '0';
    modal.style.width = '100vw';
    modal.style.height = '100vh';
    modal.style.backgroundColor = 'rgba(0,0,0,0.82)';
    modal.style.display = 'flex';
    modal.style.alignItems = 'center';
    modal.style.justifyContent = 'center';
    modal.style.zIndex = '99999';

    const accentColor = isMissedWarning ? '#D97706' : '#EF4444';
    const card = document.createElement('div');
    card.className = 'card glass';
    card.style.textAlign = 'center';
    card.style.padding = '2.25rem';
    card.style.maxWidth = '420px';
    card.style.width = '90%';
    card.style.animation = 'alarmPulse 2s infinite';
    card.style.border = `2px solid ${accentColor}`;

    card.innerHTML = `
        <h1 style="color: ${accentColor}; font-size: 3.5rem; margin-bottom: 0.75rem;">${isMissedWarning ? '🚨' : '⏰'}</h1>
        <h2 style="margin-bottom: 0.75rem; color: ${accentColor};">${title}</h2>
        <h3 style="margin-bottom: 0.4rem; font-size: 1.4rem;">${medicine.name}</h3>
        <p style="font-size: 1.1rem; margin-bottom: 0.4rem;">Dosage: <strong>${medicine.dosage || 'N/A'}</strong></p>
        <p style="margin-bottom: 1.75rem; color: var(--text-secondary);">Instructions: ${medicine.instructions || 'N/A'}</p>
        <div style="display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap;">
            <button id="btnTake_${uniqueId}" class="btn" style="width: auto; background: #10B981; color: white; border: none; padding: 0.75rem 1.35rem;">✅ Mark Taken</button>
            <button id="btnSnooze_${uniqueId}" class="btn" style="width: auto; background: #6B7280; color: white; border: none; padding: 0.75rem 1.35rem;">💤 Snooze 5m</button>
        </div>
    `;

    modal.appendChild(card);
    document.body.appendChild(modal);

    // Audio playback: custom recorded alarm -> #alertSound -> Web Audio beep fallback + speech
    let stopFallbackBeep = null;
    let customAudio = null;
    const alertSound = document.getElementById('alertSound');
    const customVoiceData = localStorage.getItem('voice_alarm_' + medicine.id);

    if (customVoiceData) {
        customAudio = new Audio(customVoiceData);
        customAudio.loop = true;
        customAudio.play().catch(() => {
            stopFallbackBeep = playFallbackBeep();
        });
    } else if (alertSound) {
        alertSound.currentTime = 0;
        alertSound.play().catch(() => {
            stopFallbackBeep = playFallbackBeep();
        });
    } else {
        stopFallbackBeep = playFallbackBeep();
    }

    speak(voiceText);

    const stopAllAudio = () => {
        if (customAudio) {
            customAudio.pause();
            customAudio.currentTime = 0;
        }
        if (alertSound) {
            alertSound.pause();
            alertSound.currentTime = 0;
        }
        if (stopFallbackBeep) {
            stopFallbackBeep();
        }
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
    };

    document.getElementById('btnTake_' + uniqueId).onclick = () => {
        stopAllAudio();
        modal.remove();
        if (typeof markTaken === 'function') {
            const btnElements = document.querySelectorAll('button');
            const medBtn = Array.from(btnElements).find(b => b.textContent.includes('Mark Taken') && b.getAttribute('onclick')?.includes(medicine.id));
            markTaken(medicine.id, medBtn);
        }
    };

    document.getElementById('btnSnooze_' + uniqueId).onclick = () => {
        stopAllAudio();
        modal.remove();
        const snoozeTime = Date.now() + (5 * 60000);
        snoozedMedicines.set(uniqueId, snoozeTime);
    };
}

// Unlock audio & request desktop notifications on first user interaction
function unlockAlertsOnGesture() {
    requestNotificationPermission();
    const alertSound = document.getElementById('alertSound');
    if (alertSound) {
        alertSound.muted = true;
        alertSound.play().then(() => {
            alertSound.pause();
            alertSound.currentTime = 0;
            alertSound.muted = false;
        }).catch(() => {
            alertSound.muted = false;
        });
    }
}
document.addEventListener('click', unlockAlertsOnGesture, { once: true });

// Check immediately and then every 1 second so alarms fire on time
document.addEventListener('DOMContentLoaded', checkReminders);
setInterval(checkReminders, 1000);

// For Testing: Trigger a popup reminder immediately
async function testPopupReminder() {
    const user = getUser();
    if (!user) return;
    try {
        const res = await fetch(`/api/medicines/user/${user.id}`);
        if (!res.ok) throw new Error("Failed to fetch medicines");
        const medicines = await res.json();

        if (medicines.length === 0) {
            alert("You have no scheduled medicines to test.");
            return;
        }

        const medToTest = medicines[0];
        triggerNotification(medToTest, "test-id-" + medToTest.id + "-" + Date.now(), false, false);
    } catch (err) {
        console.error(err);
        alert("Error testing reminder.");
    }
}
