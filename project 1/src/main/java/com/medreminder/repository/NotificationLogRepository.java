package com.medreminder.repository;

import com.medreminder.model.NotificationLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {
    List<NotificationLog> findByUserIdOrderBySentAtDesc(Long userId);
    boolean existsByMedicineIdAndScheduledDateAndScheduledTime(Long medicineId, LocalDate scheduledDate, String scheduledTime);
}
