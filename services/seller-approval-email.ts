import 'server-only';
import {getEmailDelivery} from '../lib/settings/email';
import {publicOrigin} from '../lib/site/seo';
import {sendResendNotification} from '../lib/notifications/email-templates';
import {processNotificationEmails} from './notification-email';

const live=()=>process.env.NODE_ENV==='production'&&process.env.CONSTRUCTION_AUTH_TEST!=='1';
export async function deliverSellerApprovalEmails() {
  if(!live())return;
  try {
    const origin=publicOrigin(),settings=await getEmailDelivery();
    if(!origin||!settings){console.warn('[account-email] CONFIGURATION_REQUIRED');return;}
    const stats=await processNotificationEmails({operationalOnly:true,origin,from:settings.from,limit:3,
      deliver:(payload,key)=>sendResendNotification(settings.apiKey,payload,key)});
    if(Object.values(stats).some(Boolean))console.info('[account-email] RESULT',stats);
  }catch {console.warn('[account-email] RETRY_PENDING');}
}
const state=globalThis as typeof globalThis & {sellerApprovalEmailStarted?:boolean};
export function startSellerApprovalEmails() {
  if(!live()||state.sellerApprovalEmailStarted)return;
  state.sellerApprovalEmailStarted=true;
  async function tick(){try{await deliverSellerApprovalEmails();}finally{setTimeout(()=>void tick(),60000).unref();}}
  console.info('[account-email] ENABLED');
  void tick();
}
