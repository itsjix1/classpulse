import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';

export async function middleware(request:NextRequest) {
  let response=NextResponse.next({request});
  if(request.nextUrl.pathname==='/auth/callback')return response;
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key) {
    if(request.nextUrl.pathname!=='/login')return NextResponse.redirect(new URL('/login?error=config',request.url));
    return response;
  }
  const supabase=createServerClient<Database>(url,key,{cookies:{
    getAll:()=>request.cookies.getAll(),
    setAll(updates){updates.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});updates.forEach(({name,value,options})=>response.cookies.set(name,value,options));},
  }});
  const {data:{user}}=await supabase.auth.getUser();
  const isLogin=request.nextUrl.pathname==='/login';
  if(!user&&!isLogin)return NextResponse.redirect(new URL('/login',request.url));
  if(user&&isLogin)return NextResponse.redirect(new URL('/',request.url));
  return response;
}

export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icon.svg).*)']};
