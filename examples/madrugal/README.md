# Madrugal

A second example store, an invented coffee shop with its own content, pictures and theme. It is not built as it sits here: the site reads only the folders at the repository root.

To bring it back, from the repository root delete `src/content/` and `src/assets/` (so that the other store's products and pictures do not stay beside these), then copy this folder's `src/` and `public/` over the root's:

```sh
rm -rf src/content src/assets
cp -R examples/madrugal/src examples/madrugal/public .
```

The folder holds Madrugal's whole set of store files ([docs/store-and-core.md](../../docs/store-and-core.md)), under the same paths as at the root. Do not copy this README.

`npm run check:example` does this on a temporary copy, then runs the core and store tests and the build there. The working tree stays as it is.
