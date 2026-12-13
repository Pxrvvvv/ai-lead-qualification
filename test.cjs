const assert = require('node:assert/strict')
const workflow = require('./workflow.json')
const names = new Set(workflow.nodes.map(n => n.name))
assert.equal(names.size,44)
assert.equal(workflow.active,false)
for(const [name,groups] of Object.entries(workflow.connections)){
  assert(names.has(name))
  for(const ports of Object.values(groups))
    for(const edge of ports.flat()) assert(names.has(edge.node))
}
function run(name,json) {
  const code = workflow.nodes.find(n => n.name === name).parameters.jsCode
  return new Function('$input',code)({first:()=>({json})})[0].json
}
function qualify(data){
  const validated = run('validate the ai ouptut',data)
  const scored = run('Lead Scoring and qualification reason',validated)
  return run('route code',scored)
}
for(const [intent,points,tier,stage] of [
  ['ready_to_buy',90,'Hot','qualifiedtobuy'],
  ['evaluating',70,'Warm','appointmentscheduled'],
  ['information_only',50,'Nurture','appointmentscheduled'],
  ['unclear',40,'Nurture','appointmentscheduled'],
  ['not_a_fit',10,'Disqualified','closedlost']
]){
  const r = qualify({output:{intent,service_category:'other',summary:'Test enquiry',intent_reason:'Fixture'}})
  assert.deepEqual([r.ai_valid,r.lead_score,r.lead_tier,r.deal_stage],[true,points,tier,stage])
}
const fallback=qualify(run('LLM Fallback',{}))
assert.equal(fallback.lead_score,40)
const bad=qualify({output:{intent:'unknown'}})
assert.equal(bad.ai_valid,false)
assert.equal(bad.lead_tier,'Nurture')
console.log('Passed graph checks, five intent routes, fallback and invalid output.')
