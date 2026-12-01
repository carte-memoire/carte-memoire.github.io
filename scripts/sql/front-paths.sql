select json_agg(path order by path) as paths from public.image where type = 'front';
