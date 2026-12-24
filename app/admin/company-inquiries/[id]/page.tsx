import {CompanyInquiryDetail} from '../../../../components/CompanyInquiryDetail';
export {workspaceMetadata as metadata} from '../../../../components/CompanyWorkspace';
export default function Page(props:{params:Promise<{id:string}>;searchParams:Promise<{before?:string}>}){return <CompanyInquiryDetail {...props} admin/>;}
