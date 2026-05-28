# Changelog

All notable changes to this project are documented here.

## [Unreleased]

### Fixed
- GHL contact lookup in `app/api/complete/route.ts` and `app/api/enroll-complete/route.ts` was using `?phone=` which GHL's `/contacts/` endpoint rejects with HTTP 422 (`property phone should not exist`). This caused every weekly SMS via GHL to silently fail in production (the function would fall into the `if (!contact)` branch and return without sending). Switched to `?query=<digits-only>`, which is the correct documented parameter and returns the matching contact.
