alter table public.students
  add constraint students_seat_row_reasonable_check
    check (seat_row is null or seat_row between 1 and 30) not valid,
  add constraint students_seat_col_reasonable_check
    check (seat_col is null or seat_col between 1 and 30) not valid;

alter table public.attendance_logs
  add constraint attendance_late_minutes_reasonable_check
    check (late_minutes is null or late_minutes between 0 and 240) not valid;

alter table public.classes
  add constraint classes_grade_level_reasonable_check
    check (
      length(trim(grade_level)) <= 50
      and grade_level !~ '(^|\s)-\s*[0-9]+'
      and (
        grade_level = ''
        or grade_level !~ '[0-9]'
        or case
          when length(regexp_replace(grade_level, '[^0-9]', '', 'g')) <= 2
            then regexp_replace(grade_level, '[^0-9]', '', 'g')::integer between 0 and 20
          else false
        end
      )
    ) not valid;
