#!/usr/bin/env bash
# Vercel's ignored-build step (vercel.json "ignoreCommand"): exit 0 skips the
# deployment, exit 1 builds it.
#
# A commit whose notes still hold ```agent blocks (a save from the site's
# editor with an AI prompt in it) is not deployed: the "Agent instructions"
# workflow acts on them and pushes a commit marked "Agent-Instructions:" in
# its message (even an empty one, and also when it fails), and that commit is
# deployed instead. So the site never shows a slide before its prompts are
# carried out.
cd "$(dirname "$0")/.." || exit 1
message="$(git log -1 --format=%B 2>/dev/null)
${VERCEL_GIT_COMMIT_MESSAGE:-}"
if printf '%s' "$message" | grep -q '^Agent-Instructions:'; then
  echo "Deploying: the agent workflow's commit."
  exit 1
fi
files="$(bash scripts/agent-prompts.sh)"
if [ -n "$files" ]; then
  echo "Skipping: these notes hold agent instructions; the workflow's commit will be deployed instead."
  echo "$files"
  exit 0
fi
echo "Deploying: no agent instructions."
exit 1
