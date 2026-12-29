"""Independent check of the committed exchange pair. Run from any directory."""

import json
from pathlib import Path
import ezdxf
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon

base = Path(__file__).resolve().parents[1] / "samples"
source = json.loads((base / "alder-bend.geojson").read_text(encoding="utf-8"))
document = ezdxf.readfile(base / "alder-bend.dxf")
audit = document.audit()
assert not audit.errors and not audit.fixes and document.units == 6
project = Transformer.from_crs(4326, 32632, always_xy=True)
total = 0
for feature, entity in zip(source["features"], document.modelspace(), strict=True):
    kind, coords = (feature["geometry"]["type"], feature["geometry"]["coordinates"])
    assert feature["properties"]["layer"] == entity.dxf.layer
    if kind == "Point":
        assert entity.dxftype() == "POINT"
        a, b = Point(project.transform(*coords)), Point(tuple(entity.dxf.location)[:2])
    else:
        shape = Polygon if kind == "Polygon" else LineString
        assert entity.dxftype() == "LWPOLYLINE" and entity.closed == (shape is Polygon)
        pts = coords[0] if shape is Polygon else coords
        a = shape([project.transform(*p) for p in pts])
        b = shape(entity.get_points("xy"))
    error = a.hausdorff_distance(b)
    assert b.is_valid and error < 0.00001
    assert abs(a.area - b.area) < 0.005 and abs(a.length - b.length) < 0.0001
    total += b.area
    print(f"{feature['id']}   {b.area:10.3f} m²   {b.length:7.3f} m   {error:.9f} m")
assert abs(total - 63563) < 0.005
