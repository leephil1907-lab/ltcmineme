import type { MiningScenario, MiningEstimate } from './types';
/** Estimate only. This is not a payout calculation and must not be used as a financial promise. */
export function estimateMining(s:MiningScenario):MiningEstimate {
 const safeDifficulty=Math.max(1,s.difficulty);
 // Scrypt network reward model uses a simplified hash-rate/difficulty relationship.
 const networkShare=Math.max(0,s.hashrate)/(safeDifficulty*1e6);
 const dailyBlocks=1440/2.5;
 const grossLtc=networkShare*dailyBlocks*12.5*Math.max(0,Math.min(100,s.uptime))/100*Math.max(0,s.durationDays);
 const grossUsd=grossLtc*Math.max(0,s.price);
 const maintenanceUsd=Math.max(0,s.maintenance)*Math.max(0,s.durationDays);
 const netUsd=grossUsd-maintenanceUsd;
 return {grossLtc:grossLtc,grossUsd,maintenanceUsd,netUsd,netLtc:s.price>0?netUsd/s.price:0,assumptions:['Simplified proportional hashrate model','Network difficulty is user-supplied','LTC price is a scenario assumption','Fees, pool variance and reward adjustments excluded']};
}
export const formatNumber=(n:number,maximumFractionDigits=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits}).format(n);
export const formatUsd=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
