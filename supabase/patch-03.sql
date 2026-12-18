-- ============================================================
-- Patch 03 — nilai TP bertingkat (TP1, TP2, … + UTS + UAS)
-- Aman dijalankan berulang. Nilai lama tidak berubah: baris tanpa TP tetap memakai task_score lama.
-- ============================================================
alter table public.grades add column if not exists tp_scores jsonb not null default '[]'::jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'grades_tp_scores_check') then
    alter table public.grades add constraint grades_tp_scores_check
      check (jsonb_typeof(tp_scores) = 'array' and jsonb_array_length(tp_scores) <= 12);
  end if;
end $$;

-- Hitung nilai akhir memakai bobot dari settings (hanya trigger yang menulis task_score/average_score)
--     task_score = rata-rata TP yang sudah terisi (TP kosong tidak dihitung 0); tanpa TP, task_score diisi manual.
create or replace function public.compute_average_score()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  wt numeric; wm numeric; wf numeric; total numeric;
  el jsonb; v numeric; tp_sum numeric := 0; tp_n int := 0;
begin
  if jsonb_array_length(new.tp_scores) > 0 then
    for el in select value from jsonb_array_elements(new.tp_scores) loop
      if jsonb_typeof(el) = 'null' then continue; end if;
      if jsonb_typeof(el) <> 'number' then raise exception 'Nilai TP harus berupa angka 0-100'; end if;
      v := (el #>> '{}')::numeric;
      if v < 0 or v > 100 then raise exception 'Nilai TP harus antara 0 dan 100'; end if;
      tp_sum := tp_sum + v; tp_n := tp_n + 1;
    end loop;
    new.task_score := case when tp_n > 0 then round(tp_sum / tp_n, 2) else 0 end;
  end if;

  select coalesce((select value::numeric from public.settings where key = 'grade_weight_task'),    30),
         coalesce((select value::numeric from public.settings where key = 'grade_weight_midterm'), 30),
         coalesce((select value::numeric from public.settings where key = 'grade_weight_final'),   40)
    into wt, wm, wf;
  total := nullif(wt + wm + wf, 0);
  new.average_score := round(
    (new.task_score * wt + new.midterm_score * wm + new.final_score * wf) / coalesce(total, 1), 2);
  return new;
end $$;
