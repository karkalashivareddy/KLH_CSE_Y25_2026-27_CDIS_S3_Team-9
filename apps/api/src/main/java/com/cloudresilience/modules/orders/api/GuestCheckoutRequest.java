package com.cloudresilience.modules.orders.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import com.cloudresilience.modules.orders.domain.DeliveryMethod;

public record GuestCheckoutRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotNull @Valid ShippingAddress shippingAddress,
        @NotNull DeliveryMethod deliveryMethod, @Size(max = 32) @Pattern(regexp = "[A-Za-z0-9_-]*") String couponCode) {
    public GuestCheckoutRequest(String email, ShippingAddress shippingAddress, DeliveryMethod deliveryMethod) {
        this(email, shippingAddress, deliveryMethod, null);
    }
    public GuestCheckoutRequest {
        email = email == null ? "" : email.strip().toLowerCase(java.util.Locale.ROOT);
    }
}
