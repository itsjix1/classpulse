'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const credentials = z.object({ email:z.string().trim().email().max(254), password:z.string().min(8).max(128) });
const signUpSchema = credentials.extend({ fullName:z.string().trim().min(2).max(120), schoolName:z.string().trim().max(160).optional(), preferredLocale:z.enum(['ar','en']).default('en') });

export async function signInAction(formData:FormData) {
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)redirect('/login?error=config');
  const parsed=credentials.safeParse({email:formData.get('email'),password:formData.get('password')});
  if(!parsed.success)redirect('/login?error=invalid');
  const supabase=await createSupabaseServerClient();
  const {error}=await supabase.auth.signInWithPassword(parsed.data);
  if(error)redirect('/login?error=credentials');
  redirect('/');
}

export async function signUpAction(formData:FormData) {
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)redirect('/login?error=config');
  const parsed=signUpSchema.safeParse({email:formData.get('email'),password:formData.get('password'),fullName:formData.get('fullName'),schoolName:formData.get('schoolName'),preferredLocale:formData.get('preferredLocale')});
  if(!parsed.success)redirect('/login?error=invalid');
  const supabase=await createSupabaseServerClient();
  const siteUrl=process.env.NEXT_PUBLIC_SITE_URL??'http://localhost:3000';
  const {error,data}=await supabase.auth.signUp({email:parsed.data.email,password:parsed.data.password,options:{emailRedirectTo:`${siteUrl}/auth/callback`,data:{full_name:parsed.data.fullName,school_name:parsed.data.schoolName??'',preferred_locale:parsed.data.preferredLocale}}});
  if(error)redirect('/login?error=signup');
  if(data.session)redirect('/');
  redirect('/login?message=confirm');
}

export async function signOutAction() {
  const supabase=await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/');
}
