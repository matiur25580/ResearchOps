const capabilities=[
  {number:"01",title:"Research projects",detail:"Bring study plans, protocols, milestones and teams into one coordinated workspace."},
  {number:"02",title:"Shared resources",detail:"Make dataset metadata and equipment availability easier to discover and coordinate."},
  {number:"03",title:"Governance & history",detail:"Keep approvals, decisions and research knowledge connected to project context."}
];
export function App(){
  return <main className="shell">
    <nav><div className="brand"><span className="brand-mark">R</span><span>ResearchOps</span></div><span className="nav-label">ENTERPRISE FOUNDATION</span></nav>
    <section className="hero">
      <p className="eyebrow">THE OPERATING SYSTEM FOR RESEARCH TEAMS</p>
      <h1>Research moves<br/><em>better together.</em></h1>
      <p className="intro">A shared operating workspace for research groups to coordinate projects, protocols, resources and decisions — while keeping the context behind every milestone connected.</p>
      <div className="hero-foot"><span className="status-dot"/> Platform foundation initialized <span className="separator">·</span> Research workflows are planned, not yet enabled</div>
    </section>
    <section className="capability-panel">
      <div className="panel-heading"><div><p className="eyebrow">PLATFORM DIRECTION</p><h2>From fragmented work to shared progress</h2></div><span className="panel-count">03 PILLARS</span></div>
      <div className="capabilities">{capabilities.map(item=><article className="capability" key={item.number}><span className="number">{item.number}</span><div><h3>{item.title}</h3><p>{item.detail}</p><small>PLANNED</small></div><span className="arrow">↗</span></article>)}</div>
    </section>
    <footer><span>RESEARCHOPS / ENTERPRISE FOUNDATION</span><span>Coordinate responsibly. Preserve context.</span></footer>
  </main>;
}
