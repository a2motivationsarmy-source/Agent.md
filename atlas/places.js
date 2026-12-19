// radius in km. The camera orbits the target altitude (km) with a compass
// bearing, elevation angle and range. North is -Z and east is +X.
export const places = [
  {
    id:'horn', name:'马特洪峰', en:'Matterhorn', area:'瑞士 · 意大利', type:'雪山',
    lat:45.9763, lon:7.6586, radius:3.885, sun:120, snow:3.15, trees:2.25, aim:3.78, view:[34,2,3.05],
    story:'从东北面看，山脊像刀锋一样切开天空。转到侧面，留意积雪如何在裸露的岩壁间画出细线。'
  },
  {
    id:'lofoten', name:'罗弗敦群岛', en:'Lofoten', area:'挪威', type:'峡湾',
    lat:67.938, lon:13.073, radius:7.4, sun:142, snow:.67, trees:.38, aim:.16, water:.007, view:[117,11,4.1],
    story:'在北极圈内的雷讷，海水沿着冰川刻出的谷地伸入山间。从高处看，岛屿像一条被海水切开的山脉。'
  },
  {
    id:'fuji', name:'富士山', en:'Mount Fuji', area:'日本', type:'火山',
    lat:35.3606, lon:138.7274, radius:18.7, sun:119, snow:2.53, trees:2.28, aim:2.44, view:[55,7,9.3], eve:true,
    story:'远处的山体呈近乎对称的圆锥。抬高视角，山顶的火山口和从雪线向外延伸的放射状沟壑就会露出来。'
  },
  {
    id:'canyon', name:'科罗拉多大峡谷', en:'Grand Canyon', area:'美国', type:'峡谷',
    lat:36.105, lon:-112.091, radius:8, sun:260, aim:1.34, view:[159,14,3.95], eve:true,
    story:'科罗拉多河将高原切开，露出层层叠叠的红色岩壁。沿谷底转动视角，看支流怎样在两旁刻出迷宫。'
  },
  {
    id:'everest', name:'珠穆朗玛峰', en:'Mount Everest', area:'中国 · 尼泊尔', type:'雪山',
    lat:27.9881, lon:86.925, radius:17.5, sun:238, snow:5.95, aim:7.24, view:[228,6,8.7],
    story:'珠峰矗立在喜马拉雅山脉的高处。顺着西南面的冰川向上看，积雪覆盖的冰斗与陡峭暗色岩壁彼此交错。'
  },
  {
    id:'bora', name:'波拉波拉岛', en:'Bora Bora', area:'法属波利尼西亚', type:'海岛',
    lat:-16.5004, lon:-151.7415, radius:12.4, sun:65, trees:1.9, water:.001, aim:.14, view:[213,44,10.7],
    story:'一座古老火山的残峰立在环礁中央。沿着浅色潟湖绕一圈，可以看见海岛与外围礁环之间的距离。'
  },
  {
    id:'quito', name:'基洛托阿火山湖', en:'Quilotoa', area:'厄瓜多尔', type:'火山湖',
    lat:-.859, lon:-78.903, radius:6.7, sun:67, trees:3.95, water:3.509, aim:3.58, view:[110,38,3.6],
    story:'安第斯高原上一圈起伏的火山口，围住了一湖蓝绿色的水。把相机升高，就能看清湖岸和环形山脊。'
  },
  {
    id:'kili', name:'乞力马扎罗山', en:'Kilimanjaro', area:'坦桑尼亚', type:'火山',
    lat:-3.067, lon:37.355, radius:47, sun:226, snow:5.57, trees:3.04, aim:4.22, view:[139,6,12], eve:true,
    story:'从热带平原到高山荒漠，植被随高度一层层变化。转至山顶上方，寻找基博峰宽阔的火山口。'
  },
  {
    id:'milford', name:'米尔福德峡湾', en:'Milford Sound', area:'新西兰', type:'峡湾',
    lat:-44.627, lon:167.87, radius:13.1, sun:335, snow:1.58, trees:1.12, water:.007, aim:.72, view:[134,6,5.3],
    story:'冰川切出的深谷被塔斯曼海淹没，形成南岛西岸的峡湾。贴近水面回望，山崖几乎垂直入海。'
  }
];
