# GeoTrace · Site plan review

[Open GeoTrace](https://samuelnnorto-crypto.github.io/geotrace-gis/) · [中文演示](https://samuelnnorto-crypto.github.io/geotrace-gis/?lang=zh) · [中文说明](#中文说明)

Check small site drawings before moving geometry between a GIS and a CAD application. Review the individual boundaries, read projected measurements and download a table of issues. The files you open stay in your browser.

![GeoTrace showing four parcels, a track and two stations at the fictional Alder Bend site](docs/preview.png)

## A two-minute handover

1. Open the sample and choose **Review issues**. Mill orchard has a repeated vertex. Meadow lot has a clockwise exterior ring. Select either finding to zoom in.
2. Open **Export** to save the current CSV. Resolve the two findings with **Apply safe fixes**. You can undo the edit or export a working copy in GeoJSON or DXF.
3. Reopen the exported DXF. Check that the zone is **32N** and confirm the drawing units are metres. Compare the four parcel areas and the track length with the values below.

| Feature | Expected grid measurement, rounded |
| --- | ---: |
| West pasture | 13,757 m² |
| Mill orchard | 20,568 m² |
| East terrace | 14,593 m² |
| Meadow lot | 14,645 m² |
| Sum of parcel areas | 63,563 m² |
| Access track | 592.09 m |

Alder Bend is fictional. The [input GeoJSON](samples/alder-bend.geojson) includes the two issues. The [exchange DXF](samples/alder-bend.dxf) contains the corrected geometry. The hand-drawn terrain is generated only for this sample and carries no geographic information.

## Supported exchange

- **GeoJSON** accepts a WGS84 Feature or FeatureCollection with longitude first, two coordinates per position, and Point, LineString or single-ring Polygon geometry. A working copy can close an open ring, remove consecutive duplicate points and correct exterior winding. Review any new closing edge. Self-intersections and degenerate features need a source edit.
- **Grid measurements** use WGS84 UTM, with a simple six-degree zone selected by longitude. Keep the site within one strip and one hemisphere between 80°S and 84°N. Special zone boundaries are outside scope. The area total adds individual parcels, including any overlap. This tool does not establish ownership, survey precision or topology between neighbouring parcels.
- **ASCII DXF** accepts flat model-space POINT, LINE and straight LWPOLYLINE geometry. Specify the UTM zone and confirm metre units. The AC1015 export carries geometry and uppercased layers. Keep the GeoJSON for feature IDs, names and properties. A zone comment helps on re-import, but other CAD tools may remove it.
- **Input limits** are 2 MB, 300 features, 6,000 positions, 900 positions per boundary and a 30 km bounding-box diagonal. Layer names use 1–60 ASCII letters, digits, underscores or hyphens. Split complex drawings before import.

## Reproduce the checks

Open `index.html` directly, or serve the repository with `python -m http.server 8000 --bind 127.0.0.1`. No build step is required. These commands were tested with Node.js 24 and Python 3.12 in an isolated environment.

```sh
node --test tests/geometry.test.cjs
python -m pip install pyproj ezdxf shapely playwright
python tests/independent.py
python -m playwright install chromium firefox webkit
python tests/flow.py
```

The Node suite exercises repairs, rejected inputs and format round trips. The [independent check](tests/independent.py) reads the DXF with ezdxf, projects the source with pyproj and checks shape, area and length with Shapely. All seven pairs agreed within the script’s numerical tolerances. Run `node tools-sample.cjs` to recreate both sample files and the embedded sample.

Generated with Codex assistance using synthetic data. Local assets include [Proj4js](https://github.com/proj4js/proj4js) 2.23.1, wkt-parser, mgrs, Manrope and IBM Plex Mono. Their notices are in [assets](assets/).

---

## 中文说明

[打开中文版](https://samuelnnorto-crypto.github.io/geotrace-gis/?lang=zh) · [查看源数据](samples/alder-bend.geojson) · [查看修复后的 DXF](samples/alder-bend.dxf)

GeoTrace 用于 GIS 与 CAD 之间的小场地图形交接。你可以逐项检查地块边界、读取投影面积和长度，导出带问题记录的 CSV。导入的文件在浏览器内处理。

### 用示例走一遍

1. 打开虚构场地“桤木河湾”，点“逐项复核”。磨坊果园有一个连续重复的顶点，草甸地块的外环方向为顺时针。点击每条记录即可在图上定位。
2. 可先导出 CSV 留存原始问题。点“应用修复”后，可以撤销修改，或把工作副本导出为 GeoJSON 和 DXF。
3. 重新导入 DXF，核对 UTM 32N（EPSG:32632）与米制单位。四块地的投影面积合计约 **63,563 平方米**，道路长约 **592.09 米**。示例地形由程序绘制，仅用作背景。

### 适用范围

- GeoJSON 使用 WGS84 经度、纬度顺序，支持二维点、折线和单外环多边形。可删除连续重复点、闭合边界和调整环方向。闭合后需检查新增边。自相交或退化要素需要回到源文件修改。
- 投影按经度每 6° 分带，场地须在南纬 80° 至北纬 84° 之间，位于同一带及同一半球。未处理特殊分带。面积按地块求和，重叠部分会重复计算。工具仅检查单个要素，不能替代测绘或权属复核。
- ASCII DXF 支持以米为单位的平面 POINT、LINE 和直线段 LWPOLYLINE。导出的 AC1015 文件保留几何和大写图层名。需要保留编号、名称和属性时，请同时保存 GeoJSON。其他 CAD 软件可能会移除分带注释。
- 单文件上限 2 MB、300 个要素、6,000 个坐标点，单个多边形至多 900 个点，外包框对角线不超过 30 千米。图层名可用 1–60 个英文字母、数字、下划线或短横线。

### 复核方法

直接打开 `index.html` 即可使用。按上方命令运行几何单测、独立复核和三款浏览器的流程测试。独立复核分别用 pyproj 投影、ezdxf 读取和 Shapely 比较，7 个要素均通过数值容差检查。该结果衡量坐标转换的一致性，不能推断实地测量精度。作品由 Codex 辅助开发，数据均为虚构。
