# Local authenticated review

Keep the isolated application at `http://127.0.0.1:15180/` and the visual dashboard at `http://127.0.0.1:15182/` running. Public routes can be reviewed directly. Customer and administrator routes require an account with the appropriate existing role.

The repository does not create a default administrator. The accepted identity decision in `docs/04-architecture-decisions/ADR-015-identity-rbac.md` requires trusted administrator provisioning to use an explicitly reviewed operational procedure; test fixtures create administrator roles only inside isolated ephemeral test databases. Previous live browser helpers used authorized account credentials through `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` in the helper process environment.

## Run authenticated administrator checks

From Windows PowerShell 5.1 at the repository root, run:

```powershell
& '.\docs\release\Invoke-AuthenticatedAdminReview.ps1' -Task All
```

The helper prompts for the authorized isolated administrator email and password. The password prompt is masked. The credentials are inherited only by the Node verification process and are removed from the PowerShell process environment when the script exits. The helper accepts only a loopback HTTP review URL. It runs customer administration, category hierarchy, product-media and analytics checks serially. It does not create an account, change a role, or reset a password.

Individual checks can be selected with `-Task Customers`, `-Task Categories`, `-Task ProductMedia`, or `-Task Analytics`. To review another local port, pass `-BaseUrl http://127.0.0.1:<port>`.

To capture the protected customer and administrator screens at desktop and mobile widths, run:

```powershell
& '.\docs\release\Invoke-AuthenticatedAdminReview.ps1' -Task Screenshots
```

This prompts locally for one authorized synthetic administrator and one authorized synthetic customer. It updates this dashboard's screenshot manifest after captures finish. The downloaded invoice is rendered into a screenshot from the actual browser download; it is not saved as a separate evidence document. Use synthetic review accounts and data only because authenticated screenshots can include visible account and order details.

If no already-authorized synthetic administrator credentials are available, an owner must provision or provide an approved synthetic account through the project's reviewed operational process. Do not promote an ordinary customer or reset an existing account for this review.

## Review routes

Sign in at `http://127.0.0.1:15180/login`, then review the administrator workspaces linked from the dashboard: `/admin`, `/admin/customers`, `/admin/catalog`, `/admin/product-variants`, `/admin/product-media`, `/admin/reviews`, `/admin/orders`, `/admin/promotions`, `/admin/returns`, `/admin/analytics`, `/admin/audit`, and `/admin/support`.

Customer workspace screenshots and the complete customer-to-fulfillment lifecycle remain pending until an authorized synthetic customer and administrator session can be used. Existing screenshots do not represent those authenticated states.
