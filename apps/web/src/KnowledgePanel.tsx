import {useCallback,useEffect,useState,type FormEvent} from "react";
const API=import.meta.env.VITE_API_URL??"http://localhost:4000/api/v1";
type Knowledge={_id:string;title:string;summary:string;content:string;category:string;tags:string[];createdAt:string;authorId?:{name:string}};
type Decision={_id:string;title:string;decisionType:string;outcome:string;rationale:string;createdAt:string;decidedBy?:{name:string}};
type Report={knowledge:{total:number;byCategory:{_id:string;count:number}[]};decisions:{total:number;byOutcome:{_id:string;count:number}[]};audit:{totalEvents:number};last30Days:{knowledgeRecords:number;decisions:number}};
type Props={token:string;organizationId:string;role:string};
export function KnowledgePanel({token,organizationId,role}:Props){
 const [records,setRecords]=useState<Knowledge[]>([]);const [decisions,setDecisions]=useState<Decision[]>([]);
 const [report,setReport]=useState<Report|null>(null);const [query,setQuery]=useState("");
 const [title,setTitle]=useState("");const [summary,setSummary]=useState("");const [content,setContent]=useState("");const [category,setCategory]=useState("finding");const [tags,setTags]=useState("");
 const [decisionTitle,setDecisionTitle]=useState("");const [decisionType,setDecisionType]=useState("methodology");const [outcome,setOutcome]=useState("recorded");const [rationale,setRationale]=useState("");
 const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const canDecide=["owner","admin","principal_investigator"].includes(role);
 const canContribute=["owner","admin","principal_investigator","researcher","data_steward"].includes(role);
 const request=useCallback(async(path:string,options:RequestInit={})=>{
  const response=await fetch(`${API}${path}`,{...options,credentials:"include",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`,...options.headers}});
  const data=response.status===204?{}:await response.json();if(!response.ok)throw new Error(data.error?.message??"The request could not be completed.");return data;
 },[token]);
 const load=useCallback(async()=>{
  if(!organizationId||!token)return;
  try{const [k,d,r]=await Promise.all([
   request(`/knowledge/organizations/${organizationId}/knowledge?limit=20${query.trim()?`&q=${encodeURIComponent(query.trim())}`:""}`),
   request(`/knowledge/organizations/${organizationId}/decisions?limit=20`),
   request(`/knowledge/organizations/${organizationId}/reports`)
  ]);setRecords(k.items??[]);setDecisions(d.items??[]);setReport(r);}
  catch(error){setMessage(error instanceof Error?error.message:"Unable to load research knowledge.");}
 },[organizationId,query,request]);
 useEffect(()=>{void load();},[load]);
 async function createRecord(event:FormEvent){event.preventDefault();setBusy(true);setMessage("");try{
  await request(`/knowledge/organizations/${organizationId}/knowledge`,{method:"POST",body:JSON.stringify({title,summary,content,category,tags:tags.split(",").map(v=>v.trim()).filter(Boolean)})});
  setTitle("");setSummary("");setContent("");setTags("");await load();setMessage("Knowledge record added to the append-only research library.");
 }catch(error){setMessage(error instanceof Error?error.message:"Unable to add knowledge record.");}finally{setBusy(false);}}
 async function createDecision(event:FormEvent){event.preventDefault();setBusy(true);setMessage("");try{
  await request(`/knowledge/organizations/${organizationId}/decisions`,{method:"POST",body:JSON.stringify({title:decisionTitle,decisionType,outcome,rationale})});
  setDecisionTitle("");setRationale("");await load();setMessage("Decision recorded in the append-only decision ledger.");
 }catch(error){setMessage(error instanceof Error?error.message:"Unable to record decision.");}finally{setBusy(false);}}
 return <section className="knowledge-section">
  <div className="research-heading"><div><p className="eyebrow">RESEARCH KNOWLEDGE & GOVERNANCE</p><h2>Institutional memory</h2><p className="muted">Searchable research notes, attributable decisions and organization-level activity reporting.</p></div></div>
  {report&&<div className="knowledge-metrics"><article><strong>{report.knowledge.total}</strong><span>Knowledge records</span></article><article><strong>{report.decisions.total}</strong><span>Recorded decisions</span></article><article><strong>{report.audit.totalEvents}</strong><span>Audit events</span></article><article><strong>{report.last30Days.knowledgeRecords+report.last30Days.decisions}</strong><span>New records · 30 days</span></article></div>}
  {canContribute&&<form className="knowledge-form" onSubmit={createRecord}><h3>Add a knowledge record</h3><label>Title<input required minLength={3} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Research finding or operational note"/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="methodology">Methodology</option><option value="finding">Finding</option><option value="dataset_note">Dataset note</option><option value="equipment_note">Equipment note</option><option value="policy">Policy</option><option value="meeting_note">Meeting note</option><option value="other">Other</option></select></label><label>Summary<input required minLength={10} maxLength={2000} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Short searchable abstract"/></label><label>Tags<input value={tags} onChange={e=>setTags(e.target.value)} placeholder="climate, fieldwork, protocol"/></label><label className="wide">Record content<textarea required minLength={20} maxLength={20000} rows={4} value={content} onChange={e=>setContent(e.target.value)} placeholder="Capture context, method, findings and reproducibility notes"/></label><button className="submit" disabled={busy}>{busy?"Saving…":"＋ Add to knowledge library"}</button></form>}
  {canDecide&&<form className="knowledge-form decision-form" onSubmit={createDecision}><h3>Record a governance decision</h3><label>Decision title<input required minLength={3} maxLength={180} value={decisionTitle} onChange={e=>setDecisionTitle(e.target.value)} placeholder="Decision or approval title"/></label><label>Decision type<select value={decisionType} onChange={e=>setDecisionType(e.target.value)}><option value="methodology">Methodology</option><option value="data_access">Data access</option><option value="resource_allocation">Resource allocation</option><option value="protocol">Protocol</option><option value="publication">Publication</option><option value="governance">Governance</option><option value="other">Other</option></select></label><label>Outcome<select value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="recorded">Recorded</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="deferred">Deferred</option></select></label><label className="wide">Rationale<textarea required minLength={10} maxLength={4000} rows={3} value={rationale} onChange={e=>setRationale(e.target.value)} placeholder="Document the evidence, reasoning and conditions"/></label><button className="submit" disabled={busy}>＋ Record decision</button></form>}
  <div className="knowledge-columns"><div><div className="knowledge-list-heading"><h3>Knowledge library</h3><input aria-label="Search knowledge records" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, summary, content or tags"/></div>{records.map(item=><article className="knowledge-card" key={item._id}><div className="project-top"><span className="project-code">{item.category.replaceAll("_"," ")}</span><span className="muted">{new Date(item.createdAt).toLocaleDateString()}</span></div><h4>{item.title}</h4><p>{item.summary}</p><small>{item.authorId?.name??"Research member"} · {item.tags.join(" · ")}</small></article>)}{records.length===0&&<p className="empty-state">No matching knowledge records yet.</p>}</div>
   <div><h3 className="subhead">Decision register</h3>{decisions.map(item=><article className="knowledge-card" key={item._id}><div className="project-top"><span className="project-code">{item.decisionType.replaceAll("_"," ")}</span><span className={`state state-${item.outcome}`}>{item.outcome}</span></div><h4>{item.title}</h4><p>{item.rationale}</p><small>{item.decidedBy?.name??"Organization manager"} · {new Date(item.createdAt).toLocaleDateString()}</small></article>)}{decisions.length===0&&<p className="empty-state">No governance decisions recorded.</p>}</div>
  </div>
  {message&&<p className="note" role="status">{message}</p>}
  <p className="note">Knowledge records and decisions are append-only through this API. Use synthetic research information only; do not store participant data, unpublished sensitive findings or regulated datasets here.</p>
 </section>;
}
