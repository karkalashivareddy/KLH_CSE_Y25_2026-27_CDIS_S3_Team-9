package com.cloudresilience.modules.identity.api;

import com.cloudresilience.modules.identity.application.CustomerAccountService;
import com.cloudresilience.modules.identity.application.CustomerAccountService.SavedAddress;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.orders.api.ShippingAddress;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/account")
@PreAuthorize("hasRole('CUSTOMER')")
public class CustomerAccountController {
    private final CustomerAccountService accounts;

    public CustomerAccountController(CustomerAccountService accounts) { this.accounts = accounts; }

    @PatchMapping("/profile")
    public UserResponse rename(@AuthenticationPrincipal UserPrincipal principal, @Valid @RequestBody ProfileInput input) {
        return accounts.rename(principal, input.firstName(), input.lastName());
    }

    @GetMapping("/addresses")
    public List<SavedAddress> addresses(@AuthenticationPrincipal UserPrincipal principal) {
        return accounts.addresses(principal.id());
    }

    @PostMapping("/addresses")
    public List<SavedAddress> create(@AuthenticationPrincipal UserPrincipal principal, @Valid @RequestBody AddressInput input) {
        return accounts.saveAddress(principal.id(), null, input.label(), input.shipping(), Boolean.TRUE.equals(input.makeDefault()));
    }

    @PutMapping("/addresses/{id}")
    public List<SavedAddress> update(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID id,
            @Valid @RequestBody AddressInput input) {
        return accounts.saveAddress(principal.id(), id, input.label(), input.shipping(), Boolean.TRUE.equals(input.makeDefault()));
    }

    @DeleteMapping("/addresses/{id}")
    public List<SavedAddress> remove(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID id) {
        return accounts.removeAddress(principal.id(), id);
    }

    @PostMapping("/addresses/{id}/default")
    public List<SavedAddress> makeDefault(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID id) {
        return accounts.makeDefault(principal.id(), id);
    }

    public record ProfileInput(@NotBlank @Size(max = 80) String firstName, @NotBlank @Size(max = 80) String lastName) {}
    public record AddressInput(@NotBlank @Size(max = 60) String label, @NotNull @Valid ShippingAddress shipping, Boolean makeDefault) {}
}
