# Offline browser dependencies

Three.js 0.187.0 (r187) is bundled under `three/` for future 3D rendering. The two upstream JavaScript files are unmodified and total 2,133,699 bytes. The included MIT licence and manifest record their source URLs, sizes and SHA-256 checksums.

The current synthetic city map viewer uses SVG. Three.js can be imported by a future 3D or weather view without loading it on the existing maps. All runtime imports resolve to local files. No npm installation, Node.js runtime or CDN is required to use this browser dependency.

From a page at the repository root, import it as follows:

```js
import * as THREE from './www/vendor/three/three.module.js';
```

Adjust the relative path for pages in subdirectories. Serve the repository using `python3 -m http.server 8044 --bind 127.0.0.1`. ES modules should be loaded through the local server. Core Three.js imports `three.core.js`, so both files must stay together. Addons, model loaders, textures, compression decoders and models must also be bundled locally if a later feature uses them. Use addons from the same r187 release.

Run `python3 tools/verify_three.py` to check the bundled files and local import closure. These checks use Python's standard library.

For this project, Three.js is suitable for a 3D city with depth-aware precipitation, fog and lighting. Screen-space rain or snow over a 2D Canvas map can be drawn directly in Canvas with fewer renderer and camera interactions.
