import {useEffect,useState,type FormEvent} from "react";
const API=import.meta.env.VITE_API_URL??"http://localhost:4000/api/v1";
type Mode="register"|"login";
type Profile={id:string;name:string;email:string};
type Org={id:string;name:string;role:string};
type Project={_id:string;name:string;code:string;description:string;status:string};
export function App(){
 const [mode,setMode]=useState<Mode>("register");
 const [name,setName]=useState("");const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [organizationName,setOrganizationName]=useState("");
 const [token,setToken]=useState("");const [profile,setProfile]=useState<Profile|null>(null);const [organizations,setOrganizations]=useState<Org[]>([]);
 const [activeOrg,setActiveOrg]=useState("");const [projects,setProjects]=useState<Project[]>([]);
 const [projectName,setProjectName]=useState("");const [projectCode,setProjectCode]=useState("");const [projectDescription,setProjectDescription]=useState("");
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
 async function hydrate(accessToken:string){
  const data=await request("/auth/me",{},accessToken);setProfile(data.user);setOrganizations(data.organizations);
  const first=data.organizations?.[0]?.id??"";setActiveOrg(first);
  if(first)await loadProjects(accessToken,first);else setProjects([]);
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
  finally{setToken("");setProfile(null);setOrganizations([]);setActiveOrg("");setProjects([]);}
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
 async function switchOrganization(id:string){setActiveOrg(id);setProjects([]);try{await loadProjects(token,id);}catch(error){setMessage(error instanceof Error?error.message:"Unable to load projects.");}}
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
