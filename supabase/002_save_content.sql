-- Run after 001_schema.sql.
-- Saves sections and questions in ONE transaction. "security invoker" keeps RLS in force.
create or replace function public.save_assessment_content(p_id uuid, p_sections jsonb, p_questions jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.assessment_sections as s (id, assessment_id, title, instructions, position)
  select x.id, p_id, x.title, x.instructions, x.position
  from jsonb_to_recordset(p_sections)
    as x(id uuid, title text, instructions text, position int)
  on conflict (id) do update
    set title = excluded.title, instructions = excluded.instructions, position = excluded.position
    where s.assessment_id = p_id;

  insert into public.questions as q (id, assessment_id, section_id, type, prompt, options,
    correct_answer, points, image_url, rubric_criteria, topic_tag, position)
  select x.id, p_id, x.section_id, x.type, x.prompt, x.options,
    x.correct_answer, x.points, x.image_url, nullif(x.rubric_criteria, 'null'::jsonb),
    x.topic_tag, x.position
  from jsonb_to_recordset(p_questions)
    as x(id uuid, section_id uuid, type text, prompt text, options jsonb, correct_answer text,
         points numeric, image_url text, rubric_criteria jsonb, topic_tag text, position int)
  on conflict (id) do update
    set section_id = excluded.section_id, type = excluded.type, prompt = excluded.prompt,
        options = excluded.options, correct_answer = excluded.correct_answer,
        points = excluded.points, image_url = excluded.image_url,
        rubric_criteria = excluded.rubric_criteria, topic_tag = excluded.topic_tag,
        position = excluded.position
    where q.assessment_id = p_id;

  delete from public.questions where assessment_id = p_id
    and id not in (select (e->>'id')::uuid from jsonb_array_elements(p_questions) e);
  delete from public.assessment_sections where assessment_id = p_id
    and id not in (select (e->>'id')::uuid from jsonb_array_elements(p_sections) e);

  update public.assessments set updated_at = updated_at where id = p_id;  -- trigger bumps it
end $$;

-- updated_at is set by a trigger; allow the statement above
grant update (updated_at) on public.assessments to authenticated;
revoke execute on function public.save_assessment_content(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_assessment_content(uuid, jsonb, jsonb) to authenticated;
