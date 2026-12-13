# Three Knight Storage Frontend — Automated Test Suite

## 1. Unit Tests (`tests/unit/`)
Runs natively on Node.js (`node --test`) without requiring running Backend/Frontend servers:

```bash
npm run test
# or
npm run test:unit
```

Coverage:
- `roles.test.mjs`: 5-role RBAC (`system_administrator`, `business_operations_manager`, `facility_manager`, `facility_staff`, `storage_customer`) & default route resolution.
- `notificationConstants.test.mjs`: Deep-link routing across all 5 roles, category metadata (VI/EN), and fallback guardrails.
- `shiftTimeUtils.test.mjs`: UTC wall-clock shift window formatting (no double `+7h` timezone shift), buffered Sunday overnight roster range, cross-midnight/24h intervals, and overlap detection.
- `validationAndExport.test.mjs`: CCCD 12-digit, Vietnam phone, non-negative amounts, upload MIME/size validation, and UTF-8 BOM CSV export escaping.
- `apiResponse.test.mjs`: Backend envelope unwrapping (`unwrap`, `unwrapRequired`, `toList`, `enc`).
- `guardrails.test.mjs`: Static verification of G6 (no self check-in / no PIN exposure before check-in), G3-POLICY-01 (4 independent monetary compensation fields), and G3-LEGAL-01 (Điều 6 contract clause preserved).

## 2. End-to-End Playwright Suite (`tests/e2e/`)
Requires live FE (`http://localhost:5173`) and BE (`http://localhost:51283`):

```bash
npm run test:e2e
npm run test:e2e:contrast
npm run test:e2e:items
npm run test:e2e:shifts
npm run test:e2e:billing
```

- `flows_1_to_8.e2e.mjs`: 21 API + Browser checks across Flows 1–8 and all 5 roles.
- `dark_contrast_audit.e2e.mjs`: Night Shift (`.dark`) WCAG contrast audit across Customer routes.
- `stored_items_crud.e2e.mjs`: Customer Stored Items Declare / Edit / Delete CRUD flow without PIN unlock.
- `manager_shifts_bulk.e2e.mjs`: Manager Shifts `Hủy chọn`, multi-select delete, `Xóa tất cả ca` + F5 persistence.
- `billing_and_404.e2e.mjs`: 404 NotFoundPage fallback and Billing CSV download verification.
