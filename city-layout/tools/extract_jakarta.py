"""Extract full-resolution OSM features intersecting Jakarta Pusat and Selatan."""
import argparse
from collections import defaultdict
from datetime import datetime, timezone
import gzip
import hashlib
import json
import math
from pathlib import Path
import time

from osm_pbf import blocks, fields, primitives

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'examples' / 'jakarta-pusat-selatan'
TARGETS = {7625977: 'jakarta-pusat', 5802438: 'jakarta-selatan'}


def stitch(members, ways, role):
    chains = [list(ways[ref][1]) for ref, member_role, kind in members
              if kind == 1 and (member_role or 'outer') == role and ref in ways]
    missing = [ref for ref, member_role, kind in members
               if kind == 1 and (member_role or 'outer') == role and ref not in ways]
    rings, open_chains = [], []
    while chains:
        chain = chains.pop()
        while chain[0] != chain[-1]:
            match = next((i for i, part in enumerate(chains)
                          if chain[-1] in (part[0], part[-1])), None)
            if match is None:
                break
            part = chains.pop(match)
            if part[-1] == chain[-1]:
                part.reverse()
            chain.extend(part[1:])
        if chain[0] == chain[-1] and len(chain) >= 4:
            rings.append(chain)
        else:
            open_chains.append(chain)
    return rings, missing, open_chains


def bbox(points):
    return [min(p[0] for p in points), min(p[1] for p in points),
            max(p[0] for p in points), max(p[1] for p in points)]


def boxes_touch(a, b):
    return a[0] <= b[2] and a[2] >= b[0] and a[1] <= b[3] and a[3] >= b[1]


def on_segment(p, a, b):
    cross = (p[0]-a[0])*(b[1]-a[1]) - (p[1]-a[1])*(b[0]-a[0])
    return abs(cross) < 1e-13 and min(a[0], b[0])-1e-12 <= p[0] <= max(a[0], b[0])+1e-12 and min(a[1], b[1])-1e-12 <= p[1] <= max(a[1], b[1])+1e-12


