export type AppRoute = 'overview'|'contracts'|'intelligence'|'wallet'|'transparency'|'settings';
export type ContractStatus = 'Active'|'Completed'|'Pending';
export interface MiningContract { id:string; name:string; algorithm:'Scrypt'; hashrate:number; unit:'MH/s'|'GH/s'; durationDays:number; startDate:string; endDate:string; priceLtc:string; status:ContractStatus; uptime:number; rewardsLtc:string; }
export interface LedgerEntry { id:string; type:'Reward'|'Deposit'|'Withdrawal'|'Contract'; date:string; amount:string; status:'Confirmed'|'Pending'|'Processing'; description:string; }
export interface NetworkSnapshot { ltcPriceUsd:number|null; hashrate:number|null; difficulty:number|null; blockHeight:number|null; updatedAt?:string; source?:string; }
export interface MiningScenario { hashrate:number; price:number; difficulty:number; uptime:number; maintenance:number; durationDays:number; }
export interface MiningEstimate { grossLtc:number; grossUsd:number; maintenanceUsd:number; netUsd:number; netLtc:number; assumptions:string[]; }
