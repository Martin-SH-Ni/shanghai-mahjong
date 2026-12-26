import { describe, it, expect } from 'vitest';
import {
  buildWall,
  countMap,
  createWall,
  dealWall,
  isRedDragon,
  shuffle,
  sortTiles,
  tileCount,
  tileKey,
  tileLabel,
  type Tile,
} from '../src/tiles/index';

const SUITS = ['m', 'p', 's'] as const;
const HONORS = ['E', 'S', 'W', 'N', 'C', 'F', 'P'] as const;

/** 独立实现的规范顺序位次：万 → 筒 → 条 → 东南西北中发白 */
function orderIndex(t: Tile): number {
  if (t.type === 'suit') return SUITS.indexOf(t.suit) * 9 + (t.rank - 1);
  return 27 + HONORS.indexOf(t.honor);
}

/** 可复现的伪随机数发生器（每次调用返回全新实例） */
function makeRng(seed0: number): () => number {
  let seed = seed0;
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

/** 规范 key 序列（每种 4 张） */
const CANONICAL_KEYS = [
  ...SUITS.flatMap((s) => Array.from({ length: 9 }, (_, i) => `${s}${i + 1}`)),
  ...HONORS,
];

describe('createWall', () => {
  it('长度 136，id 唯一且覆盖 0..135', () => {
    const wall = createWall();
    expect(wall.length).toBe(136);

    const ids = wall.map((t) => t.id);
    expect(new Set(ids).size).toBe(136);
    expect([...ids].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 136 }, (_, i) => i),
    );
  });

  it('按固定顺序：万 0..35 / 筒 36..71 / 条 72..107 / 字牌 108..135', () => {
    const wall = createWall();
    const byId = new Map(wall.map((t) => [t.id, t]));

    for (let r = 1; r <= 9; r++) {
      for (let k = 0; k < 4; k++) {
        const m = byId.get((r - 1) * 4 + k)!;
        expect(m.type).toBe('suit');
        if (m.type === 'suit') {
          expect(m.suit).toBe('m');
          expect(m.rank).toBe(r);
        }
        const p = byId.get(36 + (r - 1) * 4 + k)!;
        expect(p.type).toBe('suit');
        if (p.type === 'suit') {
          expect(p.suit).toBe('p');
          expect(p.rank).toBe(r);
        }
        const s = byId.get(72 + (r - 1) * 4 + k)!;
        expect(s.type).toBe('suit');
        if (s.type === 'suit') {
          expect(s.suit).toBe('s');
          expect(s.rank).toBe(r);
        }
      }
    }

    const honorExpect: Array<[string, number]> = [
      ['E', 108],
      ['S', 112],
      ['W', 116],
      ['N', 120],
      ['C', 124],
      ['F', 128],
      ['P', 132],
    ];
    for (const [honor, base] of honorExpect) {
      for (let k = 0; k < 4; k++) {
        const h = byId.get(base + k)!;
        expect(h.type).toBe('honor');
        if (h.type === 'honor') expect(h.honor).toBe(honor);
      }
    }
  });

  it('每种牌恰好 4 张', () => {
    const counts = countMap(createWall());
    expect(counts.size).toBe(34);
    for (const n of counts.values()) expect(n).toBe(4);
  });
});

describe('红中', () => {
  it('中牌 4 张里恰有 1 张是红中，且 id === 126', () => {
    const dragons = createWall().filter(
      (t) => t.type === 'honor' && t.honor === 'C',
    );
    expect(dragons.length).toBe(4);

    const reds = dragons.filter(isRedDragon);
    expect(reds.length).toBe(1);
    expect(reds[0].id).toBe(126);
  });

  it('非中牌不是红中', () => {
    for (const t of createWall()) {
      if (t.type === 'honor' && t.honor === 'C') continue;
      expect(isRedDragon(t)).toBe(false);
    }
  });
});

describe('tileKey / tileLabel / tileCount', () => {
  it('tileKey 与 tileLabel 正确', () => {
    const wall = createWall();
    expect(tileKey(wall[0])).toBe('m1');
    expect(tileKey(wall[8])).toBe('m3');
    expect(tileKey(wall[32])).toBe('m9');
    expect(tileKey(wall[36])).toBe('p1');
    expect(tileKey(wall[72])).toBe('s1');
    expect(tileKey(wall[108])).toBe('E');
    expect(tileKey(wall[124])).toBe('C');

    expect(tileLabel(wall[0])).toBe('1万');
    expect(tileLabel(wall[36])).toBe('1筒');
    expect(tileLabel(wall[72])).toBe('1条');
    expect(tileLabel(wall[108])).toBe('东');
    expect(tileLabel(wall[112])).toBe('南');
    expect(tileLabel(wall[116])).toBe('西');
    expect(tileLabel(wall[120])).toBe('北');
    expect(tileLabel(wall[124])).toBe('中');
    expect(tileLabel(wall[126])).toBe('红中');
    expect(tileLabel(wall[128])).toBe('发');
    expect(tileLabel(wall[132])).toBe('白');
  });

  it('tileCount / countMap 统计同 key 张数', () => {
    const wall = createWall();
    expect(tileCount(wall[0])).toBe(4);

    const hand = [wall[0], wall[1], wall[36], wall[124]];
    expect(tileCount(wall[0], hand)).toBe(2);
    expect(tileCount(wall[36], hand)).toBe(1);

    const counts = countMap(hand);
    expect(counts.get('m1')).toBe(2);
    expect(counts.get('p1')).toBe(1);
    expect(counts.get('C')).toBe(1);
  });
});