def inside(point, ring):
    x, y = point
    result = False
    for a, b in zip(ring, ring[1:]):
        if on_segment(point, a, b):
            return True
        if (a[1] > y) != (b[1] > y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:
            result = not result
    return result


def intersects(a, b, c, d):
    def cross(p, q, r):
        return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
    if not boxes_touch(bbox([a, b]), bbox([c, d])):
        return False
    return (cross(a,b,c)*cross(a,b,d) <= 0 and cross(c,d,a)*cross(c,d,b) <= 0)


class Boundary:
    def __init__(self, rings):
        self.rings = rings
        self.bounds = bbox([p for ring in rings for p in ring])
        self.cells = defaultdict(list)
        self.latitude_bins = defaultdict(list)
        for ring in rings:
            for a, b in zip(ring, ring[1:]):
                for y in range(math.floor(min(a[1],b[1])*1000), math.floor(max(a[1],b[1])*1000)+1):
                    self.latitude_bins[y].append((a,b))
                bounds = bbox([a,b])
                for x in range(math.floor(bounds[0]*200),math.floor(bounds[2]*200)+1):
                    for y in range(math.floor(bounds[1]*200),math.floor(bounds[3]*200)+1):
                        self.cells[x,y].append((a,b))

    def contains(self, p):
        x, y = p
        if not (self.bounds[0] <= x <= self.bounds[2] and self.bounds[1] <= y <= self.bounds[3]):
            return False
        result = False
        for a,b in self.latitude_bins[math.floor(y*1000)]:
            if on_segment(p,a,b):
                return True
            if (a[1]>y)!=(b[1]>y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:
                result = not result
        return result

    def touches(self, coords, closed=False):
        if not boxes_touch(bbox(coords),self.bounds):
            return False
        if any(self.contains(p) for p in coords):
            return True
        for a,b in zip(coords,coords[1:]):
            bounds=bbox([a,b])
            for x in range(math.floor(bounds[0]*200),math.floor(bounds[2]*200)+1):
                for y in range(math.floor(bounds[1]*200),math.floor(bounds[3]*200)+1):
                    if any(intersects(a,b,c,d) for c,d in self.cells[x,y]):
                        return True
        return closed and any(inside(ring[0],coords) for ring in self.rings)


def polygon_touches(boundary, polygon):
    if not boundary.touches(polygon[0], True):
        return False
    if any(boundary.touches(ring, False) for ring in polygon):
        return True
    return any(inside(ring[0], polygon[0]) and not any(inside(ring[0], hole) for hole in polygon[1:])
               for ring in boundary.rings)


def feature_layer(tags, closed=False):
    if tags.get('building') not in (None,'no') or tags.get('building:part') not in (None,'no'):
        return 'buildings'
    if 'highway' in tags and tags.get('area') != 'yes':
        return 'roads'
    if 'railway' in tags:
        return 'railways'
    if 'waterway' in tags and not closed:
        return 'waterways'
    if closed:
        return 'areas'
    return 'other'


def collection(features):
    return {'type':'FeatureCollection','features':features}


def compressed_json(path, data):
    raw=(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n').encode()
    path.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    return {'path':path.name,'features':len(data['features']), 'bytes':path.stat().st_size,
            'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}


def extract(source, output):
    started=time.monotonic()
    print('Reading relations',flush=True)
    relations={ident:value for kind,ident,value in primitives(source,{4})}
    for ident in TARGETS:
        if ident not in relations:
            raise ValueError(f'Missing city boundary relation {ident}')
    print('Reading ways',flush=True)
    ways={ident:value for kind,ident,value in primitives(source,{3})}
    boundary_ids={}
    for ident in TARGETS:
        outer, missing, opened=stitch(relations[ident][1],ways,'outer')
        inner, imissing, iopened=stitch(relations[ident][1],ways,'inner')
        if missing or opened or imissing or iopened:
            raise ValueError(f'Incomplete administrative boundary {ident}')
        boundary_ids[ident]=outer+inner
    needed={node for rings in boundary_ids.values() for ring in rings for node in ring}
    print('Reading all source nodes for exhaustive boundary selection',flush=True)
    nodes={}
    pois=[]
    for kind,ident,(coords,tags) in primitives(source,{1,2}):
        nodes[ident]=coords
        if tags:
            pois.append((ident,coords,tags))
    if any(node not in nodes for node in needed):
        raise ValueError('Missing administrative boundary nodes')
    boundaries={ident:Boundary([[nodes[n] for n in ring] for ring in rings]) for ident,rings in boundary_ids.items()}
    # Inspect every source way, including long crossings with no node inside a city.
    candidate_ways=ways
    output.mkdir(parents=True,exist_ok=True)
    selected={ident:defaultdict(list) for ident in TARGETS}
    selected_ids={ident:set() for ident in TARGETS}
    warnings=[]
    print(f'Selecting exact boundary intersections from {len(candidate_ways)} ways',flush=True)
    for ident,(tags,refs) in candidate_ways.items():
        if len(refs)<2:
            continue
        missing=[n for n in refs if n not in nodes]
        if missing:
            warnings.append({'type':'missing_way_nodes','id':ident,'nodes':missing,'tags':tags,'scope':'source-wide; excluded from export because geometry cannot be resolved'})
            continue
        coords=[nodes[n] for n in refs]
        closed=len(refs)>=4 and refs[0]==refs[-1] and tags.get('area')!='no' and not ('highway' in tags and tags.get('area')!='yes') and 'barrier' not in tags
        for city,boundary in boundaries.items():
            if boundary.touches(coords,closed):
                layer=feature_layer(tags,closed)
                feature={'type':'Feature','id':f'way/{ident}',
                         'properties':{'osm_type':'way','osm_id':ident,'tags':tags,'node_refs':refs},
                         'geometry':{'type':'Polygon' if closed else 'LineString',
                                     'coordinates':[coords] if closed else coords}}
                selected[city][layer].append(feature)
                selected_ids[city].add(ident)
    print('Assembling multipolygons and administrative areas',flush=True)
    for ident,(tags,members) in relations.items():
        if tags.get('type') not in ('multipolygon','boundary'):
            continue
        if tags.get('boundary')=='administrative' and int(tags.get('admin_level','99'))<=5 and ident not in TARGETS:
            continue
        way_refs=[ref for ref,role,kind in members if kind==1]
        if not any(any(ref in selected_ids[city] for ref in way_refs) for city in TARGETS):
            continue
        rings={}
        failure=False
        for role in ('outer','inner'):
            ids,missing,opened=stitch(members,ways,role)
            required={n for ring in ids for n in ring}
            if missing or opened or any(n not in nodes for n in required):
                warnings.append({'type':'incomplete_relation','id':ident,'tags':tags,'role':role,
                                 'missing_ways':missing,'open_chains':len(opened),
                                 'missing_nodes':sum(n not in nodes for n in required)})
                failure=True
                break
            rings[role]=[[nodes[n] for n in ring] for ring in ids]
        if failure or not rings['outer']:
            continue
        polygons=[[ring] for ring in rings['outer']]
        for hole in rings['inner']:
            owners=[polygon for polygon in polygons if inside(hole[0],polygon[0])]
            if len(owners)!=1:
                warnings.append({'type':'unassigned_inner_ring','id':ident})
                failure=True
                break
            owners[0].append(hole)
        if failure:
            continue
        for city,boundary in boundaries.items():
            if not any(polygon_touches(boundary, polygon) for polygon in polygons):
                continue
            layer='boundaries' if tags.get('boundary')=='administrative' else feature_layer(tags,True)
            selected[city][layer].append({'type':'Feature','id':f'relation/{ident}',
                'properties':{'osm_type':'relation','osm_id':ident,'tags':tags,
                              'members':[{'id':ref,'role':role,'type':kind} for ref,role,kind in members]},
                'geometry':{'type':'MultiPolygon','coordinates':polygons}})
    for ident,coords,tags in pois:
        for city,boundary in boundaries.items():
            if boundary.contains(coords):
                selected[city]['pois'].append({'type':'Feature','id':f'node/{ident}',
                    'properties':{'osm_type':'node','osm_id':ident,'tags':tags},
                    'geometry':{'type':'Point','coordinates':coords}})
    header=next(raw for kind,raw in blocks(source) if kind=='OSMHeader')
    header_fields=dict(fields(header))
    manifest={'version':1,'source':{'filename':source.name,'bundled':False,
              'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
              'replication_timestamp_utc':datetime.fromtimestamp(header_fields[32],timezone.utc).isoformat(),
              'provider':'https://download.openstreetmap.fr/extracts/asia/indonesia/jakarta.osm.pbf',
              'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors',
              'license_url':'https://opendatacommons.org/licenses/odbl/1-0/'},
              'crs':'OGC:CRS84','coordinate_order':['longitude','latitude'],
              'selection':'Complete source features intersecting administrative polygons; crossing features retain exterior coordinates.',
              'simplification':False,
              'game_projection':{'type':'local equirectangular','origin_lon_lat':[106.82,-6.24],'radius_m':6378137,'x':'east','y':'south','unit':'metre','note':'Suggested display/game transform. Exported coordinates remain source WGS84.'},
              'districts':[],'warnings':warnings}
    for city,slug in TARGETS.items():
        directory=output/slug
        directory.mkdir(exist_ok=True)
        layers={}
        for layer in ('roads','railways','waterways','buildings','areas','pois','boundaries','other'):
            features=sorted(selected[city][layer],key=lambda f:f['id'])
            layers[layer]=compressed_json(directory/f'{layer}.geojson.gz',collection(features))
        boundary_features=[f for f in selected[city]['boundaries'] if f['id']==f'relation/{city}']
        if len(boundary_features)!=1:
            raise ValueError(f'Missing exported city boundary {city}')
        (directory/'boundary.geojson').write_text(json.dumps(collection(boundary_features),separators=(',',':'),ensure_ascii=False)+'\n')
        manifest['districts'].append({'id':slug,'name':relations[city][0]['name'],
            'boundary_relation':city,'bounds':boundaries[city].bounds,'layers':layers})
        print(slug,{k:v['features'] for k,v in layers.items()},flush=True)
    (output/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(f'Extraction finished in {time.monotonic()-started:.1f}s; {len(warnings)} source-completeness warnings',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,required=True,help='Path to the separately supplied original PBF')
    parser.add_argument('--output',type=Path,default=OUTPUT)
    args=parser.parse_args()
    extract(args.source,args.output)
