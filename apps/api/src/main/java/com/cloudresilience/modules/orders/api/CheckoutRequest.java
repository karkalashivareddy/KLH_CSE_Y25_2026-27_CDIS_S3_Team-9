package com.cloudresilience.modules.orders.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import com.cloudresilience.modules.orders.domain.DeliveryMethod;
import java.util.List;
import java.util.UUID;

public record CheckoutRequest(@NotEmpty @Size(max = 100) List<@NotNull @Valid Line> items,
        @NotNull @Valid ShippingAddress shippingAddress, @NotNull DeliveryMethod deliveryMethod,
        @Size(max = 32) @Pattern(regexp = "[A-Za-z0-9_-]*") String couponCode) {

    public CheckoutRequest(List<Line> items, ShippingAddress shippingAddress, DeliveryMethod deliveryMethod) {
        this(items, shippingAddress, deliveryMethod, null);
    }

    public record Line(@NotNull UUID productId, @Min(1) @Max(9999) int quantity) {}
}
