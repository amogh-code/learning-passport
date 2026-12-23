# Vendored code

`src/vendor/noble.js` holds the parts of [noble-hashes](https://github.com/paulmillr/noble-hashes) and
[noble-ed25519](https://github.com/paulmillr/noble-ed25519) (both MIT, Paul Miller) that this project uses:
SHA-256, SHA-512 and Ed25519 sign and verify. They were bundled into one file with esbuild and not changed.
