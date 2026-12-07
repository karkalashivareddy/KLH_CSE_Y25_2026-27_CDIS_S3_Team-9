package com.cloudresilience.modules.support.api;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.support.application.SupportTicketService;
import com.cloudresilience.modules.support.application.SupportTicketService.SupportPage;
import com.cloudresilience.modules.support.application.SupportTicketService.Ticket;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/account/support/tickets")
@PreAuthorize("hasRole('CUSTOMER')")
public class SupportTicketController {
    public record CreateTicketRequest(
            @NotBlank @Size(max = 120) String subject,
            @NotBlank @Size(max = 40) String category,
            @NotBlank @Size(max = 5000) String message) {}

    private final SupportTicketService tickets;

    public SupportTicketController(SupportTicketService tickets) { this.tickets = tickets; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Ticket create(@AuthenticationPrincipal UserPrincipal customer,
            @Valid @RequestBody CreateTicketRequest request) {
        return tickets.create(customer.id(), request.subject(), request.category(), request.message());
    }

    @GetMapping
    public SupportPage<Ticket> list(@AuthenticationPrincipal UserPrincipal customer,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return tickets.customerTickets(customer.id(), page, size);
    }

    @GetMapping("/{ticketId}")
    public Ticket detail(@AuthenticationPrincipal UserPrincipal customer, @PathVariable UUID ticketId) {
        return tickets.customerTicket(customer.id(), ticketId);
    }
}
