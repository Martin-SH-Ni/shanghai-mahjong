/**
 * 可注入的随机源。
 *
 * 洗牌、发牌等需要随机性的环节一律通过参数接收 `() => number`，
 * 这样测试可以传入带种子的确定性随机源，保证结果可复现。
 */

/** 32 位无符号整数取值范围 2^32，用于把 32 位状态归一化到 [0,1)。 */
const UINT32_RANGE = 4294967296;

/**
 * 创建带种子的确定性伪随机数发生器（mulberry32 算法）。
 *
 * 同一个 seed 必然产生完全相同的一串随机数，因此可用于：
 *   - 可复现的洗牌与牌局回放；
 *   - 需要稳定随机性的单元测试。
 *
 * @param seed 随机种子（任意整数，内部按 32 位无符号整数处理）
 * @returns 返回 [0, 1) 区间随机数的函数
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;

  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/**
 * 创建不可复现的随机源（基于 Math.random）。
 *
 * 用于正式对局：同样的调用不会产生同样的结果。
 *
 * @returns 返回 [0, 1) 区间随机数的函数
 */
export function createRandomRng(): () => number {
  return function next(): number {
    return Math.random();
  };
}
