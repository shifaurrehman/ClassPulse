#!/bin/sh
# pre-commit guard: block leftover debug code and merge-conflict markers.
# Receives staged file paths as arguments from lefthook {staged_files}.
fail=0
for file in "$@"; do
  [ -f "$file" ] || continue

  # The hook scripts themselves contain the marker patterns by definition.
  case "$file" in
    scripts/hooks/*) continue ;;
  esac

  case "$file" in
    *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs)
      if grep -nE 'console\.log\(|debugger\b' "$file" 2>/dev/null; then
        echo "✖ Debug code found in $file (console.log / debugger) — remove before committing" >&2
        fail=1
      fi
      ;;
  esac

  # Merge-conflict markers and explicit removal markers — any text file
  if grep -nE '^(<{7}|>{7})( |$)' "$file" 2>/dev/null; then
    echo "✖ Unresolved merge-conflict markers in $file" >&2
    fail=1
  fi
  if grep -nE 'TODO-REMOVE|binding\.pry' "$file" 2>/dev/null; then
    echo "✖ Leftover marker in $file (TODO-REMOVE / binding.pry)" >&2
    fail=1
  fi
done
exit $fail
