const transitions:Record<string,string[]>={draft:["submitted"],submitted:["under_review"],changes_requested:["submitted"],under_review:["approved","rejected","changes_requested"],approved:["closed"],rejected:["closed"],closed:[]};
export function canTransitionEthicsReview(from:string,to:string){return transitions[from]?.includes(to)??false;}
export function validApprovalWindow(expiresAt:Date,nextReviewAt:Date|null,now=new Date()){
 if(Number.isNaN(expiresAt.getTime())||expiresAt<=now)return false;
 if(nextReviewAt&&(Number.isNaN(nextReviewAt.getTime())||nextReviewAt<=now||nextReviewAt>expiresAt))return false;
 return true;
}
