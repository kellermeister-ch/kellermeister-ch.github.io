# Spec Delta

## ADDED Requirements

### Requirement: Send the configured API key with the conversion request

When an API key for the conversion service is configured on the device, the conversion request SHALL carry it unchanged as the HTTP request header `X-API-Key`. When no key is configured (absent or empty), the request MUST NOT carry an `X-API-Key` header and SHALL otherwise be unchanged. The key MUST NOT be sent in the URL or the JSON body. The key in effect is the one configured at the time the request is sent.

#### Scenario: A configured key is sent as a header
- **WHEN** an API key `abc123` is configured and the user sends photos for conversion
- **THEN** the POST to the conversion endpoint carries the header `X-API-Key: abc123`
- **AND** the JSON body contains the same fields it would without a key

#### Scenario: No key configured
- **WHEN** no API key is configured and the user sends photos for conversion
- **THEN** the POST carries no `X-API-Key` header

#### Scenario: A cleared key is no longer sent
- **WHEN** an API key was configured and the user has since cleared it, and then sends photos for conversion
- **THEN** the POST carries no `X-API-Key` header

#### Scenario: A changed key takes effect without a reload
- **WHEN** the user changes the API key on the profile page and then, without reloading the app, sends photos for conversion
- **THEN** the POST carries the new key in `X-API-Key`

#### Scenario: Rejected key is reported as a failure
- **WHEN** the conversion service rejects the request because the key is missing or wrong (e.g. status 401 or 403)
- **THEN** the user is shown a failure and no ingestion occurs, as for any other non-success status

#### Scenario: The mocked service ignores the key
- **WHEN** the conversion endpoint is configured as `MOCKED` and an API key is configured
- **THEN** the fixed built-in order is returned and no network request is made
