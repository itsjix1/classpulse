import { z } from 'zod';
export const MAX_CLASS_GRADE=20;
export const MAX_SEAT_NUMBER=30;
export const MAX_LATE_MINUTES=240;
export const classSchema=z.object({title:z.string().trim().min(1).max(120),subject:z.string().trim().max(100).default(''),grade_level:z.string().trim().max(50).default(''),academic_year:z.string().trim().max(20).default(''),schedule_label:z.string().trim().max(120).default('')});
export const studentImportSchema=z.array(z.string().trim().min(1).max(160)).min(1).max(500);
export function isValidGradeLevel(value:string):boolean{const normalized=value.trim();if(!normalized||normalized.length>50||/(?:^|\s)-\s*\d/.test(normalized))return false;const digits=normalized.replace(/\D/g,'');return !digits||digits.length<=2&&Number(digits)<=MAX_CLASS_GRADE}
export function isValidSeatNumber(value:number):boolean{return Number.isInteger(value)&&value>=1&&value<=MAX_SEAT_NUMBER}
export function isValidLateMinutes(value:number):boolean{return Number.isInteger(value)&&value>=1&&value<=MAX_LATE_MINUTES}
export function isValidStudentAge(value:number):boolean{return Number.isInteger(value)&&value>=3&&value<=25}
export function parseStudentLines(input:string){const names=input.split(/\r?\n|,/).map(value=>value.trim()).filter(Boolean);const parsed=studentImportSchema.safeParse(names);if(!parsed.success)return {ok:false as const,error:'invalidStudentList'};const seen=new Set<string>();const unique=parsed.data.filter(name=>{const key=name.toLocaleLowerCase();if(seen.has(key))return false;seen.add(key);return true});return {ok:true as const,names:unique,duplicates:parsed.data.length-unique.length}}
