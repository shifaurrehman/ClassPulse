#!/bin/sh
# pre-commit guard: block large files (>1MB) and junk paths from being staged.
fail=0
for file in $(git diff --cached --name-only); do
  case "$file" in
    .DS_Store|*/.DS_Store|node_modules/*|*/node_modules/*|.next/*|*/.next/*|dist/*|*/dist/*|build/*|*/build/*|coverage/*|*/coverage/*|*.log)
      echo "✖ Junk path staged: $file (OS/build artifact — unstage it)" >&2
      fail=1
      continue
      ;;
  esac
  # Size of the staged blob (what would actually be committed)
  sha=$(git rev-parse -- ":$file" 2>/dev/null) || continue
  size=$(git cat-file -s "$sha" 2>/dev/null) || continue
  if [ "$size" -gt 1048576 ]; then
    echo "✖ File too large (>1MB): $file ($((size / 1024))KB) — use Git LFS or remove it" >&2
    fail=1
  fi
done
exit $fail
