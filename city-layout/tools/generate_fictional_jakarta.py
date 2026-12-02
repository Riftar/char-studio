"""Build synthetic city fixtures without reading external geography or artwork."""
import argparse
import html
import json
import math
from pathlib import Path
import random

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'examples' / 'fictional-jakarta'
COLS = 30
ROWS = 56
SPLIT = 22


def district(row):
    return 'central' if row < SPLIT else 'south'


def mix(a, b, t):
    return [round(a[i] * (1 - t) + b[i] * t, 2) for i in range(2)]


def quad(corners, u, v):
    return mix(mix(corners[0], corners[1], u), mix(corners[3], corners[2], u), v)


def ring(corners, left, top, right, bottom):
    points = [quad(corners, left, top), quad(corners, right, top),
              quad(corners, right, bottom), quad(corners, left, bottom)]
    return points + [points[0]]


def generate(seed):
    rng = random.Random(seed)
    points = {}
    for row in range(ROWS + 1):
        y = row * 300 if row <= SPLIT else SPLIT * 300 + (row - SPLIT) * 420
        for col in range(COLS + 1):
            # Broad civic grids transition to winding residential streets in the south.
            jitter = 18 if row <= SPLIT else 65
            shift = math.sin(row * .21) * (55 if row <= SPLIT else 190)
            x = col * 350 + shift + rng.uniform(-jitter, jitter)
            points[f'n{row}-{col}'] = [round(x + 300, 2), round(y + 200 + rng.uniform(-jitter, jitter), 2)]

    civic = {(r, c) for r in range(6, 9) for c in range(11, 14)}
    green = civic | {(r, c) for r in range(34, 39) for c in range(4, 7)}
    green |= {(r, c) for r in (15, 26, 45, 50) for c in (8, 19)}
    edges = []
    for row in range(ROWS + 1):
        for col in range(COLS + 1):
            node = f'n{row}-{col}'
            horizontal = row <= SPLIT or row % 4 == 0 or (row * 17 + col * 31 + seed) % 7 < 3
            if col < COLS and horizontal and not ((row - 1, col) in civic and (row, col) in civic):
                kind = 'arterial' if row in (3, 14, 22, 33, 45, 53) else 'local'
                edges.append({'id': f'h{row}-{col}', 'a': node, 'b': f'n{row}-{col+1}',
                              'class': kind, 'width_m': 28 if kind == 'arterial' else 10,
                              'structure': 'bridge' if col == 23 else 'ground'})
            if row < ROWS and not ((row, col - 1) in civic and (row, col) in civic):
                kind = 'arterial' if col in (3, 14, 27) else 'local'
                edges.append({'id': f'v{row}-{col}', 'a': node, 'b': f'n{row+1}-{col}',
                              'class': kind, 'width_m': 30 if kind == 'arterial' else 10,
                              'structure': 'ground'})
    used = {edge[key] for edge in edges for key in ('a', 'b')}
    nodes = {key: point for key, point in points.items() if key in used}
    edge_ids = {edge['id'] for edge in edges}
    areas, parcels, buildings = [], [], []
    for row in range(ROWS):
        for col in range(COLS):
            corners = [points[f'n{row}-{col}'], points[f'n{row}-{col+1}'],
                       points[f'n{row+1}-{col+1}'], points[f'n{row+1}-{col}']]
            cell = f'{row}-{col}'
            region = district(row)
            if col == 23:
                areas.append({'id': f'water-{cell}', 'kind': 'water', 'district': region,
                              'polygons': [[ring(corners, .36, 0, .64, 1)]]})
                continue
            if (row, col) in green:
                if (row, col) in civic:
                    if (row, col) != (6, 11):
                        continue
                    corners = [points['n6-11'], points['n6-14'], points['n9-14'], points['n9-11']]
                    name = 'Lapangan Seroja'
                else:
                    name = 'Taman Rimbun' if row >= 34 else 'Taman Kota'
                areas.append({'id': f'park-{cell}', 'kind': 'park', 'name': name,
                              'district': region, 'polygons': [[ring(corners, .06, .06, .94, .94)]]})
                continue
            frontage = f'h{row}-{col}'
            access_node = f'n{row}-{col}'
            if frontage not in edge_ids:
                # Rotate the local parcel frame to face the available western street.
                corners = [corners[3], corners[0], corners[1], corners[2]]
                frontage = f'v{row}-{col}'
                access_node = f'n{row+1}-{col}'
            for side in range(2):
                left, right = .07 + side * .46, .47 + side * .46
                parcel_id = f'p{cell}-{side}'
                parcel = ring(corners, left, .07, right, .93)
                footprint = ring(corners, left + .045, .17, right - .045, rng.uniform(.50, .83))
                entrance = mix(footprint[0], footprint[1], .5)
                connection = quad(corners, (left + right) / 2, 0)
                family = 'civic' if region == 'central' and 4 <= row <= 12 else 'residential'
                if abs(col - 14) <= 1:
                    family = 'commercial'
                height = rng.randint(14, 36) if family == 'commercial' else rng.randint(1, 5)
                parcels.append({'id': parcel_id, 'district': region, 'polygon': parcel,
                                'frontage_edge': frontage})
                buildings.append({'id': f'b{cell}-{side}', 'parcel_id': parcel_id, 'district': region,
                                  'family': family, 'floors': height, 'footprint': footprint,
                                  'entrance': entrance,
                                  'access': {'road_edge': frontage, 'node': access_node,
                                             'path': [entrance, connection, corners[0]]}})
    return {'version': 1, 'name': 'Seroja and Rimbun', 'seed': seed,
            'source': {'type': 'synthetic', 'license': 'MIT',
                       'generator': 'city-layout/tools/generate_fictional_jakarta.py',
                       'geography': 'Invented local geometry. No geographic registration or real boundaries.',
                       'inspiration': 'Central Jakarta civic grid and north-south business axis; South Jakarta residential streets and green spaces.',
                       'inputs': ['seed', 'authored procedural parameters']},
            'coordinates': {'unit': 'metre', 'origin': 'northwest', 'x': 'east', 'y': 'south'},
            'size_m': [11200, 21500],
            'districts': [{'id': 'central', 'name': 'Seroja', 'inspired_by': 'Jakarta Pusat'},
                          {'id': 'south', 'name': 'Rimbun', 'inspired_by': 'Jakarta Selatan'}],
            'roads': {'nodes': nodes, 'edges': edges}, 'areas': areas,
            'parcels': parcels, 'buildings': buildings}


