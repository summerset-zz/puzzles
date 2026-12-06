/**
 * 地图（奇闻之境）。
 *
 * 底图是客户端资源离线渲染后切成的 XYZ 瓦片（规格见 `.notes/MAP_TILES_SPEC.md`）。
 * 这个模块只放「数据类型 + 坐标换算 + 校验」，**不碰 Leaflet**，方便单测。
 *
 * 坐标有三层，换算只写在下面这几个函数里：
 * - 归一化 `(u, v)`：0…1，u 向右、v 向下，原点在图片左上角 —— **标注数据只存这个**；
 * - 瓦片像素 `(x, y)`：0…width / 0…height，等于 maxZoom 层；
 * - Leaflet 的 `(lat, lng)`：lat 向上，所以 `lat = height * (1 - v)`。
 */

export interface MapEntry {
  id: string;
  name: string;
  preview: string;
}

export interface MapIndex {
  maps: MapEntry[];
}

export interface MapBounds {
  min: [number, number, number];
  max: [number, number, number];
}

export interface MapManifest {
  id: string;
  name: string;
  tileSize: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
  maxZoom: number;
  preview?: string;
  bounds?: MapBounds;
  credit?: string;
}

export type PoiType = 'town' | 'poi' | 'npc' | 'puzzle' | 'chest' | 'note';

export const POI_TYPES: PoiType[] = ['town', 'poi', 'npc', 'puzzle', 'chest', 'note'];

export const POI_TYPE_LABELS: Record<PoiType, string> = {
  town: '城镇',
  poi: '地点',
  npc: 'NPC',
  puzzle: '谜题',
  chest: '宝箱',
  note: '备注',
};

export type PathKind = 'road' | 'river' | 'route' | 'boundary';

export const PATH_KINDS: PathKind[] = ['road', 'river', 'route', 'boundary'];

/** `type === 'puzzle'` 的 POI 能跳到哪几个谜题页。 */
export const PUZZLE_ROUTES = ['bloodcreate', 'lights', 'flowers', 'pipes', 'gems', 'mirrors'];

export interface MapPoi {
  id: string;
  u: number;
  v: number;
  type: PoiType;
  label: string;
  note?: string;
  /** `type === 'puzzle'` 时填谜题路由名，点它直接跳过去。 */
  puzzle?: string;
}

export interface MapPath {
  id: string;
  name: string;
  kind: PathKind;
  points: [number, number][];
  closed?: boolean;
}

export interface MapDoc {
  mapId: string;
  pois: MapPoi[];
  paths: MapPath[];
}

/** Leaflet 的地图范围：`[[0, 0], [height, width]]`（注意不是正方形）。 */
export function mapExtent(manifest: MapManifest): [[number, number], [number, number]] {
  return [
    [0, 0],
    [manifest.height, manifest.width],
  ];
}

/** 归一化坐标 → Leaflet 的 `[lat, lng]`。 */
export function toLatLng(manifest: MapManifest, u: number, v: number): [number, number] {
  return [manifest.height * (1 - v), manifest.width * u];
}

/** 一条折线的所有点。 */
export function toLatLngs(manifest: MapManifest, points: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length; i++) {
    out.push(toLatLng(manifest, points[i][0], points[i][1]));
  }
  return out;
}

/** 反向：图上某点 → 归一化坐标（编辑器要用）。 */
export function toUv(manifest: MapManifest, lat: number, lng: number): { u: number; v: number } {
  return {
    u: clamp01(lng / manifest.width),
    v: clamp01(1 - lat / manifest.height),
  };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * 站点里 `public/maps/...` 的绝对地址；`base` 传 `document.baseURI`。
 *
 * 不能用 `new URL()` 拼：它会把瓦片地址里的 `{z}` `{x}` `{y}` 百分号转义，
 * Leaflet 就认不出模板了。这里手工取目录。
 */
export function resolveMapUrl(base: string, path: string): string {
  const clean = base.split('#')[0].split('?')[0];
  const dir = clean.slice(0, clean.lastIndexOf('/') + 1);
  return dir + 'maps/' + path.replace(/^\/+/, '');
}

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

function checkPoint(where: string, point: [number, number], errors: string[]): void {
  if (!Array.isArray(point) || point.length !== 2) {
    errors.push(where + '：点必须是 [u, v]');
    return;
  }
  const u = point[0];
  const v = point[1];
  if (typeof u !== 'number' || typeof v !== 'number' || u < 0 || u > 1 || v < 0 || v > 1) {
    errors.push(where + '：坐标必须在 0…1 之间');
  }
}

/** 校验一份标注数据；返回错误列表（空数组 = 通过）。 */
export function validateMapDoc(doc: MapDoc): string[] {
  const errors: string[] = [];
  if (!doc || typeof doc !== 'object') return ['文件内容不是对象'];
  if (typeof doc.mapId !== 'string' || !ID_RE.test(doc.mapId)) errors.push('mapId 缺失或不是 slug');

  const seen = new Set<string>();
  const pois = Array.isArray(doc.pois) ? doc.pois : [];
  for (let i = 0; i < pois.length; i++) {
    const poi = pois[i];
    const where = 'pois[' + i + ']';
    if (!poi || typeof poi.id !== 'string' || !ID_RE.test(poi.id)) {
      errors.push(where + '：id 缺失或不是 slug');
    } else if (seen.has(poi.id)) {
      errors.push(where + '：id 重复（' + poi.id + '）');
    } else {
      seen.add(poi.id);
    }
    if (POI_TYPES.indexOf(poi?.type) < 0) errors.push(where + '：type 不认识（' + String(poi?.type) + '）');
    if (typeof poi?.label !== 'string' || !poi.label) errors.push(where + '：label 不能为空');
    checkPoint(where, [poi?.u, poi?.v], errors);
    if (poi?.puzzle !== undefined && poi.puzzle !== '') {
      if (PUZZLE_ROUTES.indexOf(poi.puzzle) < 0) errors.push(where + '：puzzle 只能是 ' + PUZZLE_ROUTES.join(' / '));
      if (poi.type !== 'puzzle') errors.push(where + '：只有 type=puzzle 才能带 puzzle 字段');
    }
  }

  const paths = Array.isArray(doc.paths) ? doc.paths : [];
  for (let i = 0; i < paths.length; i++) {
    const path = paths[i];
    const where = 'paths[' + i + ']';
    if (!path || typeof path.id !== 'string' || !ID_RE.test(path.id)) {
      errors.push(where + '：id 缺失或不是 slug');
    } else if (seen.has(path.id)) {
      errors.push(where + '：id 重复（' + path.id + '）');
    } else {
      seen.add(path.id);
    }
    if (PATH_KINDS.indexOf(path?.kind) < 0) errors.push(where + '：kind 不认识（' + String(path?.kind) + '）');
    const points = Array.isArray(path?.points) ? path.points : [];
    if (points.length < 2) errors.push(where + '：至少要有 2 个点');
    for (let k = 0; k < points.length; k++) checkPoint(where + '.points[' + k + ']', points[k], errors);
  }

  return errors;
}

export function emptyMapDoc(mapId: string): MapDoc {
  return { mapId: mapId, pois: [], paths: [] };
}
