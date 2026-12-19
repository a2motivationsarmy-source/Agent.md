# 世界地图数据与渲染

从仓库根目录运行 `python3 -m http.server 3000`，打开 [世界地图](http://localhost:3000/world.html)。所有资源都随站点提供，无需地图服务密钥。每个景点使用单独的高程网格，进入时才下载。直接访问 `world.html#fuji` 可以从富士山的黄昏开始。

拖动或使用方向键改变视角，使用双指、滚轮或加减键缩放。进入地形后可以切换光照、环绕、下载明信片或盖章。按 Esc 返回地球。WebGL 不可用时提供平面地图和预渲染图。

护照把盖章日期写入当前站点的 `localStorage`，键名为 `cat-atlas:stamp:<id>`。冒险页把奖励和已领取标记一起写入 `orange-knight:v1`。添加景点时需同步更新 `places.js`、同名的高程及预览文件和 `adventure.js` 的奖励名单。

## 建模与来源

- 地球表面采用 [NASA Blue Marble](https://visibleearth.nasa.gov/collection/1484/blue-marble) 的 [three-globe 示例版本](https://github.com/vasturiano/three-globe/blob/master/example/img/earth-blue-marble.jpg)。云层来自 [Three.js 行星示例](https://github.com/mrdoob/three.js/blob/dev/examples/textures/planets/earth_clouds_1024.png)。光照及云层为示意，不代表实时天气。
- 渲染引擎为 [Three.js r160](https://github.com/mrdoob/three.js/tree/r160)，使用 MIT 许可。交互地球借鉴 [three-globe](https://github.com/vasturiano/three-globe) 的球面标注，地形数据处理参考 [Heightmapper](https://github.com/tangrams/heightmapper)。
- 基础高程为 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium 瓦片。马特洪峰山体结合瑞士 [swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d) 2019 年 2 米网格，© Federal Office of Topography swisstopo。挪威、法属波利尼西亚和新西兰的局部高程结合 [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/)。完整署名见 [CREDITS.txt](CREDITS.txt)。
- 附近地表按各站坐标的本地米制比例重采样。每个 .dem 含 513 × 513 个点，按行从北到南、每行从西到东排列。每点的前两个字节是小端无符号整数，乘 0.25 后减 2000 得到米制高程。第三个字节是环境光遮蔽，最后一个字节的低、高四位分别为太阳高度角 39° 与 11° 下沿光源方向采样的可见度。places.js 中的 radius 是边长的一半，单位为千米。
- 网格经过重采样、去除孤立异常值和岸线平整。地表材质、雪线、浅海深浅色、植被、水位、光照和天空为程序模拟。景观用于游览，不适合测绘或导航。
