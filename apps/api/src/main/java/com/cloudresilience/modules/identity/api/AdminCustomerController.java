package com.cloudresilience.modules.identity.api;

import com.cloudresilience.modules.identity.application.AdminCustomerService;
import com.cloudresilience.modules.identity.application.AdminCustomerService.CustomerDetail;
import com.cloudresilience.modules.identity.application.AdminCustomerService.CustomerSummary;
import com.cloudresilience.modules.identity.application.AdminCustomerService.Page;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/customers")
@PreAuthorize("hasRole('ADMIN')")
public class AdminCustomerController {
    private final AdminCustomerService customers;

    public AdminCustomerController(AdminCustomerService customers) { this.customers = customers; }

    @GetMapping
    public Page<CustomerSummary> search(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size, @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(defaultValue = "ALL") String status, @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String direction) {
        return customers.search(page, size, q, status.toUpperCase(java.util.Locale.ROOT), sort, direction);
    }

    @GetMapping("/{customerId}")
    public CustomerDetail detail(@PathVariable UUID customerId) { return customers.detail(customerId); }
}
