// Shared domain types for SilverHash.
// Product integrity: this layer contains models, methodology and types —
// never account, contract or transaction records. Live public data comes from
// ./live; operator inventory from ./catalog; account data from the platform
// database once provisioned. (Historical note:)
// preview data until live integrations are connected and verified. Live data
// must carry a source and timestamp before it is presented as real.

// The account app has four screens. Older hashes still resolve (see ALIASES in
// App.tsx) so existing links keep working.
export type AppRoute = 'dashboard' | 'deposit' | 'plans' | 'payouts' | 'account';

// ---- Legacy preview types (used by engine/contracts + integrations) ----
export type ContractStatus = 'Active' | 'Completed' | 'Pending';
export interface MiningContract { id:string; name:string; algorithm:'Scrypt'; hashrate:number; unit:'MH/s'|'GH/s'; durationDays:number; startDate:string; endDate:string; priceLtc:string; status:ContractStatus; uptime:number; rewardsLtc:string; }
export interface LedgerEntry { id:string; type:'Reward'|'Deposit'|'Withdrawal'|'Contract'; date:string; amount:string; status:'Confirmed'|'Pending'|'Processing'; description:string; }
export interface NetworkSnapshot { ltcPriceUsd:number|null; hashrate:number|null; difficulty:number|null; blockHeight:number|null; updatedAt?:string; source?:string; }
export interface MiningScenario { hashrate:number; price:number; difficulty:number; uptime:number; maintenance:number; durationDays:number; }
export interface MiningEstimate { grossLtc:number; grossUsd:number; maintenanceUsd:number; netUsd:number; netLtc:number; assumptions:string[]; }

// ---- Premium platform types ----
export type Scenario = 'bull' | 'base' | 'bear';

export interface Assumptions {
  hashrateHs: number;          // user hashrate in H/s
  ltcPriceUsd: number;
  difficulty: number;          // network difficulty
  uptimePct: number;           // 0..100
  maintenanceUsdPerDay: number;
  electricityUsdPerKwh: number;
  powerWatts: number;          // equipment draw
  durationDays: number;
}

export interface TermEstimate {
  dailyLtcAvg: number;
  dailyUsdAvg: number;
  termGrossLtc: number;
  termGrossUsd: number;
  termCostUsd: number;         // opex (maintenance + electricity)
  termNetUsd: number;          // gross - opex - upfront (if provided)
  termNetLtc: number;
  roiPct: number;              // net / total invested (upfront + opex)
  breakEvenDay: number | null; // day cumulative net crosses zero, null if none in term
  riskAdjustedNetUsd: number;  // scenario-weighted (base 50% / bull 30% / bear 20%)
  assumptions: string[];
}

export interface HealthFactors {
  uptimePct: number;
  consistencyPct: number;      // hashrate stability vs contracted
  acceptancePct: number;       // pool accepted shares
  payoutPct: number;           // payout consistency
  ageMonths: number;
}

export interface HealthFactorRow { key:string; label:string; value:number; weight:number; contribution:number; }
export interface HealthScore { score:number; grade:string; factors:HealthFactorRow[]; methodology:string; }

export interface Offer {
  id:string; name:string; tier:string;
  facilityId:string; equipment:string;
  hashrateGH:number; durationDays:number;
  priceUsd:number; maintenanceUsdPerDay:number;
  availabilityPct:number; historicalUptimePct:number; achievedHashratePct:number;
  energy:string;
}

export interface OfferEstimate {
  offer:Offer;
  termGrossLtc:number; termGrossUsd:number;
  costUsd:number; netUsd:number;
  roiPct:number; breakEvenDay:number|null; riskAdjustedNetUsd:number;
}

export interface PortfolioContract {
  id:string; name:string; tier:string;
  facilityId:string; equipment:string;
  hashrateHs:number;
  startedAt:string; endsAt:string;
  costUsd:number; maintenanceUsdPerDay:number;
  status:'active'|'pending'|'completed';
  health:HealthScore;
  achievedHashratePct:number;
  rewardsLtc:number;
}

export interface PortfolioAllocation { id:string; name:string; hashrateHs:number; sharePct:number; color:string; }
export interface PortfolioSummary {
  totalHashrateHs:number; totalCostUsd:number;
  allocation:PortfolioAllocation[];
  growthSeries:number[];
  expiring:{ id:string; name:string; endsAt:string; daysLeft:number }[];
  weightedUptimePct:number; avgHealth:number; projectedDailyLtc:number;
}

export interface StrategyResult {
  id:string; label:string; description:string;
  series:number[]; finalUsd:number; netUsd:number; notes:string[];
}

export interface NetworkPoint {
  day:string; priceUsd:number; difficulty:number; hashrateHs:number;
  blockHeight:number; avgBlockTimeS:number; mempoolPct:number; issuanceLtc:number;
}

export interface NetworkSeries {
  points:NetworkPoint[];
  latest:NetworkPoint;
  delta:{ price:number; difficulty:number; hashrate:number; mempool:number };
}

export interface Facility {
  id:string; name:string; region:string; country:string;
  mapX:number; mapY:number; // stylized map coordinates 0..100
  capacityTHs:number; equipment:string[]; energy:string;
  status:'illustrative'|'planned'|'maintenance';
  uptimePct:number; commissioned:string; note:string;
}

export interface ProofRecord {
  contractId:string; pool:string; workerId:string;
  poolHashrateHs:number; acceptedShares:number; rejectedShares:number; acceptancePct:number;
  uptimePct:number; facilityId:string; equipment:string;
  rewardEvents:{ date:string; ltc:number; txid:string }[];
  txRefs:string[]; chainVerified:number;
}

export interface WalletState {
  availableLtc:number; pendingLtc:number; lockedLtc:number;
  lifetimeDepositsLtc:number; lifetimeWithdrawalsLtc:number; lifetimeRewardsLtc:number;
  securityDelayHours:number;
}

export interface WalletTx {
  id:string; type:'Reward'|'Deposit'|'Withdrawal'|'Contract'|'Fee';
  date:string; amountLtc:number;
  status:'Confirmed'|'Pending'|'Processing'|'Failed';
  confirmations:number; requiredConfirmations:number;
  ref:string; note:string;
}

export interface SavedAddress { id:string; address:string; label:string; verified:boolean; addedAt:string; }

export interface Achievement {
  id:string; name:string; description:string; rule:string;
  tier:number; progress:number; target:number; unit:string; earned:boolean;
}

export interface LoyaltyTier { id:string; name:string; threshold:number; feeDiscountPct:number; perks:string[]; }

export interface AlertRule {
  id:string; label:string; description:string; enabled:boolean;
  channels:{ site:boolean; email:boolean; telegram:boolean };
}

export interface AccountPreview { handle:string; email:string; memberSince:string; tier:string; }