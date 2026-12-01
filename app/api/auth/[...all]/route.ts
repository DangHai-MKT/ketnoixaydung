import {after} from 'next/server';
import {deliverSellerApprovalEmails} from '../../../../services/seller-approval-email';
﻿import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "../../../../auth";

const handlers=toNextJsHandler(auth);
async function handle(request:Request,method:'GET'|'POST') {
  const response=await handlers[method](request);
  if(new URL(request.url).pathname.endsWith('/verify-email'))after(deliverSellerApprovalEmails);
  return response;
}
export const GET=(request:Request)=>handle(request,'GET');
export const POST=(request:Request)=>handle(request,'POST');
