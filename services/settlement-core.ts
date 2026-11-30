import 'server-only';
import {and,asc,eq,inArray,ne,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {ledgerEntries,ledgerTransactions,purchaseOrders,refunds,sellerEarnings,users,userRoles,wallets} from '../db/schema';
import {AccessError,isRole,requireRoles,type Actor} from '../lib/auth/permissions';
import {secretStorageReady} from '../lib/settings/secrets';
import {isTopupTestEnvironment} from './payments';
export type SettlementTx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Purchase=typeof purchaseOrders.$inferSelect;
export type Earning=typeof sellerEarnings.$inferSelect;
export function requireSettlementTest(){if(!isTopupTestEnvironment())throw new AccessError(503,'Thao tác tài chính này chỉ mở trên cơ sở dữ liệu kiểm thử cô lập đã được duyệt.');}
export function payoutOperationsEnabled() {
 return isTopupTestEnvironment() || (process.env.NODE_ENV==='production' &&
  process.env.CONSTRUCTION_AUTH_TEST!=='1' && process.env.SELLER_PAYOUT_LIVE_ENABLED==='1' &&
  Boolean(process.env.PAYOUT_PRIVATE_STORAGE_DIR?.trim()) && secretStorageReady());
}
export function requirePayoutOperations() {
 if(!payoutOperationsEnabled())throw new AccessError(503,'Chức năng rút tiền chưa sẵn sàng.');
}
export function payoutTransaction<T>(work:(tx:SettlementTx)=>Promise<T>){
 return settlementTransaction(work,requirePayoutOperations);
}
export async function settlementTransaction<T>(work:(tx:SettlementTx)=>Promise<T>,requireOperations=requireSettlementTest):Promise<T>{requireOperations();try{return await db.transaction(async tx=>{await tx.execute(sql`SET LOCAL lock_timeout='5s'`);await tx.execute(sql`SET LOCAL statement_timeout='15s'`);return work(tx);},{isolationLevel:'read committed'});}catch(error){let cause:unknown=error;for(let n=0;n<5&&cause&&typeof cause==='object';n++){const e=cause as {code?:string;cause?:unknown};if(e.code==='23505')throw new AccessError(409,'Yêu cầu hoặc bút toán đã tồn tại. Tải lại để đối chiếu, không ghi tiền lần nữa.');if(['55P03','57014','40P01','40001'].includes(e.code||''))throw new AccessError(503,'Giao dịch đang được xử lý. Tải lại và thử với cùng mã yêu cầu.');cause=e.cause;}throw error;}}
export async function settlementActor(tx:SettlementTx,actor:Actor,roles:readonly ('buyer'|'finance_operator'|'super_admin')[]){const [u]=await tx.select().from(users).where(eq(users.id,actor.id));const grants=await tx.select().from(userRoles).where(eq(userRoles.userId,actor.id));return requireRoles(u?{...u,roles:grants.map(g=>g.role).filter(isRole)}:null,roles);}
export async function lockSettlementPurchase(tx:SettlementTx,actor:Actor,id:string,finance:boolean){
 const [identity]=await tx.select().from(purchaseOrders).where(eq(purchaseOrders.id,id));if(!identity||!finance&&identity.buyerId!==actor.id)throw new AccessError(404,'Không tìm thấy giao dịch mua.');
 await tx.select({id:users.id}).from(users).where(inArray(users.id,[...new Set([actor.id,identity.buyerId,identity.sellerId])])).orderBy(asc(users.id)).for('update');
 await settlementActor(tx,actor,finance?['finance_operator','super_admin']:['buyer']);if(finance&&[identity.buyerId,identity.sellerId].includes(actor.id))throw new AccessError(403,'Không được tự xử lý tài chính cho giao dịch mua hoặc bán của mình.');
 const [order]=await tx.select().from(purchaseOrders).where(eq(purchaseOrders.id,id)).for('update');if(!order||order.buyerId!==identity.buyerId||order.sellerId!==identity.sellerId)throw new AccessError(409,'Giao dịch đã thay đổi, cần kiểm tra riêng.');
 if(order.pricePoints===0n)throw new AccessError(409,'Thông tin được mở miễn phí, không có POINT để hoàn hoặc giải phóng.');
 const [earning]=await tx.select().from(sellerEarnings).where(eq(sellerEarnings.purchaseId,id)).for('update');if(!earning)throw new AccessError(409,'Giao dịch chưa có hồ sơ thu nhập nhất quán.');return {order,earning};
}
export async function originalPurchaseProof(tx:SettlementTx,order:Purchase,earning:Earning,allowReversed=false,lock=true){
 if(order.buyerId===order.sellerId||order.pricePoints<=0n||order.feePoints<0n||order.sellerPoints<=0n||order.pricePoints!==order.feePoints+order.sellerPoints||earning.sellerId!==order.sellerId||earning.grossPoints!==order.pricePoints||earning.feePoints!==order.feePoints||earning.netPoints!==order.sellerPoints||!order.completedAt)throw new AccessError(409,'Giá, phí hoặc hồ sơ thu nhập lịch sử không nhất quán.');
 const query=tx.select().from(ledgerTransactions).where(and(eq(ledgerTransactions.referenceType,'purchase_order'),eq(ledgerTransactions.referenceId,order.id),eq(ledgerTransactions.transactionType,'project_purchase'),eq(ledgerTransactions.status,'posted'))).orderBy(asc(ledgerTransactions.id));const rows=await(lock?query.for('update'):query);
 if(rows.length!==1||rows[0].idempotencyKey!=='purchase:'+order.id||rows[0].postedAt?.getTime()!==order.completedAt.getTime())throw new AccessError(409,'Chưa xác minh được duy nhất một bút toán mua gốc hợp lệ.');const original=rows[0];
 const holdDays=original.metadata.holdDays;if(!Number.isSafeInteger(holdDays)||Number(holdDays)<0||Number(holdDays)>365||earning.heldUntil.getTime()-order.completedAt.getTime()!==Number(holdDays)*86400000||!Number.isSafeInteger(order.feeBps)||order.feeBps<0||order.feeBps>9999||order.pricePoints*BigInt(order.feeBps)/10000n!==order.feePoints)throw new AccessError(409,'Chưa xác minh được thời gian giữ hoặc phí đã chốt trên giao dịch gốc.');
 const entries=await tx.select({id:ledgerEntries.id,walletId:ledgerEntries.walletId,amount:ledgerEntries.amount,reversal:ledgerEntries.reversalOfEntryId,unit:wallets.unit,bucket:wallets.bucket,owner:wallets.userId,system:wallets.isSystem,code:wallets.accountCode}).from(ledgerEntries).innerJoin(wallets,eq(wallets.id,ledgerEntries.walletId)).where(eq(ledgerEntries.transactionId,original.id)).orderBy(asc(ledgerEntries.id));
 const buyer=entries.find(e=>!e.system&&e.owner===order.buyerId&&e.unit==='POINT'&&e.bucket==='available'&&e.amount===-order.pricePoints),seller=entries.find(e=>!e.system&&e.owner===order.sellerId&&e.unit==='POINT'&&e.bucket==='held'&&e.amount===order.sellerPoints),fee=entries.find(e=>e.system&&e.owner===null&&e.unit==='POINT'&&e.bucket==='platform_revenue'&&e.code==='SYS:POINT:platform_revenue'&&e.amount===order.feePoints);
 if(entries.length!==(order.feePoints>0n?3:2)||new Set(entries.map(e=>e.walletId)).size!==entries.length||entries.some(e=>e.reversal||e.unit!=='POINT')||!buyer||!seller||order.feePoints>0n&&!fee||entries.reduce((n,e)=>n+e.amount,0n)!==0n)throw new AccessError(409,'Các ví và dòng bút toán mua không khớp giao dịch lịch sử.');
 if(!allowReversed){const [reverse]=await tx.select({id:ledgerTransactions.id}).from(ledgerTransactions).where(and(eq(ledgerTransactions.reversalOfTransactionId,original.id),ne(ledgerTransactions.status,'failed')));if(reverse)throw new AccessError(409,'Bút toán mua đã có yêu cầu đảo; cần đối soát, chưa ghi thêm.');}
 return {original,entries,buyer,seller,fee};
}
export async function releaseProof(tx:SettlementTx,earning:Earning,order:Purchase,heldWalletId:string,allowReversed=false,lock=true){
 const query=tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey,'release:'+earning.id));const [ledger]=await(lock?query.for('update'):query);
 if(!ledger||ledger.status!=='posted'||ledger.transactionType!=='earning_release'||ledger.referenceType!=='seller_earning'||ledger.referenceId!==earning.id||ledger.postedAt?.getTime()!==earning.releasedAt?.getTime()||!ledger.postedAt||ledger.postedAt<earning.heldUntil||ledger.postedAt>new Date())throw new AccessError(409,'Thu nhập chưa có bút toán giải phóng hợp lệ để đối chiếu.');
 const entries=await tx.select({id:ledgerEntries.id,walletId:ledgerEntries.walletId,amount:ledgerEntries.amount,reversal:ledgerEntries.reversalOfEntryId,owner:wallets.userId,system:wallets.isSystem,unit:wallets.unit,bucket:wallets.bucket}).from(ledgerEntries).innerJoin(wallets,eq(wallets.id,ledgerEntries.walletId)).where(eq(ledgerEntries.transactionId,ledger.id));
 const held=entries.find(e=>e.walletId===heldWalletId&&e.amount===-earning.netPoints&&e.bucket==='held'),available=entries.find(e=>e.amount===earning.netPoints&&e.bucket==='available');
 if(entries.length!==2||!held||!available||held.walletId===available.walletId||entries.some(e=>e.reversal||e.owner!==order.sellerId||e.system||e.unit!=='POINT'))throw new AccessError(409,'Dòng bút toán giải phóng không khớp khoản thu.');
 if(!allowReversed){const [reversal]=await tx.select({id:ledgerTransactions.id}).from(ledgerTransactions).where(and(eq(ledgerTransactions.reversalOfTransactionId,ledger.id),ne(ledgerTransactions.status,'failed')));if(reversal)throw new AccessError(409,'Bút toán giải phóng đã có yêu cầu đảo, cần đối soát.');}
 return {ledger,entries,available,held};
}
export async function lockPointWallets(tx:SettlementTx,ids:string[],expected:{walletId:string;owner:string|null;bucket:string;system:boolean;code?:string}[]=[]){const rows=await tx.select().from(wallets).where(inArray(wallets.id,[...new Set(ids)])).orderBy(asc(wallets.id)).for('update');if(rows.length!==new Set(ids).size||rows.some(w=>w.unit!=='POINT')||expected.some(e=>{const w=rows.find(w=>w.id===e.walletId);return !w||w.userId!==e.owner||w.bucket!==e.bucket||w.isSystem!==e.system||e.code!==undefined&&w.accountCode!==e.code;}))throw new AccessError(409,'Ví nguồn đã thay đổi hoặc không nhất quán.');return rows;}
export async function postedPointBalance(tx:SettlementTx,walletId:string){const [row]=await tx.select({amount:sql<string>`COALESCE(sum(${ledgerEntries.amount}),0)::text`}).from(ledgerEntries).innerJoin(ledgerTransactions,eq(ledgerTransactions.id,ledgerEntries.transactionId)).where(and(eq(ledgerEntries.walletId,walletId),eq(ledgerTransactions.status,'posted')));return BigInt(row.amount);}
export async function mirrorLedger(tx:SettlementTx,actor:Actor,sourceId:string,entries:{id:string;walletId:string;amount:bigint}[],refundId:string,key:string,reason:string,now:Date,referenceType:'refund'|'withdrawal_request'='refund'){
 const [ledger]=await tx.insert(ledgerTransactions).values({transactionType:'reversal',referenceType,referenceId:refundId,idempotencyKey:key,reversalOfTransactionId:sourceId,reversalReason:reason,status:'pending',description:referenceType==='refund'?'Approved full POINT refund reversal':'Release seller withdrawal reservation',createdBy:actor.id,metadata:referenceType==='refund'?{refundId,policy:'full_point_refund_v1'}:{withdrawalId:refundId,policy:'withdrawal_release_v1',simulated:true}}).returning({id:ledgerTransactions.id});
 await tx.insert(ledgerEntries).values(entries.map(e=>({transactionId:ledger.id,walletId:e.walletId,amount:-e.amount,reversalOfEntryId:e.id})));await tx.update(ledgerTransactions).set({status:'posted',postedAt:now}).where(eq(ledgerTransactions.id,ledger.id));return ledger.id;
}
export async function completedRefundProof(tx:SettlementTx,refund:typeof refunds.$inferSelect,order:Purchase,earning:Earning){
 const proof=await originalPurchaseProof(tx,order,earning,true);const [ledger]=await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey,'refund:'+order.id)).for('update');
 if(refund.status!=='completed'||order.status!=='refunded'||earning.status!=='reversed'||refund.amountPoints!==order.pricePoints||!ledger||ledger.id!==refund.ledgerTransactionId||ledger.status!=='posted'||ledger.transactionType!=='reversal'||ledger.referenceType!=='refund'||ledger.referenceId!==refund.id||ledger.reversalOfTransactionId!==proof.original.id)throw new AccessError(409,'Hồ sơ hoàn POINT cần đối soát với bút toán thực tế. Không hoàn lại lần nữa.');
 const entries=await tx.select().from(ledgerEntries).where(eq(ledgerEntries.transactionId,ledger.id));if(entries.length!==proof.entries.length||proof.entries.some(e=>!entries.some(r=>r.reversalOfEntryId===e.id&&r.walletId===e.walletId&&r.amount===-e.amount)))throw new AccessError(409,'Bút toán hoàn POINT chưa khớp nguyên bản.');
 if(earning.releasedAt){const release=await releaseProof(tx,earning,order,proof.seller.walletId,true);const [undo]=await tx.select().from(ledgerTransactions).where(eq(ledgerTransactions.idempotencyKey,'refund:'+order.id+':release'));if(!undo||undo.status!=='posted'||undo.reversalOfTransactionId!==release.ledger.id||undo.referenceId!==refund.id)throw new AccessError(409,'Thiếu bút toán đảo khoản đã giải phóng.');}
 return ledger;
}
