#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
unset VAULT_REPORTS VAULT_PROFILE VAULT_MODE
exec python3 Tools/benchmark/phase6.py "$@"
