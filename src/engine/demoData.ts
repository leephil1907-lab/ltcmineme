import type { MiningContract, LedgerEntry } from './types';
/** Clearly marked sample-only data for the UI preview. */
export const previewContracts:MiningContract[]=[
 {id:'CT-2048',name:'Scrypt Core 90',algorithm:'Scrypt',hashrate:860,unit:'MH/s',durationDays:90,startDate:'2026-10-14',endDate:'2027-01-12',priceLtc:'0.3200',status:'Active',uptime:98.7,rewardsLtc:'0.01842'},
 {id:'CT-1982',name:'Scrypt Flex 30',algorithm:'Scrypt',hashrate:250,unit:'MH/s',durationDays:30,startDate:'2026-11-08',endDate:'2026-12-08',priceLtc:'0.0950',status:'Active',uptime:96.2,rewardsLtc:'0.00610'},
 {id:'CT-1760',name:'Scrypt Core 180',algorithm:'Scrypt',hashrate:1.4,unit:'GH/s',durationDays:180,startDate:'2026-07-20',endDate:'2027-01-16',priceLtc:'0.7200',status:'Active',uptime:99.1,rewardsLtc:'0.04280'},
];
export const previewLedger:LedgerEntry[]=[
 {id:'TX-58291',type:'Reward',date:'2026-11-30 14:22',amount:'+0.00042 LTC',status:'Confirmed',description:'Mining reward · CT-2048'},
 {id:'TX-58270',type:'Deposit',date:'2026-11-29 09:10',amount:'+0.10000 LTC',status:'Confirmed',description:'Wallet deposit'},
 {id:'TX-58188',type:'Contract',date:'2026-11-27 16:41',amount:'−0.09500 LTC',status:'Confirmed',description:'Contract purchase · CT-1982'},
 {id:'TX-58011',type:'Withdrawal',date:'2026-11-24 11:06',amount:'−0.02000 LTC',status:'Processing',description:'Withdrawal request'},
];
