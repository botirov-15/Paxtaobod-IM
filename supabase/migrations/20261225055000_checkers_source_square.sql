-- Keep the checkers tactic as a complete source-to-destination move.
update public.games
set config = config || jsonb_build_object('fromSquare', 'c3')
where code = 'checkers'
  and config->>'answer' = 'e5';
