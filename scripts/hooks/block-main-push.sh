#!/bin/sh
# pre-push guard (stdin lines: <local-ref> <local-sha> <remote-ref> <remote-sha>):
#   1. Block pushes to protected branches (main/master/develop/release/*).
#   2. Block force pushes to protected branches (non-fast-forward updates).
#   3. Verify pushed branch names match ^(feat|fix|chore|docs|refactor|test|hotfix)/[a-z0-9._-]+$
# Emergency bypass: ALLOW_MAIN_COMMIT=1 git push …
fail=0

while read -r local_ref local_sha remote_ref remote_sha; do
  [ -n "$remote_ref" ] || continue

  case "$remote_ref" in
    refs/heads/main|refs/heads/master|refs/heads/develop|refs/heads/release/*)
      if [ "$ALLOW_MAIN_COMMIT" = "1" ]; then
        echo "⚠ ALLOW_MAIN_COMMIT=1 — bypassing push guard for $remote_ref"
        continue
      fi
      echo "✖ Push to protected branch $remote_ref is blocked." >&2
      echo "  Push a feature branch and open a PR instead." >&2
      echo "  Emergency bypass: ALLOW_MAIN_COMMIT=1 git push …" >&2
      fail=1
      continue
      ;;
  esac

  branch=${remote_ref#refs/heads/}
  if ! echo "$branch" | grep -qE '^(feat|fix|chore|docs|refactor|test|hotfix)/[a-z0-9._-]+$'; then
    echo "✖ Branch name '$branch' doesn't match feat|fix|chore|docs|refactor|test|hotfix/<kebab-case>" >&2
    fail=1
  fi

  # Force-push detection: existing remote ref being replaced non-fast-forward.
  if [ "$remote_sha" != "0000000000000000000000000000000000000000" ] &&
     [ "$local_sha" != "0000000000000000000000000000000000000000" ] &&
     ! git merge-base --is-ancestor "$remote_sha" "$local_sha" 2>/dev/null; then
    echo "✖ Force push to '$branch' detected (remote commits would be lost)." >&2
    echo "  If this is really intended: git push --force-with-lease + ALLOW_MAIN_COMMIT=1" >&2
    fail=1
  fi
done

exit $fail
