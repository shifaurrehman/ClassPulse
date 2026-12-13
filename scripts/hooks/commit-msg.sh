#!/bin/sh
# commit-msg guard: Conventional Commits, subject ≤ 72 chars.
# Accepts: feat(web): add sidebar   |   fix: correct login redirect
# Rejects: "update stuff", over-long subjects, missing type.
# $1 = path to the commit message file (provided by the hook).
msg_file="${1:-.git/COMMIT_EDITMSG}"
[ -f "$msg_file" ] || exit 1

subject=$(head -n 1 "$msg_file")

# Empty subject means git itself will reject — let it produce its own error.
[ -z "$subject" ] && exit 0

pattern='^(feat|fix|chore|docs|refactor|test|perf|ci|build|revert)(\([a-zA-Z0-9._ /-]+\))?!?: .+'

if ! echo "$subject" | grep -qE "$pattern"; then
  echo "✖ Commit message must follow Conventional Commits:" >&2
  echo "    <type>(<optional scope>): <subject>" >&2
  echo "  Types: feat fix chore docs refactor test perf ci build revert" >&2
  echo "  Examples: 'feat(web): add reports export'  |  'fix: correct timezone drift'" >&2
  echo "  Your subject: $subject" >&2
  exit 1
fi

if [ "${#subject}" -gt 72 ]; then
  echo "✖ Commit subject is ${#subject} chars (max 72):" >&2
  echo "    $subject" >&2
  exit 1
fi
