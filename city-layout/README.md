# City layout inputs

The city module has two bundled inputs.

- [Seroja and Rimbun](examples/fictional-jakarta/README.md) are independently generated fictional districts for offline compiler development and automated checks. Their authored geometry and fixtures use the MIT licence.
- [Jakarta Pusat and Jakarta Selatan](examples/jakarta-pusat-selatan/README.md) preserve the original mapped geometry, tags and IDs for geographically recognizable game scenes. These derived map layers retain the OpenStreetMap ODbL licence and attribution.

The original regional PBF and the older Blok M source sample have been removed from the current tree. The geographic input is optional. The synthetic fixture generator and its checks run without it.

## Offline session entry point

Requires Python 3.9 or newer. From the repository root:

```sh
python3 city-layout/tools/generate_fictional_jakarta.py
python3 city-layout/tools/verify_fictional_jakarta.py
python3 -m unittest discover -s city-layout/tools -p 'test_*.py' -v
python3 city-layout/tools/verify_jakarta.py
python3 -m http.server 8044 --bind 127.0.0.1
```

Open the synthetic map at <http://127.0.0.1:8044/city-layout/examples/fictional-jakarta/index.html> or the optional geographic preview at <http://127.0.0.1:8044/city-layout/examples/jakarta-pusat-selatan/index.html>.

The city fixtures, viewers and listed checks use Python's standard library and browser APIs. They require no package installation or external map service. Older character and building asset authoring commands documented in the root README use Node.js and Sharp.

## Geographic provenance

The derived layers use a Jakarta snapshot with replication timestamp 2026-11-21T00:19:49Z. The regional extract provider is OpenStreetMap France. The original source checksum and per-layer checksums remain in the geographic manifest. A previous full source comparison is recorded in its verification report. Source comparison can be repeated when the exact PBF is supplied separately with `--source`.

Map data © OpenStreetMap contributors, under the Open Data Commons Open Database License 1.0. The [repository licensing notes](../DATA-LICENSES.md) identify the applicable files and source links.

The full incremental city compiler remains a development milestone. These inputs provide roads, reserved areas, parcels or mapped footprints, and inspection tools for that work.
