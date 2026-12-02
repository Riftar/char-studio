"""Small independently encoded regression cases for the bundled PBF reader."""
from pathlib import Path
import struct
import tempfile
import unittest
import zlib

from osm_pbf import fields, primitives, varints


def integer(value):
    result=bytearray()
    while value>127:
        result.append((value&127)|128)
        value>>=7
    result.append(value)
    return bytes(result)


def zigzag(value):
    return value*2 if value>=0 else -value*2-1


def field(key,value):
    if isinstance(value,int):
        return integer(key<<3)+integer(value)
    return integer((key<<3)|2)+integer(len(value))+value


def packed(values):
    return b''.join(integer(v) for v in values)


def block(kind,content,compressed):
    blob=field(2,len(content))+field(3,zlib.compress(content)) if compressed else field(1,content)
    header=field(1,kind.encode())+field(3,len(blob))
    return struct.pack('>I',len(header))+header+blob


class ReaderTests(unittest.TestCase):
    def test_dense_and_plain_nodes_way_order_and_relation_roles(self):
        strings=['','name','First','highway','residential','outer','type','multipolygon']
        table=b''.join(field(1,s.encode()) for s in strings)
        dense=(field(1,packed([zigzag(101),zigzag(2)]))+
               field(8,packed([zigzag(-62000000),zigzag(-10)]))+
               field(9,packed([zigzag(1068000000),zigzag(20)]))+
               field(10,packed([1,2,0,0])))
        plain=field(1,zigzag(200))+field(8,zigzag(-62000020))+field(9,zigzag(1068000040))
        way=(field(1,400)+field(2,packed([3]))+field(3,packed([4]))+
             field(8,packed([zigzag(101),zigzag(99),zigzag(-97)])))
        relation=(field(1,900)+field(2,packed([6]))+field(3,packed([7]))+
                  field(8,packed([5]))+field(9,packed([zigzag(400)]))+field(10,packed([1])))
        group=field(2,dense)+field(1,plain)+field(3,way)+field(4,relation)
        data=field(1,table)+field(2,group)
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'fixture.osm.pbf'
            for compressed in (False,True):
                path.write_bytes(block('OSMData',data,compressed))
                records=list(primitives(path,{1,2,3,4}))
                self.assertEqual([r[:2] for r in records],[('node',101),('node',103),('node',200),('way',400),('relation',900)])
                self.assertAlmostEqual(records[0][2][0][0],106.8)
                self.assertAlmostEqual(records[0][2][0][1],-6.2)
                self.assertAlmostEqual(records[1][2][0][1],-6.200001)
                self.assertEqual(records[0][2][1],{'name':'First'})
                self.assertEqual(records[1][2][1],{})
                self.assertEqual(records[3][2],({'highway':'residential'},[101,200,103]))
                self.assertEqual(records[4][2],({'type':'multipolygon'},[(400,'outer',1)]))

    def test_truncated_integers_fail(self):
        with self.assertRaises(ValueError):
            list(varints(b'\x80'))
        with self.assertRaises(ValueError):
            list(fields(b'\x08\x80'))


if __name__=='__main__':
    unittest.main()
