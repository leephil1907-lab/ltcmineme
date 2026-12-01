import type {NetworkSnapshot} from '../engine/types';
export type IntegrationHealth='connected'|'degraded'|'disconnected'|'not_configured';
export interface ProviderHealth {provider:string;health:IntegrationHealth;checkedAt:string;detail?:string;}
export interface MiningPoolWorker {workerId:string;hashrate:number;unit:string;acceptedShares:number;rejectedShares:number;lastShareAt?:string;}
export interface PoolSnapshot {poolName:string;observedAt:string;hashrate:number;unit:string;workers:MiningPoolWorker[];uptimePercent?:number;}
export interface MiningPoolProvider {id:string;health():Promise<ProviderHealth>;getAccountSnapshot(accountRef:string):Promise<PoolSnapshot>;}
export interface MarketDataProvider {id:string;health():Promise<ProviderHealth>;getLitecoinSnapshot():Promise<NetworkSnapshot>;}
export interface BlockchainProvider {id:string;health():Promise<ProviderHealth>;validateAddress(address:string):Promise<{valid:boolean;network:'mainnet'|'testnet';address:string}>;getTransaction(txid:string):Promise<{txid:string;confirmations:number;amountLtc:string;status:'pending'|'confirmed'|'failed'}>;}
export interface PaymentProvider {id:string;health():Promise<ProviderHealth>;createPayment(input:{reference:string;amount:string;currency:string}):Promise<{providerReference:string;status:'pending'|'paid'|'failed'}>;verifyPayment(reference:string):Promise<{paid:boolean;amount:string;currency:string}>;}
