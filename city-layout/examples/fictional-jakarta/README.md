# Seroja and Rimbun

An independently generated two-district city fixture inspired by the broad urban character of Jakarta Pusat and Jakarta Selatan. Seroja has a civic superblock, a denser street grid and a north–south business corridor. Rimbun has more winding streets, larger residential blocks and green space. A fictional river runs along the eastern side with designated road bridges.

Open `index.html` directly in a browser. Choose Central or South, drag to pan, scroll to zoom, and toggle parcels, footprints and entrance paths. `layout.json` is the compiler input. `map.svg` is a standalone overview.

## Generate and verify

From the repository root, with Python 3.9 or newer:

```sh
python3 city-layout/tools/generate_fictional_jakarta.py
python3 city-layout/tools/verify_fictional_jakarta.py
```

To create another deterministic variation:

```sh
python3 city-layout/tools/generate_fictional_jakarta.py --seed 42 --output /tmp/fictional-city-42
```

Generation and verification use Python's standard library. The viewer uses inline SVG, CSS and JavaScript with system fonts. All work without downloads, installed JavaScript packages, a map service or the Jakarta OSM dataset.

## Data

The map uses local metres with x east and y south. `districts` contains the two fictional regions. Road junction IDs are shared across connected edges. Areas store park and water polygons in the same polygon nesting convention as the older Blok M sample. Parcels reference their frontage road edge. Each building records its parcel, footprint, family, illustrative floor count, entrance and access polyline terminating on a reachable road node. The generic families describe land use. Assigning actual Building Studio recipes and exporting a playable scene remain compiler work.

The default seed produces 1,763 junctions and 3,184 parcels and footprints. The verifier checks connectivity, footprint containment, reserved-space clearance, entrance-to-road connections and byte-identical repeated generation on three seeds. Roads can cross the water at marked bridges. Road widths are design defaults.

## Provenance and limits

All coordinates, road connections, boundaries, names and footprints are constructed from authored procedural parameters and the seed. The generator reads no OSM data, map images, geographic coordinates or external files. Its only file input when writing the viewer is the bundled HTML template. It can be copied with that template into an empty directory and generate the same results.

These are stylized fictional districts. Their street topology and administrative boundaries do not reproduce Jakarta. North–south ordering, civic space, development density and broad street character express the requested inspiration. No geographic correspondence or measured similarity is claimed. The regular block construction deliberately provides predictable parcels for compiler tests.

The generated JSON, SVG and viewer are original fixtures licensed under the included MIT licence. The separate real Jakarta extract and its Blok M derivative retain their existing ODbL attribution.
