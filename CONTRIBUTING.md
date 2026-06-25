# Contributing

GID-128 is JS/TS-first until `@gid128/core` behavior and vectors are stable.

Rules:

- Keep `base-idea.md` as the product anchor.
- Do not change binary layout, text alphabet, or public-token semantics without updating specs and vectors first.
- Add tests for every behavior change.
- Run `npm run validate` before proposing release work.
- Do not add GitHub CI/CD or automated publishing.

Future language ports should start by copying `spec/test-vectors.json` into their own tests.

