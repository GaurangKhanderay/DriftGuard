# Limitations

- **Dynamic build tasks**: Gradle tasks registered dynamically by plugins and Maven plugin goals (`plugin:goal`) are marked `could-not-verify` rather than failing offline.
- **Shell constructs**: Complex shell lines with subshells (`$(...)`), backticks, or heredocs are skipped conservatively.
- **No LLM / semantic analysis**: Driftguard validates concrete, statically verifiable claims (paths, scripts, package managers, versions, globs, links, file sizes) and does not evaluate prose quality.
