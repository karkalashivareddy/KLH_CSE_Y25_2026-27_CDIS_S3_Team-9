package com.cloudresilience.modules.catalog.api;

import com.cloudresilience.modules.catalog.application.ProductVariantService;
import com.cloudresilience.modules.catalog.application.ProductVariantService.Member;
import com.cloudresilience.modules.catalog.application.ProductVariantService.VariantGroup;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ProductVariantController {
    public record VariantMemberRequest(@NotNull UUID productId,
            @NotEmpty @Size(max = 8) Map<@Pattern(regexp = "[a-z][a-z0-9_-]{0,39}") String,
                    @NotNull @Size(min = 1, max = 80) String> options) {}
    public record ConfigureRequest(@NotEmpty @Size(min = 2, max = 24) List<@Valid VariantMemberRequest> members) {}

    private final ProductVariantService variants;

    public ProductVariantController(ProductVariantService variants) { this.variants = variants; }

    @GetMapping("/products/{productId}/variants")
    public VariantGroup publicGroup(@PathVariable UUID productId) {
        return variants.getGroup(productId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/products/{groupProductId}/variants")
    public VariantGroup configure(@PathVariable UUID groupProductId, @Valid @RequestBody ConfigureRequest request) {
        List<Member> members = request.members().stream()
                .map(member -> new Member(member.productId(), member.options()))
                .toList();
        return variants.configure(groupProductId, members);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/admin/products/{groupProductId}/variants")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable UUID groupProductId) {
        variants.removeGroup(groupProductId);
    }
}
