package com.cloudresilience.modules.orders.api;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.orders.application.FulfillmentService;
import com.cloudresilience.modules.orders.application.FulfillmentService.Shipment;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class FulfillmentController {
    public record EventRequest(@NotNull UUID eventKey,
            @NotBlank @Pattern(regexp = "PICKED|PACKED|IN_TRANSIT|DELIVERED|EXCEPTION") String state,
            @NotBlank @Size(max = 240) String description, @Size(max = 120) String location) {}

    private final FulfillmentService fulfillment;
    public FulfillmentController(FulfillmentService fulfillment) { this.fulfillment = fulfillment; }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/orders/{orderId}/fulfillment")
    @ResponseStatus(HttpStatus.CREATED)
    public Shipment start(@AuthenticationPrincipal UserPrincipal admin, @PathVariable UUID orderId) {
        return fulfillment.start(admin.id(), orderId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/orders/{orderId}/fulfillment")
    public Shipment adminView(@PathVariable UUID orderId) { return fulfillment.forAdmin(orderId); }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/orders/{orderId}/fulfillment/events")
    public Shipment append(@AuthenticationPrincipal UserPrincipal admin, @PathVariable UUID orderId,
            @Valid @RequestBody EventRequest request) {
        return fulfillment.append(admin.id(), orderId, request.eventKey(), request.state(), request.description(), request.location());
    }

    @PreAuthorize("hasRole('CUSTOMER')")
    @GetMapping("/orders/{orderId}/tracking")
    public Shipment customerTracking(@AuthenticationPrincipal UserPrincipal customer, @PathVariable UUID orderId) {
        return fulfillment.forCustomer(customer.id(), orderId);
    }
}
