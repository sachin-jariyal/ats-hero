export const STOPWORDS = new Set(
  `
a an the and or but if then than that this these those to of in on for with at by from as is are was were be been being it its
you your yours we our ours they their them he she his her i me my mine not no nor so such can could should would will may might
must do does did doing done have has had having about into over after before between through during without within while
who whom which what when where why how all any both each few more most other some only own same too very just also than
job role work working team teams company companies position candidate candidates applicant applicants looking seeking
required requirement requirements preferred preference plus ability able including include includes using use used
years year experience experienced strong excellent good great well etc per via across among based new
responsibilities responsibility opportunity opportunities equal employer employment apply application
please join us we're you'll we'll our
`.split(/\s+/).filter(Boolean),
);
