package com.medreminder.service;

import com.medreminder.model.Medicine;
import com.medreminder.model.MedicineLog;
import com.medreminder.model.NotificationLog;
import com.medreminder.model.User;
import com.medreminder.repository.MedicineLogRepository;
import com.medreminder.repository.MedicineRepository;
import com.medreminder.repository.NotificationLogRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

@Service
public class SmsNotificationService {

    private final MedicineRepository medicineRepository;
    private final MedicineLogRepository medicineLogRepository;
    private final NotificationLogRepository notificationLogRepository;
    private final HttpClient httpClient = HttpClient.newHttpClient();

    @Value("${twilio.account-sid:}")
    private String twilioAccountSid;

    @Value("${twilio.auth-token:}")
    private String twilioAuthToken;

    @Value("${twilio.from-number:}")
    private String twilioFromNumber;

    public SmsNotificationService(
            MedicineRepository medicineRepository,
            MedicineLogRepository medicineLogRepository,
            NotificationLogRepository notificationLogRepository) {
        this.medicineRepository = medicineRepository;
        this.medicineLogRepository = medicineLogRepository;
        this.notificationLogRepository = notificationLogRepository;
    }

    /**
     * Checks every minute at :00 seconds for medicines due at the current minute
     * and dispatches SMS (when Twilio is configured) or logs the scheduled alert.
     */
    @Scheduled(cron = "0 * * * * *")
    @Transactional
    public void sendDueMedicineReminders() {
        LocalDate today = LocalDate.now();
        String currentHHmm = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"));
        List<Medicine> allMedicines = medicineRepository.findAll();

        for (Medicine med : allMedicines) {
            if (today.isBefore(med.getStartDate()) || today.isAfter(med.getEndDate())) {
                continue;
            }
            String medHHmm = med.getTime().format(DateTimeFormatter.ofPattern("HH:mm"));
            if (!medHHmm.equals(currentHHmm)) {
                continue;
            }
            if (notificationLogRepository.existsByMedicineIdAndScheduledDateAndScheduledTime(med.getId(), today, medHHmm)) {
                continue;
            }

            Optional<MedicineLog> todayLog = medicineLogRepository.findByMedicineIdAndDate(med.getId(), today);
            if (todayLog.isPresent() && todayLog.get().getStatus() == MedicineLog.Status.TAKEN) {
                continue;
            }

            User patient = med.getUser();
            String phone = patient != null ? patient.getPhone() : null;
            String body = String.format(
                    "MedTracker Reminder: Time to take %s (%s, %s) scheduled at %s.",
                    med.getName(),
                    med.getDosage() != null ? med.getDosage() : "prescribed dose",
                    med.getInstructions() != null ? med.getInstructions() : "as directed",
                    medHHmm
            );

            String status = dispatchSmsIfConfigured(phone, body);

            NotificationLog log = new NotificationLog();
            log.setUserId(patient.getId());
            log.setMedicineId(med.getId());
            log.setPhone(phone);
            log.setMedicineName(med.getName());
            log.setMessage(body);
            log.setScheduledDate(today);
            log.setScheduledTime(medHHmm);
            log.setStatus(status);
            notificationLogRepository.save(log);
        }
    }

    private String normalizePhone(String rawPhone) {
        if (rawPhone == null) return "";
        String cleaned = rawPhone.replaceAll("[\\s()-]", "");
        if (cleaned.matches("\\d{10}")) {
            return "+91" + cleaned;
        }
        return cleaned;
    }

    private String dispatchSmsIfConfigured(String toPhone, String messageBody) {
        String normalizedTo = normalizePhone(toPhone);
        if (normalizedTo.isBlank()) {
            return "NO_PHONE_NUMBER";
        }
        if (twilioAccountSid.isBlank() || twilioAuthToken.isBlank() || twilioFromNumber.isBlank()) {
            return "PENDING_SMS_GATEWAY";
        }

        try {
            String fromValue = twilioFromNumber.trim();
            String toValue = fromValue.startsWith("whatsapp:") ? "whatsapp:" + normalizedTo : normalizedTo;

            String form = "To=" + URLEncoder.encode(toValue, StandardCharsets.UTF_8)
                    + "&From=" + URLEncoder.encode(fromValue, StandardCharsets.UTF_8)
                    + "&Body=" + URLEncoder.encode(messageBody, StandardCharsets.UTF_8);

            String credentials = Base64.getEncoder()
                    .encodeToString((twilioAccountSid + ":" + twilioAuthToken).getBytes(StandardCharsets.UTF_8));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + twilioAccountSid + "/Messages.json"))
                    .header("Authorization", "Basic " + credentials)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return fromValue.startsWith("whatsapp:") ? "SENT_WHATSAPP" : "SENT_SMS";
            }
            System.err.println("Twilio send failed (" + response.statusCode() + "): " + response.body());
            return "FAILED_SMS";
        } catch (Exception e) {
            System.err.println("Twilio exception: " + e.getMessage());
            return "FAILED_SMS";
        }
    }
}
