// Mining rewards.
//
// A customer's "mined today" and balance are real ledger entries, not a display
// estimate. Every completed hour, each active contract earns:
//
//   LTC per GH/s per hour = (block reward × blocks per day) / network hashrate / 24
//
// scaled by the contract's hashrate and reduced by the pool fee. The network
// hashrate is read live: if it cannot be read, nothing is credited and the run
// reports `network_hashrate_unavailable` — a reward is never invented.
//
// Posting is one balanced transaction per contract per hour, keyed
// `mining:<contract>:<YYYY-MM-DDTHH>`, so repeat runs (or two instances) cannot
// credit the same hour twice. The contract's share of that hour is prorated when
// it started or ended mid-hour.

export const MINING_REWARDS_ACCOUNT = "platform:ltc:mining_rewards";
export const DEFAULT_BLOCK_REWARD_LTC = 6.25;
export const DEFAULT_BLOCKS_PER_DAY = 576;

const HOUR_MS = 3_600_000;

/** Convert a contract hashrate to GH/s. Purchases store GH/s; be liberal here. */
export function toGigahash(hashrate, unit) {
  const value = Number(hashrate);
  if (!Number.isFinite(value) || value <= 0) return null;
  switch (String(unit || "GH/s").trim()) {
    case "KH/s": return value / 1_000_000;
    case "MH/s": return value / 1_000;
    case "GH/s": return value;
    case "TH/s": return value * 1_000;
    case "PH/s": return value * 1_000_000;
    default: return null;
  }
}

/**
 * Daily LTC earned by 1 GH/s at a given network hashrate (H/s).
 * Daily issuance is fixed by the chain: block reward × blocks per day.
 */
export function ltcPerGhPerDay({ networkHashrateHs, blockRewardLtc = DEFAULT_BLOCK_REWARD_LTC, blocksPerDay = DEFAULT_BLOCKS_PER_DAY }) {
  const networkGhs = Number(networkHashrateHs) / 1e9;
  if (!Number.isFinite(networkGhs) || networkGhs <= 0) return null;
  const dailyIssue = Number(blockRewardLtc) * Number(blocksPerDay);
  if (!Number.isFinite(dailyIssue) || dailyIssue <= 0) return null;
  return dailyIssue / networkGhs;
}

const round8 = (value) => Number(Number(value).toFixed(8));

/** The hour bucket that has just finished, as `[start, end)`. */
export function previousHour(now = new Date()) {
  const end = new Date(now);
  end.setUTCMinutes(0, 0, 0);
  const start = new Date(end.getTime() - HOUR_MS);
  return { start, end };
}

export const bucketKey = (contractId, start) => `mining:${contractId}:${start.toISOString().slice(0, 13)}`;

export class EmissionService {
  constructor({
    db,
    network,
    poolFeePct = Number(process.env.MINING_POOL_FEE_PCT ?? 3),
    blockRewardLtc = Number(process.env.MINING_BLOCK_REWARD_LTC || DEFAULT_BLOCK_REWARD_LTC),
    blocksPerDay = Number(process.env.MINING_BLOCKS_PER_DAY || DEFAULT_BLOCKS_PER_DAY),
    minAmountLtc = 0.00000001,
    logger = () => {}
  } = {}) {
    if (!db) throw new Error("EmissionService requires a db adapter");
    if (typeof network !== "function") throw new Error("EmissionService requires a network() reader");
    this.db = db;
    this.network = network;
    this.poolFeePct = Number.isFinite(poolFeePct) ? poolFeePct : 0;
    this.blockRewardLtc = Number.isFinite(blockRewardLtc) ? blockRewardLtc : DEFAULT_BLOCK_REWARD_LTC;
    this.blocksPerDay = Number.isFinite(blocksPerDay) ? blocksPerDay : DEFAULT_BLOCKS_PER_DAY;
    this.minAmountLtc = minAmountLtc;
    this.logger = logger;
  }

  summary() {
    return { contracts: 0, credited: 0, skipped: 0, totalLtc: 0, rate: null, needsReview: [], errors: [] };
  }

