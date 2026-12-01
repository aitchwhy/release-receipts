# Release Receipts: Atlassian Forge app for Codegeist 2026 (HANK-308)

# Hank's one terminal step: log the Forge CLI in with the API token on the clipboard
forge-login:
    @bash scripts/hank-forge-login.sh

# Forge CLI on Node 24 (the CLI supports 22.x or 24.x)
forge *ARGS:
    @FORGE_DISABLE_ANALYTICS=1 fnm exec --using=24 npx forge {{ ARGS }}
