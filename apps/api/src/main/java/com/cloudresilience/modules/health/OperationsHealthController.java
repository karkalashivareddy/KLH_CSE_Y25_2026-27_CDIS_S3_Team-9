package com.cloudresilience.modules.health;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.boot.health.actuate.endpoint.HealthDescriptor;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PreAuthorize("hasRole('ADMIN')")
public class OperationsHealthController {
    private final HealthEndpoint health;

    public OperationsHealthController(HealthEndpoint health) {
        this.health = health;
    }

    @GetMapping("/api/v1/admin/operations/health")
    public Map<String, String> dependencyStatus() {
        Map<String, String> statuses = new LinkedHashMap<>();
        for (String component : List.of("readiness", "db", "redis", "rabbit")) {
            HealthDescriptor descriptor = health.healthForPath(component);
            statuses.put(component, descriptor == null ? "UNKNOWN" : descriptor.getStatus().getCode());
        }
        return statuses;
    }
}
