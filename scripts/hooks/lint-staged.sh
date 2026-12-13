#!/bin/sh
# pre-commit: run ESLint on staged app files, routed to the workspace that
# owns them. Only `web` has an ESLint config today; mobile/shared are
# type-checked instead (see lefthook.yml).
staged=$(git diff --cached --name-only --diff-filter=ACMR | grep -E '\.(ts|tsx|js|jsx|mjs|cjs)$' || true)
[ -z "$staged" ] && exit 0

web_files=$(echo "$staged" | grep '^web/' | sed 's|^web/||' || true)
if [ -n "$web_files" ]; then
  # shellcheck disable=SC2086
  (cd web && npx eslint --no-warn-ignored $web_files) || exit 1
fi

# Files outside a lint-configured workspace (scripts/, packages/) are not
# linted here — covered by typecheck/review.
exit 0