def svg_document(data):
    def polygon(points, **attrs):
        attributes = ' '.join(f'{key}="{html.escape(str(value))}"' for key, value in attrs.items())
        coords = ' '.join(f'{x},{y}' for x, y in points)
        return f'<polygon points="{coords}" {attributes}/>'
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 11400 21600" role="img" aria-label="Synthetic Seroja and Rimbun city map">',
             '<rect x="-100" y="-100" width="11400" height="21600" fill="#ece9df"/>']
    parts.append('<g id="areas">')
    for area in data['areas']:
        parts.append(polygon(area['polygons'][0][0], fill='#8bb9c1' if area['kind'] == 'water' else '#9bb28a'))
    parts.append('</g><g id="parcels" fill="none" stroke="#b9b2a4" stroke-width="3" opacity=".65">')
    parts.extend(polygon(parcel['polygon']) for parcel in data['parcels'])
    parts.append('</g><g id="buildings">')
    colors = {'civic': '#b4a38b', 'commercial': '#6c7d86', 'residential': '#c2b4a2'}
    for building in data['buildings']:
        parts.append(polygon(building['footprint'], fill=colors[building['family']]))
    parts.append('</g><g id="roads" fill="none" stroke-linecap="round">')
    nodes = data['roads']['nodes']
    for edge in data['roads']['edges']:
        a, b = nodes[edge['a']], nodes[edge['b']]
        parts.append(f'<path d="M{a[0]} {a[1]} L{b[0]} {b[1]}" stroke="#fcfbf6" stroke-width="{edge["width_m"] * 2}"/>')
    parts.append('</g><g id="entrances" fill="none" stroke="#c97540" stroke-width="5" style="display:none">')
    for building in data['buildings']:
        coords = ' '.join(f'{x},{y}' for x, y in building['access']['path'])
        parts.append(f'<polyline points="{coords}"/>')
    parts.append('</g><g id="labels" font-family="system-ui,sans-serif" fill="#33443b" text-anchor="middle">')
    for name, x, y, size in [('S E R O J A', 5700, 800, 290), ('R I M B U N', 5700, 20100, 290),
                              ('Lapangan Seroja', 4700, 2400, 130), ('Taman Rimbun', 2300, 13300, 130)]:
        parts.append(f'<text x="{x}" y="{y}" font-size="{size}">{name}</text>')
    parts.append('</g></svg>')
    return ''.join(parts)


def write_outputs(data, output):
    output.mkdir(parents=True, exist_ok=True)
    (output / 'layout.json').write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n')
    svg = svg_document(data)
    (output / 'map.svg').write_text(svg + '\n')
    template = (ROOT / 'tools' / 'fictional-map-viewer.html').read_text()
    summary = f'{len(data["roads"]["nodes"]):,} junctions · {len(data["parcels"]):,} parcels · {len(data["buildings"]):,} footprints'
    (output / 'index.html').write_text(template.replace('__MAP__', svg).replace('__SUMMARY__', summary).replace('__SEED__', str(data['seed'])))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seed', type=int, default=20261202)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    result = generate(args.seed)
    write_outputs(result, args.output)
    print(f'Generated {len(result["buildings"])} buildings in {args.output}')
