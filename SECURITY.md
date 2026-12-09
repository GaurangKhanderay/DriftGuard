# Security Policy

## Security Guarantees

Driftguard is designed as an offline-first, deterministic static analyzer:
- **No command execution**: Driftguard never executes repository scripts, build tools, or commands from Markdown files.
- **No network calls**: Driftguard does not transmit repository contents or call external APIs.
- **Path traversal protection**: Discovered files and relative links are constrained to the repository root.
- **GitHub annotation escaping**: Workflow command values are escaped to prevent workflow-command injection.

## Reporting a Vulnerability

Please report security vulnerabilities by opening a private security advisory on GitHub.
