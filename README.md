# Tienda local: template

White-label template of an online store for Ecuadorian businesses: Astro, static, orders by WhatsApp. In development: today it holds the development environment and a placeholder page.

## Develop

Node 26 and git, then:

```sh
npm install
git config core.hooksPath .githooks
npm run dev
```

The pre-commit hook needs Gitleaks: `winget install Gitleaks.Gitleaks`.

The rules, commands and checks are in [docs/development.md](docs/development.md). Coding agents start at [AGENTS.md](AGENTS.md).

## License

All rights reserved. See [LICENSE](LICENSE).
