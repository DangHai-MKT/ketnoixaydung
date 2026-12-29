import {NextResponse,type NextRequest} from 'next/server';

// Replace incoming values: this header is a navigation hint, never an auth grant.
export function proxy(request:NextRequest){
 const requestHeaders=new Headers(request.headers);
 requestHeaders.set('x-construction-return-path',request.nextUrl.pathname+request.nextUrl.search);
 return NextResponse.next({request:{headers:requestHeaders}});
}
export const config={matcher:['/account/:path*','/seller/:path*','/admin/:path*','/become-seller','/workspace']};
