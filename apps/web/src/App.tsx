import {useEffect,useState,type FormEvent} from "react";
import {KnowledgePanel} from "./KnowledgePanel";
import {EthicsReviewPanel} from "./EthicsReviewPanel";
const API=import.meta.env.VITE_API_URL??"http://localhost:4000/api/v1";
type Mode="register"|"login";
type Profile={id:string;name:string;email:string};
type Org={id:string;name:string;role:string};
type Project={_id:string;name:string;code:string;description:string;status:string};
type Dataset={_id:string;title:string;format:string;classification:string;status:string;recordCount?:number};
type Equipment={_id:string;name:string;assetCode:string;category:string;availabilityStatus:string};
type Booking={_id:string;equipmentId:{name:string;assetCode:string}|string;requestedBy:{_id:string;name:string}|string;startAt:string;endAt:string;purpose:string;status:string};
export function App(){
 const [mode,setMode]=useState<Mode>("register");
 const [name,setName]=useState("");const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [organizationName,setOrganizationName]=useState("");
 const [token,setToken]=useState("");const [profile,setProfile]=useState<Profile|null>(null);const [organizations,setOrganizations]=useState<Org[]>([]);
 const [activeOrg,setActiveOrg]=useState("");const [projects,setProjects]=useState<Project[]>([]);
 const [projectName,setProjectName]=useState("");const [projectCode,setProjectCode]=useState("");const [projectDescription,setProjectDescription]=useState("");
 const [datasets,setDatasets]=useState<Dataset[]>([]);const [equipment,setEquipment]=useState<Equipment[]>([]);const [bookings,setBookings]=useState<Booking[]>([]);
 const [datasetTitle,setDatasetTitle]=useState("");const [datasetFormat,setDatasetFormat]=useState("csv");const [datasetClassification,setDatasetClassification]=useState("internal");
 const [equipmentName,setEquipmentName]=useState("");const [equipmentCode,setEquipmentCode]=useState("");const [equipmentCategory,setEquipmentCategory]=useState("laboratory");
 const [bookingEquipmentId,setBookingEquipmentId]=useState("");const [bookingStart,setBookingStart]=useState("");const [bookingEnd,setBookingEnd]=useState("");const [bookingPurpose,setBookingPurpose]=useState("");
 const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function request(path:string,options:RequestInit={},accessToken=token){
  const response=await fetch(`${API}${path}`,{...options,credentials:"include",headers:{"Content-Type":"application/json",...(accessToken?{Authorization:`Bearer ${accessToken}`}:{}),...options.headers}});
  const data=response.status===204?{}:await response.json();
  if(!response.ok) throw new Error(data.error?.message??"The request could not be completed.");
  return data;
 }
 async function loadProjects(accessToken:string,organizationId:string){
  const data=await request(`/research/organizations/${organizationId}/projects`,{},accessToken);
  setProjects(data.items??[]);
 }
 async function loadResources(accessToken:string,organizationId:string){
  const [d,e,b]=await Promise.all([request(`/research/organizations/${organizationId}/datasets`,{},accessToken),request(`/research/organizations/${organizationId}/equipment`,{},accessToken),request(`/research/organizations/${organizationId}/bookings`,{},accessToken)]);
  setDatasets(d.items??[]);setEquipment(e.items??[]);setBookings(b.items??[]);
  setBookingEquipmentId(e.items?.find((item:Equipment)=>item.availabilityStatus==="available")?._id??"");
 }
 async function hydrate(accessToken:string){
  const data=await request("/auth/me",{},accessToken);setProfile(data.user);setOrganizations(data.organizations);
  const first=data.organizations?.[0]?.id??"";setActiveOrg(first);
  if(first){await Promise.all([loadProjects(accessToken,first),loadResources(accessToken,first)]);}else{setProjects([]);setDatasets([]);setEquipment([]);setBookings([]);}
 }
 useEffect(()=>{
  let active=true;
  fetch(`${API}/auth/refresh`,{method:"POST",credentials:"include"}).then(r=>r.ok?r.json():null).then(async data=>{
   if(active&&data?.accessToken){setToken(data.accessToken);await hydrate(data.accessToken);}
  }).catch(()=>undefined);
  return ()=>{active=false;};
 },[]);
 async function submit(event:FormEvent){
  event.preventDefault();setBusy(true);setMessage("");
  try{
   const path=mode==="register"?"/auth/register":"/auth/login";
   const body=mode==="register"?{name,email,password,organizationName}:{email,password};
   const data=await request(path,{method:"POST",body:JSON.stringify(body)},"");
   setToken(data.accessToken);await hydrate(data.accessToken);setMessage("Your research workspace is ready.");
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to continue.");}
  finally{setBusy(false);}
 }
 async function logout(){
  try{await request("/auth/logout",{method:"POST"},"");}
  finally{setToken("");setProfile(null);setOrganizations([]);setActiveOrg("");setProjects([]);setDatasets([]);setEquipment([]);setBookings([]);}
 }
 async function createOrganization(){
  const value=window.prompt("New research organization name");
  if(!value?.trim())return;
  try{await request("/auth/organizations",{method:"POST",body:JSON.stringify({name:value})});await hydrate(token);}
  catch(error){setMessage(error instanceof Error?error.message:"Unable to create organization.");}
 }
 async function createProject(event:FormEvent){
  event.preventDefault();if(!activeOrg)return;setBusy(true);setMessage("");
  try{
   await request(`/research/organizations/${activeOrg}/projects`,{method:"POST",body:JSON.stringify({name:projectName,code:projectCode,description:projectDescription})});
   setProjectName("");setProjectCode("");setProjectDescription("");await loadProjects(token,activeOrg);setMessage("Project created in this organization.");
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to create project.");}
  finally{setBusy(false);}
 }
 async function switchOrganization(id:string){setActiveOrg(id);setProjects([]);setDatasets([]);setEquipment([]);setBookings([]);try{await Promise.all([loadProjects(token,id),loadResources(token,id)]);}catch(error){setMessage(error instanceof Error?error.message:"Unable to load organization resources.");}}
 async function createDataset(event:FormEvent){event.preventDefault();if(!activeOrg)return;setBusy(true);try{await request(`/research/organizations/${activeOrg}/datasets`,{method:"POST",body:JSON.stringify({title:datasetTitle,format:datasetFormat,classification:datasetClassification})});setDatasetTitle("");await loadResources(token,activeOrg);setMessage("Dataset metadata registered.");}catch(error){setMessage(error instanceof Error?error.message:"Unable to register dataset.");}finally{setBusy(false);}}
 async function createEquipment(event:FormEvent){event.preventDefault();if(!activeOrg)return;setBusy(true);try{await request(`/research/organizations/${activeOrg}/equipment`,{method:"POST",body:JSON.stringify({name:equipmentName,assetCode:equipmentCode,category:equipmentCategory})});setEquipmentName("");setEquipmentCode("");await loadResources(token,activeOrg);setMessage("Equipment registered.");}catch(error){setMessage(error instanceof Error?error.message:"Unable to register equipment.");}finally{setBusy(false);}}
 async function createBooking(event:FormEvent){event.preventDefault();if(!activeOrg||!bookingEquipmentId)return;setBusy(true);try{await request(`/research/organizations/${activeOrg}/bookings`,{method:"POST",body:JSON.stringify({equipmentId:bookingEquipmentId,startAt:new Date(bookingStart).toISOString(),endAt:new Date(bookingEnd).toISOString(),purpose:bookingPurpose})});setBookingPurpose("");await loadResources(token,activeOrg);setMessage("Booking request submitted for approval.");}catch(error){setMessage(error instanceof Error?error.message:"Unable to request equipment.");}finally{setBusy(false);}}
 async function decideBooking(id:string,decision:"approved"|"rejected"){try{await request(`/research/organizations/${activeOrg}/bookings/${id}/decision`,{method:"PATCH",body:JSON.stringify({decision})});await loadResources(token,activeOrg);setMessage(`Booking ${decision}.`);}catch(error){setMessage(error instanceof Error?error.message:"Unable to update booking.");}}
 const activeRole=organizations.find(o=>o.id===activeOrg)?.role??"";
 const canManageEquipment=["owner","admin","principal_investigator"].includes(activeRole);
 const canRegisterDataset=["owner","admin","principal_investigator","data_steward"].includes(activeRole);
 return <main className="shell">
  <nav><div className="brand"><span className="brand-mark">R</span>ResearchOps</div><span className="nav-label">{profile?"RESEARCH WORKSPACE":"IDENTITY & TENANCY"}</span></nav>
  <section className="hero"><p className="eyebrow">THE OPERATING SYSTEM FOR RESEARCH TEAMS</p><h1>Research moves<br/><em>better together.</em></h1><p className="intro">Coordinate research projects, protocols, resources and decisions — with organization access governed by your team.</p><div className="hero-foot"><span className="status-dot"/> Research workspace <span className="separator">·</span> Projects, studies, protocols and milestones</div></section>
  {profile?<section className="panel workspace">
   <div className="panel-heading"><div><p className="eyebrow">YOUR ACCOUNT</p><h2>Welcome back, {profile.name}</h2><p className="muted">{profile.email}</p></div><button className="secondary" onClick={logout}>Sign out</button></div>
   <div className="panel-heading org-heading"><div><p className="eyebrow">ORGANIZATION ACCESS</p><h2>Your research workspaces</h2></div><button onClick={createOrganization}>＋ New organization</button></div>
   <div className="org-grid">{organizations.map(org=><button className={activeOrg===org.id?"org-card selected":"org-card"} key={org.id} onClick={()=>switchOrganization(org.id)}><span className="org-symbol">⌂</span><span><strong>{org.name}</strong><small>{org.role.replaceAll("_"," ")}</small></span></button>)}</div>
   <div className="research-heading"><div><p className="eyebrow">RESEARCH PORTFOLIO</p><h2>Projects</h2><p className="muted">Tenant-scoped project records and validated research lifecycles.</p></div><span className="count-pill">{projects.length} projects</span></div>
   <form className="project-form" onSubmit={createProject}>
    <label>Project name<input required minLength={2} maxLength={160} value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="e.g. Climate resilience study"/></label>
    <label>Project code<input required minLength={2} maxLength={32} pattern="[A-Za-z0-9-]+" value={projectCode} onChange={e=>setProjectCode(e.target.value)} placeholder="e.g. CLIMATE-01"/></label>
    <label className="wide">Description<input maxLength={4000} value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} placeholder="Purpose and expected outcomes"/></label>
    <button className="submit" disabled={busy||!activeOrg}>{busy?"Saving…":"＋ Create project"}</button>
   </form>
   <div className="project-grid">{projects.map(project=><article className="project-card" key={project._id}><div className="project-top"><span className="project-code">{project.code}</span><span className={`state state-${project.status}`}>{project.status.replaceAll("_"," ")}</span></div><h3>{project.name}</h3><p>{project.description||"No description provided."}</p><small>Research project · Organization scoped</small></article>)}</div>
   {projects.length===0&&<p className="empty-state">No projects yet. Create the first project for this organization.</p>}
   <p className="note">Project and study access is resolved from your authenticated organization membership. Client-supplied organization IDs never grant access.</p>
   <section className="resources-section"><div className="research-heading"><div><p className="eyebrow">SHARED RESEARCH RESOURCES</p><h2>Datasets & equipment</h2><p className="muted">Metadata registry, equipment booking and review decisions.</p></div></div>
    <div className="resource-forms">{canRegisterDataset&&(<form className="resource-form" onSubmit={createDataset}><h3>Register dataset metadata</h3><label>Dataset title<input required minLength={2} maxLength={180} value={datasetTitle} onChange={e=>setDatasetTitle(e.target.value)} placeholder="Dataset name"/></label><label>Format<input required maxLength={40} value={datasetFormat} onChange={e=>setDatasetFormat(e.target.value)} placeholder="csv, parquet, json"/></label><label>Classification<select value={datasetClassification} onChange={e=>setDatasetClassification(e.target.value)}><option value="public">Public</option><option value="internal">Internal</option><option value="confidential">Confidential</option><option value="restricted">Restricted</option></select></label><button className="submit" disabled={busy}>＋ Add dataset</button></form>)}
     {canManageEquipment&&(<form className="resource-form" onSubmit={createEquipment}><h3>Register equipment</h3><label>Equipment name<input required minLength={2} value={equipmentName} onChange={e=>setEquipmentName(e.target.value)} placeholder="Instrument or resource"/></label><label>Asset code<input required minLength={2} value={equipmentCode} onChange={e=>setEquipmentCode(e.target.value)} placeholder="LAB-001"/></label><label>Category<input required minLength={2} value={equipmentCategory} onChange={e=>setEquipmentCategory(e.target.value)} placeholder="Laboratory"/></label><button className="submit" disabled={busy}>＋ Add equipment</button></form>)}</div>
    <div className="resource-columns"><div><h3 className="subhead">Dataset registry</h3><div className="resource-list">{datasets.map(item=><article className="resource-card" key={item._id}><strong>{item.title}</strong><span>{item.format} · {item.classification} · {item.status}</span></article>)}{datasets.length===0&&<p className="empty-state">No dataset metadata registered.</p>}</div></div><div><h3 className="subhead">Equipment inventory</h3><div className="resource-list">{equipment.map(item=><article className="resource-card" key={item._id}><strong>{item.name}</strong><span>{item.assetCode} · {item.category} · {item.availabilityStatus}</span></article>)}{equipment.length===0&&<p className="empty-state">No equipment registered.</p>}</div></div></div>
    <form className="booking-form" onSubmit={createBooking}><h3>Request equipment booking</h3><label>Equipment<select required value={bookingEquipmentId} onChange={e=>setBookingEquipmentId(e.target.value)}><option value="">Select available equipment</option>{equipment.filter(item=>item.availabilityStatus==="available").map(item=><option key={item._id} value={item._id}>{item.name} ({item.assetCode})</option>)}</select></label><label>Start<input required type="datetime-local" value={bookingStart} onChange={e=>setBookingStart(e.target.value)}/></label><label>End<input required type="datetime-local" value={bookingEnd} onChange={e=>setBookingEnd(e.target.value)}/></label><label>Purpose<input required minLength={10} maxLength={2000} value={bookingPurpose} onChange={e=>setBookingPurpose(e.target.value)} placeholder="Describe the planned use"/></label><button className="submit" disabled={busy||!bookingEquipmentId}>Request approval</button></form>
    <h3 className="subhead approval-title">Equipment booking approvals</h3><div className="booking-list">{bookings.map(item=>{const requester=typeof item.requestedBy==="string"?item.requestedBy:item.requestedBy.name;const equipmentName=typeof item.equipmentId==="string"?"Equipment":item.equipmentId.name;return <article className="booking-card" key={item._id}><div><strong>{equipmentName}</strong><span>{requester} · {new Date(item.startAt).toLocaleString()} – {new Date(item.endAt).toLocaleString()}</span><small>{item.purpose}</small></div><div className="booking-actions"><span className={`state state-${item.status}`}>{item.status}</span>{item.status==="pending"&&canManageEquipment&&typeof item.requestedBy!=="string"&&item.requestedBy._id!==profile.id&&<><button onClick={()=>decideBooking(item._id,"approved")}>Approve</button><button className="secondary" onClick={()=>decideBooking(item._id,"rejected")}>Reject</button></>}</div></article>;})}{bookings.length===0&&<p className="empty-state">No equipment booking requests yet.</p>}</div>
    <p className="note">Only metadata and HTTPS storage references are recorded; this milestone does not upload files or store research data. Booking decisions are recorded separately and requesters cannot approve their own requests.</p>
   </section>
   <EthicsReviewPanel token={token} organizationId={activeOrg} role={activeRole} userId={profile?.id??""}/>
   <KnowledgePanel token={token} organizationId={activeOrg} role={activeRole}/>
   {message&&<p className="message" role="status">{message}</p>}
  </section>:<section className="panel auth-panel">
   <div className="auth-copy"><p className="eyebrow">IDENTITY & ORGANIZATION TENANCY</p><h2>{mode==="register"?"Create your research workspace":"Welcome back"}</h2><p className="muted">One account for your research teams, with organization membership enforced server-side.</p><div className="security-points"><span>✓ Salted password hashing</span><span>✓ Rotating HttpOnly sessions</span><span>✓ Organization-scoped roles</span></div></div>
   <div className="auth-form-wrap"><div className="tabs"><button className={mode==="register"?"active":""} onClick={()=>setMode("register")}>Create account</button><button className={mode==="login"?"active":""} onClick={()=>setMode("login")}>Sign in</button></div>
    <form onSubmit={submit}>
     {mode==="register"&&<label>Full name<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label>}
     <label>Work email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@research.org"/></label>
     <label>Password<input required type="password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 12 characters"/></label>
     {mode==="register"&&<label>Organization name<input required minLength={2} maxLength={120} value={organizationName} onChange={e=>setOrganizationName(e.target.value)} placeholder="Research institute or lab"/></label>}
     <button className="submit" disabled={busy}>{busy?"Please wait…":mode==="register"?"Create secure workspace":"Sign in securely"}</button>
    </form>
    {message&&<p className="message" role="status">{message}</p>}
    <p className="fine-print">Use synthetic research data only. MFA and account recovery are not yet available.</p>
   </div>
  </section>}
  <footer><span>RESEARCHOPS / RESEARCH WORKSPACE</span><span>Coordinate responsibly. Preserve context.</span></footer>
 </main>;
}
