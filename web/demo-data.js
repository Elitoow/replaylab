export const demoBaseline={version:'ReplayLab demo/1.0',status:'passed',tests:[
{id:'input-contract',status:'passed',duration_s:0.14,exit_code:0,output_sha256:'a'.repeat(64),stdout:'Synthetic fixture: input contract accepted.'},
{id:'vehicle-step',status:'passed',duration_s:0.42,exit_code:0,output_sha256:'b'.repeat(64),stdout:'Synthetic fixture: deterministic step result.'},
{id:'hud-layout',status:'passed',duration_s:0.31,exit_code:0,output_sha256:'c'.repeat(64),stdout:'Synthetic fixture: layout snapshot matched.'},
{id:'save-roundtrip',status:'passed',duration_s:0.08,exit_code:0,output_sha256:'d'.repeat(64),stdout:'Synthetic fixture: save round-trip completed.'}
]};
export const demoCurrent={version:'ReplayLab demo/1.0',status:'attention',tests:[
{id:'input-contract',status:'passed',duration_s:0.16,exit_code:0,output_sha256:'a'.repeat(64),stdout:'Synthetic fixture: input contract accepted.'},
{id:'vehicle-step',status:'failed',duration_s:0.53,exit_code:1,output_sha256:'e'.repeat(64),stderr:'Synthetic fixture: expected speed 12.0; observed 11.7.'},
{id:'hud-layout',status:'passed',duration_s:0.29,exit_code:0,output_sha256:'c'.repeat(64),stdout:'Synthetic fixture: layout snapshot matched.'},
{id:'save-roundtrip',status:'passed',duration_s:0.09,exit_code:0,output_sha256:'f'.repeat(64),stdout:'Synthetic fixture: output evidence changed; review.'},
{id:'new-audio-check',status:'passed',duration_s:0.67,exit_code:0,output_sha256:'1'.repeat(64),stdout:'Synthetic fixture: newly added test.'}
]};
