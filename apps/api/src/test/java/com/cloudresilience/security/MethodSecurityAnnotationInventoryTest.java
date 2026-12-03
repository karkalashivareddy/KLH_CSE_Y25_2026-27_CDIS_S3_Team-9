package com.cloudresilience.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.cart.api.CartController;
import com.cloudresilience.modules.catalog.api.CatalogController;
import com.cloudresilience.modules.events.api.AdminEventController;
import com.cloudresilience.modules.events.api.NotificationController;
import com.cloudresilience.modules.identity.api.AuthController;
import com.cloudresilience.modules.identity.api.LoginRequest;
import com.cloudresilience.modules.identity.api.RegisterRequest;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.inventory.api.InventoryController;
import com.cloudresilience.modules.orders.api.AdminOrderController;
import com.cloudresilience.modules.orders.api.OrderController;
import java.lang.reflect.Method;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.web.csrf.CsrfToken;

class MethodSecurityAnnotationInventoryTest {
    private static final String ADMIN = "hasRole('ADMIN')";
    private static final String CUSTOMER = "hasRole('CUSTOMER')";

    @Test
    void enablesMethodSecurityInTheExistingSecurityConfiguration() {
        assertThat(SecurityConfiguration.class.getAnnotation(EnableMethodSecurity.class)).isNotNull();
    }

    @Test
    void adminOnlyControllersCarryAnAdminPreAuthorizeExpression() {
        assertThat(AdminEventController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo(ADMIN);
        assertThat(AdminOrderController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo(ADMIN);
        assertThat(InventoryController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo(ADMIN);
    }

    @Test
    void customerOnlyControllersCarryACustomerPreAuthorizeExpression() {
        assertThat(CartController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo(CUSTOMER);
        assertThat(OrderController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo(CUSTOMER);
        assertThat(NotificationController.class.getAnnotation(PreAuthorize.class).value()).isEqualTo(CUSTOMER);
    }

    @Test
    void mixedCatalogControllerProtectsOnlyItsAdminHandlers() throws Exception {
        assertThat(preAuthorize("adminCategories")).isEqualTo(ADMIN);
        assertThat(preAuthorize("createCategory", CatalogController.CategoryInput.class)).isEqualTo(ADMIN);
        assertThat(preAuthorize("updateCategory", UUID.class, CatalogController.CategoryInput.class)).isEqualTo(ADMIN);
        assertThat(preAuthorize("adminProducts", int.class, int.class, String.class, String.class, UUID.class, String.class, String.class)).isEqualTo(ADMIN);
        assertThat(preAuthorize("createProduct", CatalogController.ProductInput.class)).isEqualTo(ADMIN);
        assertThat(preAuthorize("updateProduct", UUID.class, CatalogController.ProductInput.class)).isEqualTo(ADMIN);
        assertThat(preAuthorize("status", UUID.class, CatalogController.StatusInput.class)).isEqualTo(ADMIN);

        assertThat(CatalogController.class.getDeclaredMethod("categories").getAnnotation(PreAuthorize.class)).isNull();
        assertThat(CatalogController.class.getDeclaredMethod("products", int.class, int.class, String.class,
                String.class, UUID.class, String.class, java.math.BigDecimal.class, java.math.BigDecimal.class, boolean.class).getAnnotation(PreAuthorize.class)).isNull();
        assertThat(CatalogController.class.getDeclaredMethod("product", UUID.class)
                .getAnnotation(PreAuthorize.class)).isNull();
        assertThat(CatalogController.class.getDeclaredMethod("availability", UUID.class)
                .getAnnotation(PreAuthorize.class)).isNull();
    }

    @Test
    void authHandlersDeclarePublicAuthenticatedAndAdminIntent() throws Exception {
        var auth = AuthController.class;

        assertThat(auth.getDeclaredMethod("csrf", CsrfToken.class).getAnnotation(PreAuthorize.class).value())
                .isEqualTo("permitAll()");
        assertThat(auth.getDeclaredMethod("register", RegisterRequest.class)
                .getAnnotation(PreAuthorize.class).value()).isEqualTo("permitAll()");
        assertThat(auth.getDeclaredMethod("login", LoginRequest.class,
                jakarta.servlet.http.HttpServletRequest.class, jakarta.servlet.http.HttpServletResponse.class)
                .getAnnotation(PreAuthorize.class).value()).isEqualTo("permitAll()");
        assertThat(auth.getDeclaredMethod("currentUser", UserPrincipal.class)
                .getAnnotation(PreAuthorize.class).value()).isEqualTo("isAuthenticated()");
        assertThat(auth.getDeclaredMethod("adminAccessCheck").getAnnotation(PreAuthorize.class).value())
                .isEqualTo(ADMIN);
    }

    private static String preAuthorize(String name, Class<?>... parameterTypes) throws NoSuchMethodException {
        Method method = CatalogController.class.getDeclaredMethod(name, parameterTypes);
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        assertThat(annotation).as("PreAuthorize on CatalogController.%s", name).isNotNull();
        return annotation.value();
    }
}
