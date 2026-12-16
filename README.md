# ABHYASA

> **अभ्यास** (*abhyāsa*): Sanskrit for "steady practice", the repeated effort that turns what you've studied into what you understand.

Shashank's study notes, kept as a small website. ABHYASA holds two kinds of material:

- **Interactive documents.** Explainers with live visuals (Mermaid diagrams, p5.js sketches, small simulations) that you change and watch respond.
- **Jupyter Notebooks.** Worked examples with code, outputs and plots, shown as readable pages.

The site runs on **Vercel**. A **passcode** keeps it private, and that passcode lives in a Vercel environment variable, never in the code.

---

## How it fits together

Think of ABHYASA as a **private reading room**. The notes are the shelves. Vercel is the building. The passcode is the keypad on the front door: anyone can walk up to the door, but only someone who knows the code gets in. The code itself sits in a sealed envelope that only the building manager holds (the environment variable), not taped to the door (the repository).

```mermaid
flowchart LR
    V([Visitor]) -->|requests a page| MW{Passcode check<br/>Vercel middleware}
    MW -->|no valid cookie| L[Passcode page]
    L -->|submits passcode| A[Verify against<br/>ABHYASA_PASSCODE]
    A -->|match: set signed cookie| MW
    A -->|no match| L
    MW -->|valid cookie| C[Notes]
    C --> D[Interactive documents<br/>Mermaid · p5.js · JS]
    C --> N[Rendered notebooks<br/>.ipynb → HTML]
```

### Access flow

1. Every request first passes through middleware that runs on Vercel before any note is served.
2. If the visitor has no valid session cookie, the middleware sends them to the passcode page.
3. The submitted passcode is compared on the server with `ABHYASA_PASSCODE`. When it matches, the server sets an `HttpOnly`, `Secure`, signed cookie.
4. Later requests that carry that cookie go straight to the notes.

The passcode never reaches the browser bundle. To revoke everyone's access, change the environment variable (and the signing secret) and redeploy.

---

## Content

| Kind | Source format | How it is shown |
| --- | --- | --- |
| Interactive document | Markdown / MDX with embedded components | Rendered page with live Mermaid diagrams and p5.js canvases |
| Jupyter Notebook | `.ipynb` | Converted to a static, readable page (code, outputs and plots kept) |

### Planned layout

> The project is just being set up. This layout is the intended shape and may change as the app is built.

```text
ABHYASA/
├── content/
│   ├── docs/          # interactive documents (Markdown / MDX)
│   └── notebooks/     # Jupyter notebooks (.ipynb)
├── public/            # static assets (images, data files)
├── middleware.*       # passcode gate (runs on Vercel before each request)
├── README.md
└── LICENSE
```

---

## Configuration

Set these in **Vercel → Project → Settings → Environment Variables**, and in a local `.env.local` for development. Never commit them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ABHYASA_PASSCODE` | Yes | The passcode visitors must enter to view the notes. |
| `ABHYASA_COOKIE_SECRET` | Recommended | Secret used to sign the session cookie, so the cookie can't be forged. |

```bash
# .env.local (git-ignored)
ABHYASA_PASSCODE=choose-something-long
ABHYASA_COOKIE_SECRET=a-long-random-string
```

---

## Local development

> Commands will be filled in once the app framework is scaffolded.

```bash
git clone https://github.com/shashankbl/ABHYASA.git
```

```bash
cd ABHYASA
```

## Deployment

1. Import the repository into Vercel.
2. Add the environment variables listed above for the Production and Preview environments.
3. Push to `main`. Vercel builds and deploys automatically, and every other branch gets its own preview URL, gated by the same passcode.

---

## Adding a note

- **Interactive document:** add a file under `content/docs/`. Use fenced `mermaid` blocks for diagrams and the p5.js component for sketches.
- **Notebook:** drop the `.ipynb` into `content/notebooks/`. Save it with its outputs, because the site shows the notebook as it was saved and doesn't run it.

---

## License

[MIT](LICENSE) © 2026 Shashank Bangalore Lakshman
