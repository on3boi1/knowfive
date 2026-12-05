# Production dependency review

5 December 2026. The production dependency audit originally flagged 23 packages. Seven advisories affect five packages directly. npm propagates their severity to dependent packages. A viem-scoped ws override within major version 8 removed four findings. The first production recheck reported 13 high and six moderate findings. A Reown-scoped Zod override to 4.6.7 cleared ten more entries. The current production audit reports three high, six moderate, and zero critical findings.

## Runtime exposure

| Dependency | Release assessment |
|---|---|
| ws | viem now resolves 8.23.1, beyond the affected 8.x range. The production multiplayer transport is Cloudflare’s native WebSocket. |
| bigint-buffer | The Solana SDK imports a native decoder. The Worker builds a one-unit mint using a fixed amount and does not load Node native addons or accept raw token layouts from players. No production route to the native decoder was identified. Local Node consumers remain in scope if they later decode untrusted buffers. |
| stream-json | The three advisories concern stream filters, JSONC scanning and object assembly. KNOWFIVE runs an HTTPS Solana RPC client against its configured endpoint. It exposes no jayson streaming JSON-RPC server and supplies no player-controlled stream to those APIs. A forced 1.x to 3.x override would violate jayson’s imports. |
| uuid | jayson generates request identifiers with v4. The advisory concerns other versions with caller-supplied output buffers. No such call was identified in the reviewed route. |
| zod | Reown uses Zod 4.6.7 through a scoped override. Representative wallet-frame and theme messages passed the schema regression. A fresh provider session and external wallet smoke test remain separate compatibility checks. |

## All original audit entries

| Package | Original | Dependency or advisory | After patch |
|---|---|---|---|
| @privy-io/are-addresses-equal | high | viem | cleared |
| @privy-io/js-sdk-core | high | @privy-io/are-addresses-equal | cleared |
| @privy-io/react-auth | high | @privy-io/are-addresses-equal, @privy-io/js-sdk-core, @walletconnect/ethereum-provider, viem | cleared |
| @reown/appkit | high | @reown/appkit-controllers, @reown/appkit-pay, @reown/appkit-scaffold-ui, @reown/appkit-ui, @reown/appkit-utils, @reown/appkit-wallet | cleared |
| @reown/appkit-controllers | high | @reown/appkit-wallet | cleared |
| @reown/appkit-pay | high | @reown/appkit-controllers, @reown/appkit-ui, @reown/appkit-utils | cleared |
| @reown/appkit-scaffold-ui | high | @reown/appkit-controllers, @reown/appkit-pay, @reown/appkit-ui, @reown/appkit-utils, @reown/appkit-wallet | cleared |
| @reown/appkit-ui | high | @reown/appkit-controllers, @reown/appkit-wallet | cleared |
| @reown/appkit-utils | high | @reown/appkit-controllers, @reown/appkit-wallet | cleared |
| @reown/appkit-wallet | high | zod | cleared |
| @solana/buffer-layout-utils | high | @solana/web3.js, bigint-buffer | high |
| @solana/spl-token | high | @solana/buffer-layout-utils, @solana/spl-token-group, @solana/spl-token-metadata, @solana/web3.js | high |
| @solana/spl-token-group | moderate | @solana/web3.js | moderate |
| @solana/spl-token-metadata | moderate | @solana/web3.js | moderate |
| @solana/web3.js | moderate | jayson | moderate |
| @walletconnect/ethereum-provider | high | @reown/appkit | cleared |
| bigint-buffer | high | [GHSA-3gc7-fjrx-p6mg](https://github.com/advisories/GHSA-3gc7-fjrx-p6mg) | high |
| jayson | moderate | stream-json, uuid | moderate |
| stream-json | moderate | [GHSA-528h-pc64-c93x](https://github.com/advisories/GHSA-528h-pc64-c93x), [GHSA-hqr4-qq8f-hg3x](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x), [GHSA-mjw6-4jj6-33hc](https://github.com/advisories/GHSA-mjw6-4jj6-33hc) | moderate |
| uuid | moderate | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) | moderate |
| viem | high | ws | cleared |
| ws | high | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) | cleared |
| zod | high | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | cleared |
