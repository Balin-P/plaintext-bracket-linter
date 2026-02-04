# Plain Text Bracket Linter

Lints `.txt` files (language: `plaintext`) for unclosed or mismatched brackets and reports them in the Problems panel.

## Features

- Checks bracket pairs (default): `() [] {} <>`
- Reports:
  - Unmatched closing brackets (e.g., `)` with no opening `(`)
  - Mismatched closing brackets (e.g., `]` closing a `{`)
  - Unclosed opening brackets (e.g., dangling `{`)
- Live diagnostics on open, change, and save.

## Settings

- `plaintextBracketLinter.pairs` (array): Bracket pairs to check. Each entry is a 2‑char string, e.g., `"()"`.
- `plaintextBracketLinter.severity` (`error` | `warning` | `information`): Diagnostic severity.

## How to Run (Development)

1. Install dependencies:
   ```bash
   npm install