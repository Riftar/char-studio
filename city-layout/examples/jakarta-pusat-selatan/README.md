# Jakarta Pusat and Jakarta Selatan

Full-resolution map inputs selected from an OpenStreetMap snapshot using the complete mapped administrative polygons of Jakarta Pusat (relation 7625977) and Jakarta Selatan (relation 5802438). These inputs support geographically recognizable game scenes. Every exported source way retains its original ordered node references, decoded WGS84 coordinates and tags.

## View locally

From the repository root:

```sh
python3 -m http.server 8044 --bind 127.0.0.1
```

Open <http://127.0.0.1:8044/city-layout/examples/jakarta-pusat-selatan/index.html>. Select either city, drag to pan, scroll to zoom, toggle layers, and click a feature to inspect its original OSM ID and tags. Enable cross-boundary context to display the exterior portions of crossing features. The default view clips rendering to the city polygons.

The viewer loads the bundled compressed layers from the local server and decompresses them in a modern browser using `DecompressionStream`. It uses system fonts and Canvas. No map tiles, remote fonts, API keys, JavaScript packages, package installation or online map services are required.

## Coverage

| Layer | Jakarta Pusat | Jakarta Selatan |
| --- | ---: | ---: |
| Roads and footpaths | 22,259 | 49,343 |
| Building ways and relations, including mapped parts | 126,884 | 363,709 |
| Railways | 392 | 358 |
| Waterways | 153 | 271 |
| Closed areas and land use | 2,547 | 4,293 |
| Tagged point features | 21,114 | 22,044 |

Features shared by both cities appear in both exports. Counts describe source features, not distinct physical buildings or named streets. Relations can refer to separately exported member ways. The viewer avoids painting both a multipolygon and its member polygons twice. The layer manifests also include administrative polygons and other mapped linear features.

This is a complete spatial selection over the supplied snapshot. Every source way is examined, including long crossings whose endpoints lie outside the cities. Polygon holes and multipolygon components are retained. Features crossing an administrative boundary keep their complete source geometry. Nothing is rounded, simplified, snapped to a grid, moved or generated to fill a gap. The city boundaries come from OSM and are not certified survey boundaries.

## Files and game coordinates

`manifest.json` records the source checksum, replication timestamp, coordinate system, city bounds, boundary IDs, per-layer counts, compressed-file SHA-256 hashes, and source-completeness warnings. Each city folder contains `boundary.geojson` and gzip-compressed GeoJSON collections for all layers. The GeoJSON coordinates are longitude, latitude in WGS84. Original tags include names, access restrictions, one-way directions, bridge/tunnel/level information and any supplied dimensions.

Shared `node_refs` preserve source road topology. A visible crossing alone does not establish a junction. Road widths in the viewer are schematic style defaults, and source width tags remain available for a later game compiler. Building footprints and mapped building parts describe source geometry. Floor counts, elevations, collision rules, entrances and playable placements still require interpretation of the source tags and explicit validation.

The manifest suggests a local equirectangular projection with origin (106.82, -6.24), east-positive x and south-positive y, in metres. This is the preview transform and an approximate local game coordinate system. The exported geographic data stays unchanged.

## Rebuild and verify offline

Requires Python 3.9 or newer. The default checks use only the standard library and the bundled derived layers. The original PBF is supplied separately when repeating extraction or source comparison. Regeneration processes the whole source and took roughly a minute on the development machine.

```sh
python3 -m unittest discover -s city-layout/tools -p 'test_*.py' -v
python3 city-layout/tools/verify_jakarta.py
```

An additional development check using the preinstalled Pyosmium reader independently confirmed 715 sampled road ways and 3,392 nodes. That library is not required by the bundled tools.

The default verifier checks layer hashes, unique feature IDs, closed rings, hole assignment, shared-node consistency, and consistency with the archived source-comparison report. A new exact comparison against source coordinates, tags and ordered way references is optional and requires the separately supplied original PBF. It refreshes `verification.json`.

```sh
python3 city-layout/tools/extract_jakarta.py --source /path/to/jakarta-source.osm.pbf
python3 city-layout/tools/verify_jakarta.py --source /path/to/jakarta-source.osm.pbf
``` Regression fixtures cover compressed and raw PBF blobs, negative coordinate deltas, reversed polygon members, boundary crossings with no interior vertex, enclosing polygons and holes.

## Source precision and known gaps

The original PBF replication timestamp is **2026-11-21T00:19:49Z**. It is a dated map snapshot. Accuracy and missing real-world features follow the original mapping. A source-wide audit found two ways with absent node records and eight incomplete neighboring or cross-border multipolygon relations. Their IDs, names/tags and missing members are listed in `manifest.json`. The unresolved records are omitted as assembled geometry. Available member ways remain eligible for export. Both requested city boundary rings are complete and closed.

The incomplete relations include Pondok Aren, Pisangan, Ciputat Timur, Larangan, Bintaro Jaya, Limo, Tanah Baru and Beji. Historical recovery requests to public Overpass services failed or timed out during preparation. These gaps are retained explicitly. Future repairs should use the same snapshot timestamp and record the additional source, query and checksum before merging geometry.

## Source and licence

Map data © OpenStreetMap contributors, under the Open Data Commons Open Database License 1.0 (ODbL).

- Attribution and usage requirements: <https://www.openstreetmap.org/copyright>
- Full data licence: <https://opendatacommons.org/licenses/odbl/1-0/>
- Regional extract provider: <https://download.openstreetmap.fr/extracts/asia/indonesia/jakarta.osm.pbf>
- Archived SimLife release: <https://github.com/Riftar/simlife/releases/tag/data-2026-11-21>
- Original source archive is supplied separately. Earlier Git commits retain the previously published file.
- Source SHA-256: `b35e40c8ba01f90ed4b1345537c3e8e5c5d999489feaea29908ddd3d27b4cfb6`

Retain the ODbL attribution and applicable database obligations when redistributing these extracted layers and derivatives. The independently generated Seroja and Rimbun fixture remains available in the neighboring folder for sessions that require synthetic inputs.
