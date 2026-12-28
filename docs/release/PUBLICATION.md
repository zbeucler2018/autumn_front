# Public source baseline

The first public branch is a sanitized derivative of the complete private development history. All 128 commits retain their sequence, authorship and messages (including commits that become empty). Commit identifiers change because excluded files and local machine details change their trees. This was disclosed before publication.

The untouched original history remains in a verified local Git bundle and a local-only archive branch. Neither archive refs nor legacy tags are pushed. The existing local `autumn-front-webgl-v0.2.0` tag identifies the earlier infantry release and remains unchanged.

Publication excludes the retired Godot implementation, raw QA captures/logs, obsolete generated models, unused audio with unverified redistribution terms, and the unused mixed-license prototype soldier. Private network addresses and machine-specific home paths are replaced in historical text. Runtime WebGL assets, authoring inputs used by the current pipeline, notices and repeatable build tools are retained.

The audit inspected 1,745 historical blobs before filtering. Automated credential patterns found no confirmed secrets; one apparent key pattern is an incidental byte sequence in Rapier's embedded WebAssembly base64. License and author attribution addresses are retained. Automated scans supplement, but cannot guarantee, the absence of sensitive material.

Original game and Amber Skies code are published by their owner's instruction; no blanket license is assigned to that code here. Third-party components retain their own licenses. See CREDITS.md and the shipped notices. A public repository alone does not relicense third-party assets.

Use `npm ci && npm run build` to prepare the self-contained browser distribution. Run `./launch.sh` for local/private-network hosting; no network configuration is committed. Historical verification evidence is summarized in documentation; raw artifacts are kept locally.
