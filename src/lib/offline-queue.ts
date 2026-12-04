import type { Database } from '@/types/database';
import type { SupabaseClient } from '@supabase/supabase-js';

type Tables=Database['public']['Tables'];
type ChangeFor<T extends keyof Tables>={id:string;table:T;row:Tables[T]['Insert'];queuedAt:string};
export type PendingChange={ [T in keyof Tables]:ChangeFor<T> }[keyof Tables];
type PendingBehaviorTagDelete={id:string;table:'behavior_tags';row:{id:string};queuedAt:string;deleted:true};
export type PendingOperation=PendingChange|PendingBehaviorTagDelete;
const keyFor=(userId:string)=>`classpulse-sync-queue-v2:${userId}`;
const activeFlushes=new Map<string,Promise<{sent:number;pending:number;error:string|null}>>();
export function readQueue(userId:string):PendingOperation[]{try{return JSON.parse(localStorage.getItem(keyFor(userId))||'[]') as PendingOperation[]}catch{return []}}
export function enqueue<T extends keyof Tables>(userId:string,change:{table:T;row:Tables[T]['Insert']}):PendingOperation[]{const queue=readQueue(userId);const incoming={...change,id:crypto.randomUUID(),queuedAt:new Date().toISOString()} as PendingChange;const identity=incoming.table==='attendance_logs'&&'session_id' in incoming.row?`${incoming.table}:${incoming.row.session_id}:${incoming.row.student_id}`:`${incoming.table}:${'id' in incoming.row?incoming.row.id:incoming.id}`;const existing=queue.findIndex(item=>!('deleted' in item)&&(item.table==='attendance_logs'&&'session_id' in item.row?`${item.table}:${item.row.session_id}:${item.row.student_id}`:`${item.table}:${'id' in item.row?item.row.id:item.id}`)===identity);if(existing>=0)queue[existing]=incoming;else queue.push(incoming);localStorage.setItem(keyFor(userId),JSON.stringify(queue));return queue}
export function enqueueBehaviorTagDelete(userId:string,tagId:string):void{const queue=readQueue(userId).filter(item=>!('deleted' in item&&item.table==='behavior_tags'&&item.row.id===tagId));queue.push({id:crypto.randomUUID(),table:'behavior_tags',row:{id:tagId},queuedAt:new Date().toISOString(),deleted:true});localStorage.setItem(keyFor(userId),JSON.stringify(queue))}
export function queueLength(userId:string):number{return readQueue(userId).length}
export function migrateGuestQueue(userId:string):number{
  const guest=readQueue('guest');
  if(!guest.length)return 0;
  const destination=readQueue(userId);
  for(const item of guest){
    let migrated:PendingOperation=item;
    if(item.table==='classes')migrated={...item,row:{...item.row,teacher_id:userId}};
    if(item.table==='behavior_tags'&&!('deleted' in item))migrated={...item,row:{...item.row,teacher_id:userId}};
    const identity='deleted' in migrated?`delete:${migrated.table}:${migrated.row.id}`:migrated.table==='attendance_logs'&&'session_id' in migrated.row?`${migrated.table}:${migrated.row.session_id}:${migrated.row.student_id}`:`${migrated.table}:${'id' in migrated.row?migrated.row.id:migrated.id}`;
    const index=destination.findIndex(existing=>{const key='deleted' in existing?`delete:${existing.table}:${existing.row.id}`:existing.table==='attendance_logs'&&'session_id' in existing.row?`${existing.table}:${existing.row.session_id}:${existing.row.student_id}`:`${existing.table}:${'id' in existing.row?existing.row.id:existing.id}`;return key===identity});
    if(index>=0)destination[index]=migrated;else destination.push(migrated);
  }
  localStorage.setItem(keyFor(userId),JSON.stringify(destination));
  localStorage.removeItem(keyFor('guest'));
  return guest.length;
}

async function sendChange(client:SupabaseClient<Database>,change:PendingOperation):Promise<void>{
  switch(change.table){
    case 'classes':{const {error}=await client.from('classes').upsert(change.row,{onConflict:'id'});if(error)throw error;return}
    case 'students':{const {error}=await client.from('students').upsert(change.row,{onConflict:'id'});if(error)throw error;return}
    case 'sessions':{const {error}=await client.from('sessions').upsert(change.row,{onConflict:'id'});if(error)throw error;return}
    case 'attendance_logs':{const {error}=await client.from('attendance_logs').upsert(change.row,{onConflict:'session_id,student_id'});if(error)throw error;return}
    case 'behavior_tags':{if('deleted' in change){const {error}=await client.from('behavior_tags').delete().eq('id',change.row.id);if(error)throw error;return}const {error}=await client.from('behavior_tags').upsert(change.row,{onConflict:'id'});if(error)throw error;return}
    case 'student_notes':{const {error}=await client.from('student_notes').upsert(change.row,{onConflict:'id'});if(error)throw error;return}
  }
}

export function flushQueue(client:SupabaseClient<Database>,userId:string):Promise<{sent:number;pending:number;error:string|null}>{
  if(!navigator.onLine)return Promise.resolve({sent:0,pending:queueLength(userId),error:null});
  const existing=activeFlushes.get(userId);if(existing)return existing;
  const task=(async()=>{const key=keyFor(userId);let totalSent=0;let failure:string|null=null;let remaining=readQueue(userId);
    while(navigator.onLine&&remaining.length&&totalSent<5000){const batch=remaining;const sentIds=new Set<string>();for(const change of batch){try{await sendChange(client,change);sentIds.add(change.id)}catch(error){failure=error instanceof Error?error.message:'Sync failed';break}}totalSent+=sentIds.size;remaining=readQueue(userId).filter(change=>!sentIds.has(change.id));localStorage.setItem(key,JSON.stringify(remaining));if(failure||sentIds.size===0)break}
    return {sent:totalSent,pending:remaining.length,error:failure};
  })();activeFlushes.set(userId,task);const cleanup=()=>{if(activeFlushes.get(userId)===task)activeFlushes.delete(userId)};void task.then(cleanup,cleanup);return task;
}
