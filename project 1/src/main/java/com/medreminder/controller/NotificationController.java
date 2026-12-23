package com.medreminder.controller;

import com.medreminder.model.NotificationLog;
import com.medreminder.repository.NotificationLogRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationLogRepository notificationLogRepository;

    public NotificationController(NotificationLogRepository notificationLogRepository) {
        this.notificationLogRepository = notificationLogRepository;
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<NotificationLog>> getUserNotifications(@PathVariable Long userId) {
        return ResponseEntity.ok(notificationLogRepository.findByUserIdOrderBySentAtDesc(userId));
    }
}
