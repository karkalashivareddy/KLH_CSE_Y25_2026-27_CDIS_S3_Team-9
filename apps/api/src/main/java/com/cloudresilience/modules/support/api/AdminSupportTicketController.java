package com.cloudresilience.modules.support.api;

import com.cloudresilience.modules.support.application.SupportTicketService;
import com.cloudresilience.modules.support.application.SupportTicketService.SupportPage;
import com.cloudresilience.modules.support.application.SupportTicketService.Ticket;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/support/tickets")
@PreAuthorize("hasRole('ADMIN')")
public class AdminSupportTicketController {
    public enum TicketStatus { IN_PROGRESS, RESOLVED }
    public record StatusRequest(@NotNull TicketStatus status) {}

    private final SupportTicketService tickets;

    public AdminSupportTicketController(SupportTicketService tickets) { this.tickets = tickets; }

    @GetMapping
    public SupportPage<Ticket> list(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) SupportTicketService.TicketStatus status) {
        return tickets.adminTickets(page, size, status);
    }

    @PatchMapping("/{ticketId}/status")
    public Ticket updateStatus(@PathVariable UUID ticketId, @Valid @RequestBody StatusRequest request) {
        return tickets.transition(ticketId, SupportTicketService.TicketStatus.valueOf(request.status().name()));
    }
}
