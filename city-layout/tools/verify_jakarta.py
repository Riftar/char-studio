"""Verify source fidelity and consistency of the two-city Jakarta extraction."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path

from extract_jakarta import OUTPUT, inside
from osm_pbf import primitives


def verify(output=OUTPUT, source=None):
    manifest=json.loads((output/'manifest.json').read_text())
    if source is not None:
        assert hashlib.sha256(source.read_bytes()).hexdigest()==manifest['source']['sha256']
    assert {d['boundary_relation'] for d in manifest['districts']}=={7625977,5802438}
    node_coordinates={}
    source_ways={}
    counts=Counter()
    for city in manifest['districts']:
        boundary=json.loads((output/city['id']/'boundary.geojson').read_text())
        assert boundary['features'][0]['id']==f"relation/{city['boundary_relation']}"
        city_ids=set()
        for layer,info in city['layers'].items():
            path=output/city['id']/info['path']
            assert hashlib.sha256(path.read_bytes()).hexdigest()==info['sha256']
            payload=json.loads(gzip.decompress(path.read_bytes()))
            assert len(payload['features'])==info['features']
            for feature in payload['features']:
                ident=feature['id']
                assert ident not in city_ids,(city['id'],ident)
                city_ids.add(ident)
                properties=feature['properties']
                geometry=feature['geometry']
                assert ident==f"{properties['osm_type']}/{properties['osm_id']}"
                kind=geometry['type']
                if kind in ('Polygon','MultiPolygon'):
                    polygons=geometry['coordinates'] if kind=='MultiPolygon' else [geometry['coordinates']]
                    for polygon in polygons:
                        assert polygon and len(polygon[0])>=4
                        for ring in polygon:
                            assert ring[0]==ring[-1] and len(ring)>=4
                        for hole in polygon[1:]:
                            assert inside(hole[0],polygon[0])
                if properties['osm_type']=='way':
                    coords=geometry['coordinates'][0] if kind=='Polygon' else geometry['coordinates']
                    refs=properties['node_refs']
                    assert len(coords)==len(refs)
                    source_ways[properties['osm_id']]=(properties['tags'],refs)
                    for ref,point in zip(refs,coords):
                        if ref in node_coordinates:
                            assert node_coordinates[ref]==point,'Conflicting shared-node coordinates'
                        node_coordinates[ref]=point
                elif kind=='Point':
                    node_coordinates[properties['osm_id']]=geometry['coordinates']
            counts[layer]+=len(payload['features'])
        assert city['layers']['roads']['features']>1000
        assert city['layers']['buildings']['features']>1000
        print(city['id'],'artifact hashes, unique IDs, rings and coordinate references verified',flush=True)
    archived=json.loads((output/'verification.json').read_text())
    assert archived['source_sha256']==manifest['source']['sha256']
    assert archived['verified_unique_ways']==len(source_ways)
    assert archived['verified_unique_nodes']==len(node_coordinates)
    assert archived['layer_totals']==dict(counts)
    if source is None:
        print('Offline artifact checks passed. Archived source-verification counts agree with the bundled layers.',flush=True)
        return
    verified_ways=set()
    for kind,ident,value in primitives(source,{3}):
        if ident in source_ways:
            assert value==source_ways[ident],f'Changed way tags or node order {ident}'
            verified_ways.add(ident)
    assert verified_ways==set(source_ways)
    verified_nodes=set()
    for kind,ident,(coords,tags) in primitives(source,{1,2}):
        if ident in node_coordinates:
            assert coords==node_coordinates[ident],f'Changed source coordinates {ident}'
            verified_nodes.add(ident)
    assert verified_nodes==set(node_coordinates)
    print(f'Exact source comparison passed for {len(verified_ways):,} unique ways and {len(verified_nodes):,} nodes.',flush=True)
    print('Layer totals across both city exports',dict(counts),flush=True)
    report={'source_sha256':manifest['source']['sha256'],'verified_unique_ways':len(verified_ways),'verified_unique_nodes':len(verified_nodes),'coordinate_comparison':'exact decoded source coordinates','way_comparison':'exact tags and ordered node references','artifact_hashes':'passed','rings':'closed with contained holes','source_warnings':len(manifest['warnings']),'layer_totals':dict(counts)}
    (output/'verification.json').write_text(json.dumps(report,indent=2)+'\n')
    print(f"Source completeness warnings: {len(manifest['warnings'])}; inspect manifest.json.",flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=OUTPUT)
    parser.add_argument('--source',type=Path,help='Optional external PBF for a new source comparison')
    args=parser.parse_args()
    verify(args.output,args.source)
