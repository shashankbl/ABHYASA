#!/usr/bin/env bash
# Lists the notes that hold ```agent blocks (the owner's instructions to an AI
# code editor; see CLAUDE.md "AI prompts in notes"), one path per line.
# Shared by the "Agent instructions" workflow and Vercel's ignored-build step,
# so both agree on whether a commit still has instructions to act on.
grep -rlE '^\s*```agent' content/ --include='*.mdx' --include='*.md' --include='*.ipynb' || true
