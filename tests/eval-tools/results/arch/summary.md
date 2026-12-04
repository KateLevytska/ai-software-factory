# Architecture / clean-code metrics (run-13 products, code without tests, generated files excluded)

## Per-function distributions (eslint.arch.mjs → arch-stats.py)
p	files	loc	funcs	cx_med	cx_p90	cx_gt10	cog_p90	cog_gt15	fl_med	fl_p90	fl_gt40	par_gt4	dep_gt3	any_k	nn_k	cast_k	dup_k	empty	parse
A3	88	8590	1130	1.0	3.0	0.4	5.0	0.0	6	23.0	3.5	1.5	0.0	0.0	2.1	1.5	0.6	0	0
CA3	29	5511	448	1.0	5.0	1.8	7.0	0.8	10	38.0	8.9	0.5	0.0	0.0	4.2	2.5	0.2	0	0
AD3	377	16315	2327	1	2.0	0.0	3.0	0.0	5.0	17.0	1.4	0.0	0.0	0.0	0.0	1.3	0.9	0	0
CAD3	258	10681	1537	1	3.0	0.0	4.0	0.0	6.0	23.0	3.8	0.0	0.0	0.0	1.2	2.7	1.2	0	0
C3	925	33353	4375	1	2.0	0.0	3.0	0.0	6.0	15.0	0.9	0.0	0.0	0.0	0.0	2.2	0.6	0	0

## Coupling per file (dependency-cruiser → coupling.py)
p	side	files	edges	ce_med	ce_p90	ce_gt7	ca_p90	ca_gt10	I_med	unstable_hubs	ext_pkgs	mods	modI_abs_hub
A3	backend	34	112	2	8	11.8	9	5.9	0.50	0	5	10	-
A3	frontend	53	184	2	9	13.2	11	11.3	0.57	0	0	4	-
CA3	backend	15	46	2	6	0.0	8	6.7	0.60	0	4	1	-
CA3	frontend	13	29	2	4	0.0	6	0.0	0.67	0	0	1	-
AD3	backend	68	185	2	7	7.4	5	4.4	0.54	1	4	12	-
AD3	frontend	309	711	1	6	8.7	6	3.6	0.11	3	0	4	-
CAD3	backend	57	159	2	7	10.5	7	7.0	0.50	0	4	10	-
CAD3	frontend	201	400	0	6	7.0	4	2.0	0.00	1	0	4	-
C3	backend	103	378	2	9	13.6	7	6.8	0.50	3	3	14	-
C3	frontend	822	2340	1	8	10.3	6	5.0	0.33	10	0	5	-

## Concern mixing (concerns.py; test-support excluded)
p	be_files	be_http	be_http_db%	be_concerns_mean	fe_comp	comp_http%	comp_med_lines	comp_p90_lines
A3	34	11	73	1.06	34	9	110	307
CA3	15	5	60	0.87	8	12	346	765
AD3	64	9	0	0.41	84	0	49	130
CAD3	55	7	0	0.49	60	0	38	171
C3	99	11	0	0.46	183	0	32	109

## Neutral rule sets per 1000 lines
recommended (js+ts+angular): A3 0.1, CA3 0.0, AD3 0.1, CAD3 0.2, C3 0.0
sonarjs recommended: A3 2.6, CA3 7.8, AD3 1.8, CAD3 2.9, C3 1.2 (no-hardcoded-passwords is a schema-field false positive: A3 4, CA3 1, AD3 14, CAD3 13, C3 25)

## Frontend structure (fe-arch.py; Angular 22 zoneless in every product, so OnPush is not a quality marker)
p	comps	onpush%	signals%	inject_http%	subscribe_no_cleanup%	tpl_med_lines	tpl_p90	tpl_logic_per100	services	svc_med_lines	svc_p90
A3	34	100	85	9	0	51	162	10.4	7	62	89
CA3	8	0	88	12	12	217	502	9.0	2	148	148
AD3	84	0	87	0	0	33	79	6.5	17	67	96
CAD3	60	0	88	0	0	33	85	7.6	9	77	101
C3	183	0	74	0	0	24	80	6.2	33	28	102