  /** Accrue the hour that just ended for every active contract. */
  async runOnce(now = new Date()) {
    const result = this.summary();

    let snapshot;
    try {
      snapshot = await this.network();
    } catch (err) {
      result.errors.push(`network_unavailable: ${err?.message || "unknown"}`);
      return result;
    }

    const perDay = ltcPerGhPerDay({
      networkHashrateHs: snapshot?.networkHashrateHs,
      blockRewardLtc: this.blockRewardLtc,
      blocksPerDay: this.blocksPerDay
    });
    if (perDay == null) {
      result.errors.push("network_hashrate_unavailable");
      return result;
    }

    const netOfFee = perDay * (1 - this.poolFeePct / 100);
    const perGhPerHour = netOfFee / 24;
    result.rate = {
      ltcPerGhPerDay: round8(perDay),
      ltcPerGhPerHour: round8(perGhPerHour),
      networkHashrateHs: Number(snapshot.networkHashrateHs),
      poolFeePct: this.poolFeePct,
      blockRewardLtc: this.blockRewardLtc,
      blocksPerDay: this.blocksPerDay,
      source: snapshot.source ?? null
    };

    const { start, end } = previousHour(now);
    let contracts = [];
    try {
      contracts = await this.db.listActiveContractsAll();
    } catch (err) {
      result.errors.push(`list_contracts_failed: ${err?.message || "unknown"}`);
      return result;
    }
    result.contracts = contracts.length;

    for (const contract of contracts) {
      const gh = toGigahash(contract.hashrate, contract.hashrate_unit);
      if (gh == null) {
        result.needsReview.push({ contractId: contract.id, reason: "unknown_hashrate_unit", unit: contract.hashrate_unit });
        result.skipped += 1;
        continue;
      }

      // Clamp the hour to the contract's own life.
      const startsAt = contract.starts_at ? new Date(contract.starts_at) : null;
      const endsAt = contract.ends_at ? new Date(contract.ends_at) : null;
      const from = startsAt && startsAt > start ? startsAt : start;
      const to = endsAt && endsAt < end ? endsAt : end;
      const overlapMs = to.getTime() - from.getTime();
      if (overlapMs <= 0) {
        result.skipped += 1;
        continue;
      }

      const share = overlapMs / HOUR_MS;
      const amount = round8(gh * perGhPerHour * share);
      if (!(amount > 0) || amount < this.minAmountLtc) {
        result.skipped += 1;
        continue;
      }

      const key = bucketKey(contract.id, start);
      const already = await this.db.getLedgerTransaction(key);
      if (already) {
        result.skipped += 1;
        continue;
      }

      const rewardsAccount = await this.db.ensureAccount({
        code: MINING_REWARDS_ACCOUNT,
        accountType: "expense"
      });
      const userAccount = await this.db.ensureAccount({
        code: `user:${contract.user_id}:ltc`,
        accountType: "liability",
        ownerUserId: contract.user_id
      });

      try {
        const transactionId = await this.db.postLedger({
          idempotencyKey: key,
          eventType: "mining_reward",
          asset: "LTC",
          entries: [
            { account_id: rewardsAccount.id, direction: "debit", amount: amount.toFixed(8), user_id: contract.user_id },
            { account_id: userAccount.id, direction: "credit", amount: amount.toFixed(8), user_id: contract.user_id }
          ],
          metadata: {
            contract_id: contract.id,
            user_id: contract.user_id,
            hashrate_gh: round8(gh),
            hour: start.toISOString(),
            ltc_per_gh_per_day: result.rate.ltcPerGhPerDay,
            network_hashrate_hs: result.rate.networkHashrateHs,
            pool_fee_pct: this.poolFeePct,
            prorated: share < 1 ? round8(share) : null
          }
        });
        result.credited += 1;
        result.totalLtc = round8(result.totalLtc + amount);
        this.logger(`mining reward ${amount.toFixed(8)} LTC for contract ${contract.id} hour ${start.toISOString()} (${transactionId})`);
      } catch (err) {
        result.errors.push(`${contract.id}: ${err?.message || "unknown"}`);
      }
    }

    return result;
  }

  /** Interval driver with overlap protection; returns a stop function. */
  start({ intervalMs = 600_000 } = {}) {
    let running = false;
    let stopped = false;
    const tick = async () => {
      if (running || stopped) return;
      running = true;
      try {
        const summary = await this.runOnce();
        if (summary.errors.length) this.logger(`mining rewards: ${summary.errors.join("; ")}`);
      } catch (err) {
        this.logger(`mining rewards failed: ${err?.message || "unknown"}`);
      } finally {
        running = false;
      }
    };
    const timer = setInterval(tick, intervalMs);
    if (typeof timer.unref === "function") timer.unref();
    tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }
}
