# Mobile assets

Use `@capacitor/assets` with this directory as its source when the PULZE artwork is ready.

- `icon-only.png`: final square app icon source (at least 1024 × 1024).
- Optional adaptive icon sources: `icon-foreground.png` and `icon-background.png`.
- `splash.png`: final square splash artwork (at least 2732 × 2732).

No final launcher icon artwork is supplied yet. The native splash is configured with the
PULZE dark background and quickly transitions to a branded launch screen.
Run `npx capacitor-assets generate` only after approved source artwork has been added.
Do not ship the generated scaffold icon as final artwork.

The native project scaffolds currently contain Capacitor's starter launcher images; they
are temporary development assets and must be replaced before any public release.
