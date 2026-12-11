import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { AttendanceRecord, AttendanceStatus, BehaviorTag, ClassRoom, DatabaseSession, Student, StudentNote, WorkspaceData } from '@/lib/types';
import { summarizeAttendance, summarizeByStudent } from '@/lib/attendance';

type Client=SupabaseClient<Database>;
type ClassRow=Database['public']['Tables']['classes']['Row'];
type StudentRow=Database['public']['Tables']['students']['Row'];
type SessionRow=Database['public']['Tables']['sessions']['Row'];
const colors=['violet','mint','peach','lavender','yellow'];
const iconFor=(subject:string)=>subject.toLowerCase().includes('math')?'∑':subject.toLowerCase().includes('science')||subject.toLowerCase().includes('biology')?'✳':subject.toLowerCase().includes('english')?'Aa':'✦';
export function localDate():string{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`}
const check=<T,>(result:{data:T|null;error:{message:string}|null}):T=>{if(result.error)throw new Error(result.error.message);return result.data as T};

export async function loadWorkspace(client:Client,teacherId:string):Promise<WorkspaceData>{
 const classRows=check(await client.from('classes').select('*').is('archived_at',null).order('created_at',{ascending:true}));
 const classIds=classRows.map(row=>row.id);
 if(classIds.length===0)return {classes:[],students:[],sessions:[],attendance:[],tags:[],notes:[]};
 const [studentResult,sessionResult,tagResult]=await Promise.all([
  client.from('students').select('*').in('class_id',classIds).order('full_name'),
  client.from('sessions').select('*').in('class_id',classIds).order('session_date',{ascending:false}).limit(500),
  client.from('behavior_tags').select('*').order('label_en'),
 ]);
 const studentRows=check(studentResult);const sessionRows=check(sessionResult);const tagRows=check(tagResult);
 const sessionIds=sessionRows.map(row=>row.id);const studentIds=studentRows.map(row=>row.id);
 const [attendanceResult,noteResult]=await Promise.all([
  sessionIds.length?client.from('attendance_logs').select('*').in('session_id',sessionIds):Promise.resolve({data:[],error:null}),
  sessionIds.length?client.from('student_notes').select('*').in('session_id',sessionIds).order('created_at',{ascending:false}).limit(1500):Promise.resolve({data:[],error:null}),
 ]);
 const attendanceRows=check(attendanceResult);const noteRows=check(noteResult);
 const sessionDate=new Map(sessionRows.map(row=>[row.id,row.session_date]));
 const attendanceByStudent=new Map<string,(typeof attendanceRows)[number]>();
 for(const row of attendanceRows){const previous=attendanceByStudent.get(row.student_id);if(!previous||(sessionDate.get(row.session_id)??'')>(sessionDate.get(previous.session_id)??''))attendanceByStudent.set(row.student_id,row)}
 const attendance:AttendanceRecord[]=attendanceRows.map(row=>({sessionId:row.session_id,studentId:row.student_id,status:row.status}));
 const stats=summarizeByStudent(attendance,sessionIds);
 const noteTagIds=[...new Set(noteRows.map(row=>row.tag_id).filter((id):id is string=>Boolean(id)))];
 const noteTags=noteTagIds.length?check(await client.from('behavior_tags').select('*').in('id',noteTagIds)):[];
 const tagById=new Map([...tagRows,...noteTags].map(tag=>[tag.id,tag]));
 const latestNotes=new Map<string,typeof noteRows[number]>();for(const note of noteRows){if(!latestNotes.has(note.student_id))latestNotes.set(note.student_id,note)}
 const mappedStudents:Student[]=studentRows.map((row:StudentRow,index)=>{
  const log=attendanceByStudent.get(row.id);const score=stats.get(row.id)??summarizeAttendance([]);const note=latestNotes.get(row.id);const tag=note?.tag_id?tagById.get(note.tag_id):undefined;
  return {id:row.id,classId:row.class_id,name:row.full_name,initials:row.full_name.split(/\s+/).slice(0,2).map(part=>part[0]??'').join('').toUpperCase(),code:row.student_code??'',row:row.seat_row??Math.floor(index/6)+1,col:row.seat_col??index%6+1,status:(log?.status??'present') as AttendanceStatus,lateMinutes:log?.late_minutes??null,note:note?.custom_note??'',tag:tag?.label_en??null,color:['#f5c6bd','#c6d6ff','#cde9d9','#f4d9a9','#ead1f4','#e3e9c4'][index%6],rate:score.rate,lateCount:score.lateCount,absentCount:score.absentCount,parentContact:row.parent_contact??undefined};
 });
 const today=localDate();
 const classes:ClassRoom[]=classRows.map((row:ClassRow,index)=>{const roster=mappedStudents.filter(student=>student.classId===row.id);const logs=attendanceRows.filter(log=>roster.some(student=>student.id===log.student_id));const present=logs.filter(log=>log.status==='present'||log.status==='late').length;const activeSession=sessionRows.find(session=>session.class_id===row.id&&session.session_date===today);return {id:row.id,teacherId:row.teacher_id,name:row.title,subject:row.subject,grade:row.grade_level,academicYear:row.academic_year,time:row.schedule_label||'',count:roster.length,color:colors[index%colors.length],icon:iconFor(row.subject),attendance:logs.length?Math.round(present/logs.length*100):100,next:Boolean(activeSession),archivedAt:row.archived_at}});
 const sessions:DatabaseSession[]=sessionRows.map((row:SessionRow)=>({id:row.id,classId:row.class_id,date:row.session_date,topic:row.topic,notes:row.notes,status:row.status}));
 const tags:BehaviorTag[]=tagRows.map(row=>({id:row.id,labelAr:row.label_ar,labelEn:row.label_en,category:row.category,color:row.color_hex,icon:row.icon_name}));
 const notes:StudentNote[]=noteRows.map(row=>({id:row.id,sessionId:row.session_id,studentId:row.student_id,tagId:row.tag_id,customNote:row.custom_note,tagLabel:row.tag_id?tagById.get(row.tag_id)?.label_en??null:null,createdAt:row.created_at}));
 void teacherId;
 return {classes,students:mappedStudents,sessions,attendance,tags,notes};
}

const cacheKey=(userId:string)=>`classpulse-workspace-v2:${userId}`;
export function readWorkspaceCache(userId:string):WorkspaceData|null{try{const value=localStorage.getItem(cacheKey(userId));return value?withAttendanceRecords(JSON.parse(value) as WorkspaceData):null}catch{return null}}
// Snapshots saved before attendance records were stored: rebuild them from each class's latest session and the students' current statuses.
function withAttendanceRecords(data:WorkspaceData):WorkspaceData{if(Array.isArray(data.attendance))return data;const latest=new Map<string,DatabaseSession>();for(const session of data.sessions??[]){const current=latest.get(session.classId);if(!current||session.date>current.date)latest.set(session.classId,session)}const attendance=(data.students??[]).flatMap(student=>{const session=latest.get(student.classId);return session?[{sessionId:session.id,studentId:student.id,status:student.status}]:[]});return {...data,attendance}}
export function saveWorkspaceCache(userId:string,data:WorkspaceData):void{try{localStorage.setItem(cacheKey(userId),JSON.stringify(data))}catch{}}
