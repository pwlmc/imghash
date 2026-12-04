# Changelog

## [Next]

TBA

## v2.0.1 (2026-12-04)

- Rewrite `hashFile()` internally with `TaskEither` from `ok-fp` (new runtime dependency). Public API and rejection errors are unchanged.
- Fix a crash when the image decoder returns no image data: JPEG files now fall back to `jpeg-js`, other formats reject with `Error("Empty image")` instead of a `TypeError`.
- Update `image-type` to v6.
- Bump dev dependencies (`vitest`, `oxlint`, `leven`).

## v2.0.0 (2026-11-28)

### Breaking changes

- **Breaking:** Require Node.js 22 or newer.
- **Breaking:** Convert the package to ESM-only. CommonJS `require()` is no longer supported; the published runtime entry is `dist/index.mjs` and the TypeScript declarations are `dist/index.d.mts`.
- **Breaking:** Replace the default `hash()` API with the named `hashFile()` export. The public API is now `hashFile`, `hashRaw`, `hexToBinary`, and `binaryToHex`.
- **Breaking:** `hashFile()` now takes an options object: `hashFile(path, { bits, format })` replaces `hashFile(path, bits, format)`. `format` is typed as `"hex" | "binary"` and `bits` must be a positive multiple of 4.
- **Breaking:** The `bits` and `format` fields default only when omitted or `undefined`. Previously falsy values fell back to the defaults (`bits: null` or `0` meant `8`, `format: null` or `""` meant `"hex"`); they are now rejected.

## v1.1.5 (2026-10-14)

- Bump vitest to v5

## v1.1.4 (2026-04-25)

- Upgrade TypeScript to v6
- Bump vitest, bats, bats-assert

## v1.1.3 (2026-04-08)

- Replace tsup with tsdown as the build tool
- Migrate from ESLint + Prettier to Biome for linting and formatting
- Bump vitest, typescript-eslint, and tsdown

## v1.1.2 (2025-11-29)

- Fix typecheck and add v8 coverage
- Fix type for filepath in main hash function

## v1.1.1 (2025-11-23)

- Move imghash to npm workspace package
- Dependency updates

## v1.1.0 (2025-07-27)

- Add TypeScript support
- Migrate index.js to async/await
- Add bats e2e smoke tests

## v1.0.1 (2025-07-19)

- Upgrade @canvas/image to 2.0.0
- Dependency updates

## v1.0.0 (2025-07-12)

- **Breaking:** Drop support for Node.js versions below 20
- Refactor to async/await

## v0.0.9 (2021-05-07)

- Security dependency updates (lodash, y18n)

## v0.0.8 (2020-10-11)

- Fix "long-jump not implemented" error on some images

## v0.0.7 (2020-04-02)

- Fix broken image ignoring promise's catch

## v0.0.6 (2019-12-23)

- Drop blockhash dependency
- **Note:** Changes hashes due to median calculation fix

## v0.0.5 (2019-12-01)

- Add WebP support

## v0.0.3 (2017-05-09)

- BMP support thanks to @davecarlson
