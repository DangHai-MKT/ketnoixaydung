import {after} from 'next/server';
import {deliverSellerApprovalEmails} from '../../../../../../services/seller-approval-email';
import {requireApiActor,requireSameOrigin,accessErrorResponse} from '../../../../../../lib/auth/server';
import {manuallyApproveAccount} from '../../../../../../services/admin-users';
import {readJson,privateJson} from '../../../../../../lib/seller/http';
import {uuidInput} from '../../../../../../lib/seller/validation';
export async function POST(request:Request,{params}:{params:Promise<{userId:string}>}){
  try{requireSameOrigin(request);const actor=await requireApiActor(request,['super_admin']);const result=await manuallyApproveAccount(actor,uuidInput((await params).userId),await readJson(request));after(deliverSellerApprovalEmails);return privateJson(result);}
  catch(error){return accessErrorResponse(error);}
}
