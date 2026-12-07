package com.cloudresilience.modules.catalog.api;

import com.cloudresilience.modules.catalog.application.ProductCollectionService;
import com.cloudresilience.modules.catalog.application.ProductCollectionService.CollectionDetail;
import com.cloudresilience.modules.catalog.application.ProductCollectionService.CollectionInput;
import com.cloudresilience.modules.catalog.application.ProductCollectionService.CollectionSummary;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ProductCollectionController {
    public record CollectionRequest(
            @NotBlank @Size(max = 120) @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") String slug,
            @NotBlank @Size(max = 160) String title,
            @NotBlank @Size(max = 800) String description,
            boolean active,
            @Min(0) int displayOrder,
            @Size(max = 100) List<@NotNull UUID> productIds) {
        CollectionInput toInput() { return new CollectionInput(slug, title, description, active, displayOrder, productIds); }
    }

    private final ProductCollectionService collections;

    public ProductCollectionController(ProductCollectionService collections) { this.collections = collections; }

    @GetMapping("/collections")
    public List<CollectionSummary> publicCollections() { return collections.publicCollections(); }

    @GetMapping("/collections/{slug}")
    public CollectionDetail publicCollection(@PathVariable @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") String slug) {
        return collections.publicCollection(slug);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/collections")
    public List<CollectionSummary> adminCollections() { return collections.adminCollections(); }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/collections")
    @ResponseStatus(HttpStatus.CREATED)
    public CollectionDetail create(@Valid @RequestBody CollectionRequest request) { return collections.create(request.toInput()); }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/collections/{id}")
    public CollectionDetail update(@PathVariable UUID id, @Valid @RequestBody CollectionRequest request) {
        return collections.update(id, request.toInput());
    }
}
