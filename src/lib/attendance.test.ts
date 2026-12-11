import { describe, expect, it } from 'vitest';
import { calculateAttendanceRate, summarizeByStudent, upsertAttendance, withAttendanceStats } from './attendance';
import type { AttendanceRecord, AttendanceStatus, Student } from './types';

const records=(studentId:string,statuses:AttendanceStatus[]):AttendanceRecord[]=>statuses.map((status,index)=>({sessionId:`s${index+1}`,studentId,status}));
const student=(id:string):Student=>({id,classId:'c1',name:id,initials:id.slice(0,2).toUpperCase(),code:'',row:1,col:1,status:'present',lateMinutes:null,note:'',tag:null,color:'#fff',rate:100,lateCount:0,absentCount:0});

describe('calculateAttendanceRate',()=>{
 it('is 100% when every session is present',()=>{
  expect(calculateAttendanceRate(records('a',['present','present','present','present']))).toBe(100);
 });
 it('drops for one absence',()=>{
  expect(calculateAttendanceRate(records('a',['present','absent','present','present']))).toBe(75);
  expect(calculateAttendanceRate(records('a',['absent']))).toBe(0);
 });
 it('counts late as attended and excused as not attended, like the overall rate',()=>{
  expect(calculateAttendanceRate(records('a',['late','late']))).toBe(100);
  expect(calculateAttendanceRate(records('a',['present','excused']))).toBe(50);
  expect(calculateAttendanceRate(records('a',['present','late','excused','absent']))).toBe(50);
 });
 it('keeps the 100% default when there are no sessions',()=>{
  expect(calculateAttendanceRate([])).toBe(100);
 });
});

describe('summarizeByStudent',()=>{
 it('summarizes each student and counts late and absent sessions',()=>{
  const all=[...records('a',['present','present']),...records('b',['present','absent','late','excused'])];
  const stats=summarizeByStudent(all,['s1','s2','s3','s4']);
  expect(stats.get('a')).toEqual({rate:100,lateCount:0,absentCount:0});
  expect(stats.get('b')).toEqual({rate:50,lateCount:1,absentCount:1});
 });
 it('ignores records from sessions outside the given set',()=>{
  const stats=summarizeByStudent(records('a',['present','absent']),['s1']);
  expect(stats.get('a')).toEqual({rate:100,lateCount:0,absentCount:0});
 });
 it('returns no entry for a student with no sessions',()=>{
  expect(summarizeByStudent([],[]).size).toBe(0);
 });
});

describe('withAttendanceStats',()=>{
 it('replaces stale stored rates with rates from the records',()=>{
  const [a,b]=withAttendanceStats([student('a'),student('b')],[...records('a',['absent']),...records('b',['present'])],['s1']);
  expect(a).toMatchObject({rate:0,absentCount:1});
  expect(b).toMatchObject({rate:100,absentCount:0});
 });
 it('gives students with no sessions 100% and zero counts',()=>{
  const [a]=withAttendanceStats([{...student('a'),rate:40,absentCount:3}],[],[]);
  expect(a).toMatchObject({rate:100,lateCount:0,absentCount:0});
 });
});

describe('upsertAttendance',()=>{
 it('keeps one record per session and student, so a status change updates the rate',()=>{
  let all=records('a',['present']);
  all=upsertAttendance(all,{sessionId:'s1',studentId:'a',status:'absent'});
  expect(all).toEqual([{sessionId:'s1',studentId:'a',status:'absent'}]);
  expect(calculateAttendanceRate(all)).toBe(0);
 });
});
