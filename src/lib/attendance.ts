import type { AttendanceRecord, AttendanceStatus, ClassRoom, DatabaseSession, Student } from '@/lib/types';

export type AttendanceSummary={rate:number;lateCount:number;absentCount:number};

// Present and late count as attended. Absent and excused count as recorded sessions that were not attended.
export function countsAsAttended(status:AttendanceStatus):boolean{return status==='present'||status==='late'}

// Percentage of records attended, rounded. A student with no recorded sessions keeps the app's default of 100%.
export function calculateAttendanceRate(records:readonly Pick<AttendanceRecord,'status'>[]):number{if(records.length===0)return 100;return Math.round(records.filter(record=>countsAsAttended(record.status)).length/records.length*100)}

export function summarizeAttendance(records:readonly Pick<AttendanceRecord,'status'>[]):AttendanceSummary{return {rate:calculateAttendanceRate(records),lateCount:records.filter(record=>record.status==='late').length,absentCount:records.filter(record=>record.status==='absent').length}}

// Only records from the given sessions count, so per-student and overall rates use the same sessions.
export function recordsInSessions(records:readonly AttendanceRecord[],sessionIds:Iterable<string>):AttendanceRecord[]{const ids=new Set(sessionIds);return records.filter(record=>ids.has(record.sessionId))}

export function summarizeByStudent(records:readonly AttendanceRecord[],sessionIds:Iterable<string>):Map<string,AttendanceSummary>{const byStudent=new Map<string,AttendanceRecord[]>();for(const record of recordsInSessions(records,sessionIds)){const list=byStudent.get(record.studentId)??[];list.push(record);byStudent.set(record.studentId,list)}return new Map([...byStudent].map(([studentId,list])=>[studentId,summarizeAttendance(list)]))}

export function withAttendanceStats(students:readonly Student[],records:readonly AttendanceRecord[],sessionIds:Iterable<string>):Student[]{const stats=summarizeByStudent(records,sessionIds);return students.map(student=>({...student,...(stats.get(student.id)??summarizeAttendance([]))}))}

// One record per session and student: a later status replaces the earlier one.
export function upsertAttendance(records:readonly AttendanceRecord[],next:AttendanceRecord):AttendanceRecord[]{return [...records.filter(record=>!(record.sessionId===next.sessionId&&record.studentId===next.studentId)),next]}

// Class attendance from the records of that class's sessions, using the same rule as the overall and per-student rates.
export function withClassAttendance(classes:readonly ClassRoom[],records:readonly AttendanceRecord[],sessions:readonly Pick<DatabaseSession,'id'|'classId'>[]):ClassRoom[]{const classOfSession=new Map(sessions.map(session=>[session.id,session.classId]));const byClass=new Map<string,AttendanceRecord[]>();for(const record of records){const classId=classOfSession.get(record.sessionId);if(classId===undefined)continue;const list=byClass.get(classId)??[];list.push(record);byClass.set(classId,list)}return classes.map(room=>({...room,attendance:calculateAttendanceRate(byClass.get(room.id)??[])}))}
