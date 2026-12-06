export type ProjectStatus="draft"|"active"|"on_hold"|"completed"|"archived";
export type StudyStatus="draft"|"planned"|"active"|"paused"|"completed"|"archived";
export type ProtocolStatus="draft"|"in_review"|"approved"|"retired";
export type MilestoneStatus="planned"|"in_progress"|"blocked"|"completed"|"cancelled";
const transitions:Record<string,Record<string,string[]>>={
 project:{draft:["active","archived"],active:["on_hold","completed","archived"],on_hold:["active","archived"],completed:["archived"],archived:[]},
 study:{draft:["planned","archived"],planned:["active","archived"],active:["paused","completed","archived"],paused:["active","completed","archived"],completed:["archived"],archived:[]},
 protocol:{draft:["in_review"],in_review:["draft","approved"],approved:["retired"],retired:[]},
 milestone:{planned:["in_progress","cancelled"],in_progress:["blocked","completed","cancelled"],blocked:["in_progress","cancelled"],completed:[],cancelled:[]}
};
export function canTransition(entity:"project"|"study"|"protocol"|"milestone",from:string,to:string):boolean{
 return transitions[entity]?.[from]?.includes(to)??false;
}
export function allowedTransitions(entity:"project"|"study"|"protocol"|"milestone",from:string):string[]{
 return [...(transitions[entity]?.[from]??[])];
}
