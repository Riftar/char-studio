# Licensing and data provenance

The root MIT licence covers repository-authored software and documentation. The independently generated Seroja and Rimbun map fixtures are original authored outputs under MIT.

## OpenStreetMap-derived Jakarta layers

The files in `city-layout/examples/jakarta-pusat-selatan/jakarta-pusat/` and `city-layout/examples/jakarta-pusat-selatan/jakarta-selatan/` contain an extracted geographic database and administrative polygons derived from OpenStreetMap. Those geographic data files retain ODbL 1.0. Their metadata and preview display the required attribution.

Map data © OpenStreetMap contributors.

- Attribution and requirements: <https://www.openstreetmap.org/copyright>
- Database licence: <https://opendatacommons.org/licenses/odbl/1-0/>
- Extract provider: <https://download.openstreetmap.fr/extracts/asia/indonesia/jakarta.osm.pbf>
- Archived source release: <https://github.com/Riftar/simlife/releases/tag/data-2026-11-21>
- Snapshot replication timestamp: `2026-11-21T00:19:49Z`
- Original PBF SHA-256: `b35e40c8ba01f90ed4b1345537c3e8e5c5d999489feaea29908ddd3d27b4cfb6`

The supplied derived GeoJSON database is directly available in the city folders as gzip-compressed files. The extraction script records its selection and transformation rules. Preserve attribution and comply with ODbL obligations when distributing these layers or derived databases. Removing a source archive does not change the licence of derived geographic data.

The original regional PBF and the older Blok M sample have been removed from the current tree. Earlier Git commits retain the previously published files. The offline synthetic workflow has no geographic data dependency. The map preview reads only the bundled derived layers. A new source comparison requires an externally supplied PBF matching the recorded checksum.

## Generated artwork

Character and building artwork includes saved image-generation sources, prompts and authored derivatives. The relevant source folders record their creation. Submission eligibility for generated artwork depends on the recipient's asset policy.

## Three.js

Three.js 0.187.0 (r187), copyright Three.js Authors, is bundled under MIT in `www/vendor/three/`. Its original licence and file checksums are included. The [vendor notes](www/vendor/README.md) record its use and upstream sources.
