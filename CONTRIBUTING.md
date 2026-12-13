# Contributing

**English** · [Polski](CONTRIBUTING.pl.md)

Branch from `main`. Use synthetic examples only. Keep the [English](README.md) and [Polish](README.pl.md) instructions together. Add a language in `data/languages/` using a BCP 47 code. A leading plus includes the base alphabet from `data/scripts/`.

Build with `npm run build`, run `npm test`, stage changed paths and regenerate [the tree](docs/repository-tree.md) with `python scripts/check-repository.py --write-tree`. Stage the document, run `npm run check` and describe your tests in the pull request. Never commit scans or personal projects.
