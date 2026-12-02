# City layout inputs

[Seroja and Rimbun](examples/fictional-jakarta/README.md) are independently generated fictional districts for offline city compiler development and automated checks. Their authored geometry and fixtures use the MIT licence.

The fixture includes a connected road graph, reserved parks and water, parcels, building footprints and entrance paths. All coordinates and connectivity are generated from authored procedural parameters and a seed. Broad urban design inspiration comes from Central and South Jakarta. Road geometry, local coordinates and district boundaries are fictional.

## Offline session entry point

Requires Python 3.9 or newer. From the repository root:

```sh
python3 city-layout/tools/generate_fictional_jakarta.py
python3 city-layout/tools/verify_fictional_jakarta.py
python3 tools/verify_three.py
python3 -m http.server 8044 --bind 127.0.0.1
```

Open <http://127.0.0.1:8044/city-layout/examples/fictional-jakarta/index.html>.

The fixture generator, verifier and map viewer use Python's standard library and browser APIs. They require no package installation, external map service or geographic dataset. Three.js is bundled locally under MIT for future 3D rendering. Older character and building artwork authoring commands documented in the root README use Node.js and Sharp.

## Current foundation

The default seed produces two districts with 1,763 connected junctions and 3,184 parcels and footprints. Checks cover connectivity, reserved-space clearance, footprint containment, entrance connections and byte-identical repeated generation across three seeds.

The full incremental city compiler remains the next development milestone. These fixtures and the viewer supply test inputs for road editing, affected-region rebuilding and comparison with complete builds.
