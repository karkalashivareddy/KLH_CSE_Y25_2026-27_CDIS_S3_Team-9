package com.cloudresilience.modules.orders.domain;

/** The only supported, zero-charge demonstration delivery option. */
public enum DeliveryMethod {
    STANDARD_DEMO;

    public String snapshotEstimate() {
        return "Sample estimate: 5-7 business days; not guaranteed";
    }
}
