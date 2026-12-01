# City layout assets

This folder contains the full Jakarta source used by SimLife and one small
Blok M example for a future Char Studio City Layout module.

| Asset | Purpose |
| --- | --- |
| [Full Jakarta extract](map-data/jakarta-source.osm.pbf) | The complete regional OpenStreetMap snapshot used by SimLife. Use it to select other neighborhoods in a later iteration. |
| [Source checksum](map-data/SHA256SUMS) | SHA-256 of the unchanged 79,810,021-byte PBF. Verify it from `city-layout/map-data` with `shasum -a 256 -c SHA256SUMS`. |
| [Blok M sample](examples/blok-m/layout.json) | A 431 × 389 m example around Taman Martha Tiahahu with streets, map-edge road connections, existing footprints, and a placement mask. |
| [Example map](examples/blok-m/preview.png) | Static inspection view of the same input layers. |

## Sample format

The sample uses local metres, with (0, 0) at the northwest corner,
x increasing east and y increasing south. Its WGS84 bounding box is
`106.7969,-6.2449,106.8008,-6.2414`, in west, south, east, north order.

- `roads.nodes` holds points keyed by node ID. `roads.edges` holds references
  to both endpoint IDs, road class, relative grade, source direction, and any
  recorded access tags. Shared IDs encode junctions. Use the boundary portals
  as candidate links to neighboring chunks. The graph stores source topology
  and tags for later development of game routing.
- `areas[].polygons` holds closed outer rings followed by any inner rings.
  Area kinds include mapped parks, green space, plazas, civic grounds, water,
  and existing buildings. Some outlines extend beyond the example boundary.
- `clearance.rows_hex` is a row-major 8 m grid. Each cell is one byte encoded
  in two hex digits. Bits are road 1, rail 2, water 4, open or reserved land 8,
  and building 16. Values can overlap. A zero cell is a candidate for manual
  review. Actual placement still needs parcel and entrance checks.
- `street_profiles` defines design widths and setbacks for the sample.
  They are planning defaults. `building_palettes` lists compatible Char
  Studio building family IDs for future placement.

For a first generator iteration, preserve the reserved land, place a
Building Studio footprint inside a contiguous group of candidate cells, and
verify that its entrance connects to the street graph.

## Source and attribution

The PBF is copied byte-for-byte from the Jakarta archive used by the
[SimLife 2026-11-21 data release](https://github.com/Riftar/simlife/releases/tag/data-2026-11-21).
The original regional extract provider is
[OpenStreetMap France](https://download.openstreetmap.fr/extracts/asia/indonesia/jakarta.osm.pbf).
Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The example uses data derived from the same extract.

Use fictional map fixtures for the project submission described in the
RCS form, which excludes third-party data.
