"""Read OSM PBF data with Python's standard library (raw or zlib blobs)."""
import struct
import zlib


def varints(data):
    value = shift = 0
    for byte in data:
        value |= (byte & 127) << shift
        if byte < 128:
            yield value
            value = shift = 0
        else:
            shift += 7
    if shift:
        raise ValueError('Truncated protobuf varint')


def fields(data):
    pos = 0
    def integer():
        nonlocal pos
        value = shift = 0
        while pos < len(data):
            byte = data[pos]
            pos += 1
            value |= (byte & 127) << shift
            if byte < 128:
                return value
            shift += 7
        raise ValueError('Truncated protobuf field')
    while pos < len(data):
        key = integer()
        wire = key & 7
        if wire == 0:
            value = integer()
        elif wire == 2:
            size = integer()
            value = data[pos:pos + size]
            pos += size
        else:
            raise ValueError(f'Unsupported protobuf wire type {wire}')
        yield key >> 3, value


def signed(value):
    return (value >> 1) ^ -(value & 1)


def delta(data):
    total = 0
    for value in varints(data):
        total += signed(value)
        yield total


def blocks(path):
    with open(path, 'rb') as source:
        while prefix := source.read(4):
            if len(prefix) != 4:
                raise ValueError('Truncated PBF block length')
            header = dict(fields(source.read(struct.unpack('>I', prefix)[0])))
            blob = dict(fields(source.read(header[3])))
            if 1 in blob:
                content = blob[1]
            elif 3 in blob:
                content = zlib.decompress(blob[3])
                if len(content) != blob[2]:
                    raise ValueError('PBF raw size mismatch')
            else:
                raise ValueError('Unsupported PBF compression')
            yield header[1].decode(), content


def primitives(path, kinds):
    for kind, content in blocks(path):
        if kind != 'OSMData':
            continue
        parts = list(fields(content))
        string_table = next(value for key, value in parts if key == 1)
        strings = [value.decode('utf-8') for key, value in fields(string_table) if key == 1]
        metadata = {key: value for key, value in parts if key in (17, 19, 20)}
        granularity = metadata.get(17, 100)
        lat_offset, lon_offset = metadata.get(19, 0), metadata.get(20, 0)
        lat_offset = lat_offset - (1 << 64) if lat_offset >= (1 << 63) else lat_offset
        lon_offset = lon_offset - (1 << 64) if lon_offset >= (1 << 63) else lon_offset
        for key, group in parts:
            if key != 2:
                continue
            for record_kind, raw in fields(group):
                if record_kind not in kinds:
                    continue
                record = dict(fields(raw))
                if record_kind == 2:
                    # Dense nodes have parallel delta-coded id, latitude and longitude streams.
                    tag_values = iter(varints(record.get(10, b'')))
                    for node_id, lat, lon in zip(delta(record[1]), delta(record[8]), delta(record[9])):
                        tags = {}
                        for key in tag_values:
                            if key == 0:
                                break
                            tags[strings[key]] = strings[next(tag_values)]
                        yield 'node', node_id, ([(lon_offset + granularity * lon) * 1e-9,
                                                (lat_offset + granularity * lat) * 1e-9], tags)
                    continue
                tags = {strings[a]: strings[b] for a, b in zip(varints(record.get(2, b'')), varints(record.get(3, b'')))}
                if record_kind == 1:
                    yield 'node', signed(record[1]), ([(lon_offset + granularity * signed(record[9])) * 1e-9,
                                                       (lat_offset + granularity * signed(record[8])) * 1e-9], tags)
                elif record_kind == 3:
                    yield 'way', record[1], (tags, list(delta(record.get(8, b''))))
                elif record_kind == 4:
                    members = [(member, strings[role], member_type) for member, role, member_type in zip(
                        delta(record.get(9, b'')), varints(record.get(8, b'')), varints(record.get(10, b'')))]
                    yield 'relation', record[1], (tags, members)
