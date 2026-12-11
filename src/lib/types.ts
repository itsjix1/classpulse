export type AttendanceStatus='present'|'absent'|'late'|'excused';
export type Student={id:string;classId:string;name:string;initials:string;code:string;row:number;col:number;status:AttendanceStatus;lateMinutes:number|null;note:string;tag:string|null;color:string;rate:number;lateCount:number;absentCount:number;parentContact?:string};
export type ClassRoom={id:string;teacherId:string;name:string;subject:string;grade:string;academicYear:string;time:string;count:number;color:string;icon:string;attendance:number;next:boolean;archivedAt:string|null};
export type WorkspaceData={classes:ClassRoom[];students:Student[];sessions:DatabaseSession[];attendance:AttendanceRecord[];tags:BehaviorTag[];notes:StudentNote[]};
export type AttendanceRecord={sessionId:string;studentId:string;status:AttendanceStatus};
export type DatabaseSession={id:string;classId:string;date:string;topic:string;notes:string;status:'draft'|'completed'};
export type BehaviorTag={id:string;labelAr:string;labelEn:string;category:'positive'|'negative'|'neutral';color:string;icon:string};
export type StudentNote={id:string;sessionId:string;studentId:string;tagId:string|null;customNote:string|null;tagLabel:string|null;createdAt:string};

import type { Database } from '@/types/database';
