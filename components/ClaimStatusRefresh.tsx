'use client';
import {useEffect,useTransition} from 'react';
import {useRouter} from 'next/navigation';
export default function ClaimStatusRefresh({label='Kiểm tra kết quả xác minh'}:{label?:string}){const router=useRouter();const [pending,start]=useTransition();useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')router.refresh();};const timer=setInterval(refresh,30000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[router]);return <button type="button" className="cw-secondary" disabled={pending} onClick={()=>start(()=>router.refresh())}>{pending?'Đang kiểm tra…':label}</button>;}
