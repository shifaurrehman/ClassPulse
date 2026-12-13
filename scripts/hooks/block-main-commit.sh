#!/bin/sh
# pre-commit guard: no direct commits to protected branches.
# Escape hatch (emergencies only): ALLOW_MAIN_COMMIT=1 git commit ...
branch=$(git rev-parse --abbrev-ref HEAD)

case "$branch" in
  main|master|develop|release/*)
    if [ "$ALLOW_MAIN_COMMIT" = "1" ]; then
      echo "⚠ ALLOW_MAIN_COMMIT=1 — bypassing protected-branch guard on '$branch'"
      exit 0
    fi
    echo "✖ Direct commits to '$branch' are blocked." >&2
    echo "  Create a feature branch instead:" >&2
    echo "    git checkout -b feat/your-change   # or fix/, chore/, docs/, …" >&2
    echo "  Emergency bypass: ALLOW_MAIN_COMMIT=1 git commit …" >&2
    exit 1
    ;;
esac
