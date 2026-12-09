# GitHub Action

```yaml
name: Driftguard
on: [push, pull_request]

permissions:
  contents: read

jobs:
  driftguard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: ./packages/action
        with:
          fail-on: error
```