describe('shuffle', () => {
  it('洗牌后元素集合不变、长度不变', () => {
    const wall = createWall();
    const s = shuffle(wall);

    expect(s.length).toBe(wall.length);
    expect([...s].map((t) => t.id).sort((a, b) => a - b)).toEqual(
      [...wall].map((t) => t.id).sort((a, b) => a - b),
    );
    expect(new Set(s.map((t) => t.id)).size).toBe(136);
  });

  it('不修改入参，且注入 rng 时结果可复现', () => {
    const wall = createWall();
    const before = wall.map((t) => t.id);
    const s = shuffle(wall);
    expect(wall.map((t) => t.id)).toEqual(before);
    expect(s).not.toBe(wall);

    const a = shuffle(wall, makeRng(42)).map((t) => t.id);
    const b = shuffle(wall, makeRng(42)).map((t) => t.id);
    expect(a).toEqual(b);
  });
});

describe('dealWall', () => {
  it('庄家 14 张，其余 13 张，手牌总数 53 张', () => {
    const wall = createWall();
    const { hands, doraIndicators } = dealWall(wall, 0, 4);

    expect(hands.length).toBe(4);
    expect(hands[0].length).toBe(14);
    expect(hands[1].length).toBe(13);
    expect(hands[2].length).toBe(13);
    expect(hands[3].length).toBe(13);

    const total = hands.reduce((n, h) => n + h.length, 0);
    expect(total).toBe(53);

    expect(doraIndicators.length).toBe(4);
    expect(doraIndicators.every((t) => t === undefined)).toBe(true);
  });

  it('任意庄家位置都正确，且发出的牌来自原牌墙且不重复', () => {
    const wall = createWall();
    for (const dealer of [0, 1, 2, 3]) {
      const { hands } = dealWall(wall, dealer, 4);
      expect(hands[dealer].length).toBe(14);
      expect(hands.reduce((n, h) => n + h.length, 0)).toBe(53);

      const dealt = hands.flat();
      expect(new Set(dealt.map((t) => t.id)).size).toBe(53);
      for (const t of dealt) {
        expect(wall.some((w) => w.id === t.id)).toBe(true);
      }
    }
  });

  it('牌不足时抛错', () => {
    expect(() => dealWall(createWall().slice(0, 52), 0, 4)).toThrow();
  });
});

describe('buildWall', () => {
  it('hands 长度 4，庄家 14 张其余 13 张，总发牌 53 张', () => {
    const { hands, dealerIndex } = buildWall();

    expect(hands.length).toBe(4);
    expect(dealerIndex).toBeGreaterThanOrEqual(0);
    expect(dealerIndex).toBeLessThan(4);
    expect(hands[dealerIndex].length).toBe(14);
    for (let i = 0; i < 4; i++) {
      if (i === dealerIndex) continue;
      expect(hands[i].length).toBe(13);
    }
    expect(hands.reduce((n, h) => n + h.length, 0)).toBe(53);
  });

  it('牌山 + 牌墙 = 83 张，总牌数守恒 136 张', () => {
    const { hands, wall, deadWall } = buildWall();

    expect(wall.length).toBe(69);
    expect(deadWall.length).toBe(14);
    expect(wall.length + deadWall.length).toBe(83);

    const dealt = hands.reduce((n, h) => n + h.length, 0);
    expect(dealt + wall.length + deadWall.length).toBe(136);

    const all = [...hands.flat(), ...wall, ...deadWall].map((t) => t.id);
    expect(new Set(all).size).toBe(136);
  });

  it('注入 rng 时结果可复现', () => {
    const a = buildWall(makeRng(7));
    const b = buildWall(makeRng(7));
    expect(a.dealerIndex).toBe(b.dealerIndex);
    expect(a.hands.flat().map((t) => t.id)).toEqual(
      b.hands.flat().map((t) => t.id),
    );
    expect(a.wall.map((t) => t.id)).toEqual(b.wall.map((t) => t.id));
    expect(a.deadWall.map((t) => t.id)).toEqual(b.deadWall.map((t) => t.id));
  });
});

describe('sortTiles', () => {
  it('sortTiles 后 key 单调有序', () => {
    const wall = createWall();
    const s = shuffle(wall);
    const sorted = sortTiles(s);

    for (let i = 1; i < sorted.length; i++) {
      expect(orderIndex(sorted[i - 1])).toBeLessThanOrEqual(
        orderIndex(sorted[i]),
      );
    }

    const expected = CANONICAL_KEYS.flatMap((k) => [k, k, k, k]);
    expect(sorted.map(tileKey)).toEqual(expected);
  });

  it('排序稳定且不修改入参', () => {
    const wall = createWall();
    const before = wall.map((t) => t.id);
    const sorted = sortTiles(wall);
    expect(wall.map((t) => t.id)).toEqual(before);
    expect(sorted).not.toBe(wall);
    expect(sortTiles(sorted).map((t) => t.id)).toEqual(sorted.map((t) => t.id));
  });
});
