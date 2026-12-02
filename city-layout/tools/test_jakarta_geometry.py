"""Selection cases where a bounding-box or vertex-only filter loses real geometry."""
import unittest
from extract_jakarta import Boundary, polygon_touches, stitch


class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.boundary=Boundary([[[0,0],[1,0],[1,1],[0,1],[0,0]]])

    def test_crossing_without_any_inside_vertex(self):
        self.assertTrue(self.boundary.touches([[-1,.5],[2,.5]]))
        self.assertFalse(self.boundary.touches([[-1,2],[2,2]]))

    def test_enclosing_polygon_and_excluded_hole(self):
        outer=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-2]]
        hole=[[-1,-1],[1.5,-1],[1.5,1.5],[-1,1.5],[-1,-1]]
        self.assertTrue(polygon_touches(self.boundary,[outer]))
        self.assertFalse(polygon_touches(self.boundary,[outer,hole]))
        partial_hole=[[-1,-1],[.5,-1],[.5,.5],[-1,.5],[-1,-1]]
        self.assertTrue(polygon_touches(self.boundary,[outer,partial_hole]))

    def test_reverse_member_order_and_incomplete_ring(self):
        ways={1:({},[1,2]),2:({},[3,2]),3:({},[3,4]),4:({},[1,4])}
        rings,missing,opened=stitch([(i,'outer',1)for i in ways],ways,'outer')
        self.assertEqual(len(rings),1)
        self.assertEqual(set(rings[0]),{1,2,3,4})
        self.assertEqual(missing,[])
        self.assertEqual(opened,[])
        self.assertTrue(stitch([(1,'outer',1)],ways,'outer')[2])


if __name__=='__main__':
    unittest.main()
