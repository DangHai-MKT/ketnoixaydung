import {TopupDetail} from '../../../../../components/TopUpPages';
export default function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){return <TopupDetail params={params} searchParams={searchParams}/>;}
