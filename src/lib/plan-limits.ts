export const PLAN_LIMITS={free:{classes:2,students:60},pro:{classes:Infinity,students:Infinity},school:{classes:Infinity,students:Infinity}} as const;
export function canAddClass(plan:keyof typeof PLAN_LIMITS,current:number){return current<PLAN_LIMITS[plan].classes}
export function canAddStudents(plan:keyof typeof PLAN_LIMITS,count:number,current:number){return current+count<=PLAN_LIMITS[plan].students}
