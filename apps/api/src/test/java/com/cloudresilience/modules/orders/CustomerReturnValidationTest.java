package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.cloudresilience.modules.events.application.AdminAuditService;
import com.cloudresilience.modules.events.application.OutboxWriter;
import com.cloudresilience.modules.orders.application.CustomerReturnService;
import com.cloudresilience.modules.orders.application.CustomerReturnService.RequestedLine;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

class CustomerReturnValidationTest {
    @Test
    void rejectsNullLineAsBadRequestBeforeDatabaseAccess() {
        var service = new CustomerReturnService(mock(JdbcTemplate.class), mock(OutboxWriter.class), mock(AdminAuditService.class));

        assertThatThrownBy(() -> service.request(UUID.randomUUID(), UUID.randomUUID(), "return-key", "reason", java.util.Arrays.asList((RequestedLine) null)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> org.assertj.core.api.Assertions.assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
