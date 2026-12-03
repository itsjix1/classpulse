-- Demo seed: first create/sign in a user, then replace the UUID below with auth.users.id.
-- Example lookup: select id,email from auth.users;
do $$
declare
  demo_teacher uuid := '00000000-0000-4000-8000-000000000001';
  algebra uuid; biology uuid; english uuid; sess uuid;
  tag_good uuid; tag_homework uuid;
begin
  if not exists(select 1 from auth.users where id=demo_teacher) then
    raise exception 'Create a Supabase Auth user first, then change demo_teacher UUID in seed.sql to that user id.';
  end if;
  insert into public.profiles(id,full_name,role,preferred_locale,school_name,plan_tier)
    values(demo_teacher,'Sarah Chen','teacher','en','Westfield Academy','free')
    on conflict(id) do update set full_name=excluded.full_name,school_name=excluded.school_name;
  insert into public.classes(teacher_id,title,subject,grade_level,academic_year,schedule_label)
    values(demo_teacher,'Algebra II · Section A','Mathematics','Grade 10','2026–2027','Mon–Fri · 8:30 AM') returning id into algebra;
  insert into public.classes(teacher_id,title,subject,grade_level,academic_year,schedule_label)
    values(demo_teacher,'Biology · Section B','Science','Grade 9','2026–2027','Mon–Fri · 10:15 AM') returning id into biology;
  insert into public.classes(teacher_id,title,subject,grade_level,academic_year,schedule_label)
    values(demo_teacher,'English Literature','English','Grade 11','2026–2027','Mon–Fri · 1:00 PM') returning id into english;
  insert into public.behavior_tags(teacher_id,label_ar,label_en,category,color_hex,icon_name) values
    (demo_teacher,'مشاركة رائعة','Great participation','positive','#58A985','sparkles') returning id into tag_good;
  insert into public.behavior_tags(teacher_id,label_ar,label_en,category,color_hex,icon_name) values
    (demo_teacher,'لم يُنجز الواجب','No homework','negative','#E38B75','book-x') returning id into tag_homework;
  insert into public.behavior_tags(teacher_id,label_ar,label_en,category,color_hex,icon_name) values
    (demo_teacher,'يحتاج إلى متابعة','Needs support','neutral','#8C85DD','heart-handshake');
  insert into public.students(class_id,full_name,student_code,parent_contact,seat_row,seat_col)
  select algebra,n,'ST-'||lpad(i::text,3,'0'),'+1555010'||lpad(i::text,3,'0'),((i-1)/6)+1,((i-1)%6)+1
  from unnest(array['Olivia Bennett','Liam Carter','Emma Wilson','Noah Thompson','Ava Mitchell','Ethan Brooks','Sophia Turner','Lucas Parker','Mia Collins','Mason Rivera','Amelia Cooper','James Foster','Harper Reed','Benjamin Ward','Evelyn Price','Henry Bell','Abigail Ross','Daniel Cook','Ella Murphy','Jackson Gray','Scarlett James','Aiden Kelly','Grace Howard','Samuel Wood']) with ordinality as x(n,i);
  insert into public.students(class_id,full_name,student_code,parent_contact,seat_row,seat_col)
  select biology,n,'BIO-'||lpad(i::text,3,'0'),'+1555020'||lpad(i::text,3,'0'),((i-1)/6)+1,((i-1)%6)+1
  from unnest(array['Amir Hassan','Maya Patel','Theo Martin','Layla Ahmed','Jack Wilson','Zoe Johnson','Omar Ali','Lily Davis','Leo Thompson','Nora Green','Adam White','Sofia King']) with ordinality as x(n,i);
  insert into public.students(class_id,full_name,student_code,parent_contact,seat_row,seat_col)
  select english,n,'ENG-'||lpad(i::text,3,'0'),'+1555030'||lpad(i::text,3,'0'),((i-1)/6)+1,((i-1)%6)+1
  from unnest(array['Charlotte Young','Elias Moore','Isabella Hall','Mateo Allen','Chloe Scott','David Lewis','Luna Adams','Ryan Baker','Aria Nelson','Gabriel Hill']) with ordinality as x(n,i);
  insert into public.sessions(class_id,session_date,topic,notes,status) values(algebra,current_date,'Quadratic functions','Graphing and factoring practice.','completed') returning id into sess;
  insert into public.attendance_logs(session_id,student_id,status,late_minutes)
    select sess,s.id,case when s.student_code in ('ST-005','ST-014') then 'absent'::public.attendance_status when s.student_code='ST-009' then 'late'::public.attendance_status else 'present'::public.attendance_status end,case when s.student_code='ST-009' then 10 else null end from public.students s where s.class_id=algebra;
  insert into public.student_notes(session_id,student_id,tag_id,custom_note)
    select sess,id,tag_good,'Shared a thoughtful approach to the warm-up problem.' from public.students where class_id=algebra and student_code='ST-001';
  insert into public.student_notes(session_id,student_id,tag_id,custom_note)
    select sess,id,tag_homework,'Please check in about the missing assignment.' from public.students where class_id=algebra and student_code='ST-005';
  insert into public.sessions(class_id,session_date,topic,notes,status) values
    (biology,current_date - 1,'Cellular biology','Reviewed cell structure.','completed'),
    (english,current_date - 1,'Poetry and imagery','Small group discussion.','completed'),
    (biology,current_date,'Photosynthesis','Light reactions and chloroplasts.','draft');
end $$;
