-- Level 01 is now "HACKER 101"; marketing text uses "hacking" wording.
update public.trainings set slug = 'hacker-101', title = 'HACKER 101' where level = 1;
update public.trainings set
  tagline = 'Hacking foundations for complete beginners.',
  description = 'Complete hacking foundations for beginners, covering operating systems, networking, legal hacking principles and practical introductory labs.',
  audience = 'Complete beginners, students and anyone starting their hacking journey.'
where level = 1;
update public.trainings set audience = 'Students who completed HACKER 101 or have equivalent skills.',
  requirements = array(select replace(x, 'Hacker Essentials', 'HACKER 101') from unnest(requirements) x) where level = 2;
update public.trainings set
  description = 'Advanced hacking training covering red-team methodology, advanced security assessments, authorized projects, portfolio development and supervised internship progression.',
  requirements = array(select replace(x, 'Hacker Essentials', 'HACKER 101') from unnest(requirements) x) where level = 3;
