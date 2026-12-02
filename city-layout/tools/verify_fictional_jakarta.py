"""Offline checks for connectivity, placement, access and reproducibility."""
from collections import deque
import json
from pathlib import Path
import tempfile

from generate_fictional_jakarta import OUTPUT, generate, write_outputs


def cross(a, b, p):
    return (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0])


def inside(point, polygon):
    signs = [cross(a, b, point) for a, b in zip(polygon, polygon[1:])]
    return min(signs) >= -.1 or max(signs) <= .1


def overlaps(a, b):
    # Separating-axis test for these generated convex footprints and reserved areas.
    for polygon in (a, b):
        for start, end in zip(polygon, polygon[1:]):
            axis = [end[1]-start[1], start[0]-end[0]]
            pa = [p[0]*axis[0]+p[1]*axis[1] for p in a[:-1]]
            pb = [p[0]*axis[0]+p[1]*axis[1] for p in b[:-1]]
            if max(pa) <= min(pb) or max(pb) <= min(pa):
                return False
    return True


def check(data):
    nodes = data['roads']['nodes']
    edges = {edge['id']: edge for edge in data['roads']['edges']}
    assert len(edges) == len(data['roads']['edges'])
    adjacency = {node: set() for node in nodes}
    for edge in edges.values():
        a, b = edge['a'], edge['b']
        assert a != b and a in nodes and b in nodes
        adjacency[a].add(b)
        adjacency[b].add(a)
    reached = {next(iter(nodes))}
    pending = deque(reached)
    while pending:
        for neighbor in adjacency[pending.popleft()]:
            if neighbor not in reached:
                reached.add(neighbor)
                pending.append(neighbor)
    assert reached == set(nodes), 'Disconnected street graph'
    parcels = {parcel['id']: parcel for parcel in data['parcels']}
    assert len(parcels) == len(data['parcels'])
    reserved = [area['polygons'][0][0] for area in data['areas']]
    bounds = [(min(p[0] for p in poly), min(p[1] for p in poly),
               max(p[0] for p in poly), max(p[1] for p in poly)) for poly in reserved]
    assert len({b['id'] for b in data['buildings']}) == len(data['buildings'])
    for building in data['buildings']:
        footprint = building['footprint']
        parcel = parcels[building['parcel_id']]
        assert all(inside(point, parcel['polygon']) for point in footprint)
        access = building['access']
        assert access['node'] in reached
        edge = edges[access['road_edge']]
        assert access['road_edge'] == parcel['frontage_edge']
        assert access['path'][0] == building['entrance']
        assert access['path'][-1] == nodes[access['node']]
        a, b = nodes[edge['a']], nodes[edge['b']]
        connection = access['path'][1]
        assert abs(cross(a, b, connection)) < 10, 'Path misses street segment'
        assert all(min(a[i], b[i])-.02 <= connection[i] <= max(a[i], b[i])+.02 for i in (0, 1))
        box = (min(p[0] for p in footprint), min(p[1] for p in footprint),
               max(p[0] for p in footprint), max(p[1] for p in footprint))
        for polygon, area_box in zip(reserved, bounds):
            if box[2] < area_box[0] or box[0] > area_box[2] or box[3] < area_box[1] or box[1] > area_box[3]:
                continue
            assert not overlaps(footprint, polygon), 'Footprint overlaps reserved space'
    assert {b['district'] for b in data['buildings']} == {'central', 'south'}
    return len(nodes), len(data['buildings'])


if __name__ == '__main__':
    checked = json.loads((OUTPUT/'layout.json').read_text())
    assert checked == generate(checked['seed']), 'Bundled fixture differs from generator'
    for seed in (0, 42, 20261202):
        data = generate(seed)
        counts = check(data)
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            write_outputs(data, output)
            first = {path.name: path.read_bytes() for path in output.iterdir()}
            write_outputs(generate(seed), output)
            assert first == {path.name: path.read_bytes() for path in output.iterdir()}
        print(f'Seed {seed}: connected {counts[0]} junctions, {counts[1]} contained footprints, reachable entrances, clear reserved areas, byte-identical rebuild')
    assert generate(0) != generate(42)
