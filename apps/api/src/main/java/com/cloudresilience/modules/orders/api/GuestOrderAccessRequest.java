package com.cloudresilience.modules.orders.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record GuestOrderAccessRequest(
        @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String accessToken) {}
