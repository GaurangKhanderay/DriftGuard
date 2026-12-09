# Rules

See the [Rule Catalog](../README.md#rule-catalog) in the README for the full list of rules (`DG001`–`DG009`).

Every rule is deterministic, offline-first, and conservative: when a claim cannot be verified statically without executing repository commands, Driftguard marks it `could-not-verify` rather than emitting a false positive.
