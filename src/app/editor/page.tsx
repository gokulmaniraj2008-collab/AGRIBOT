"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Kind = "rover" | "tank" | "pump" | "controller" | "row" | "valve" | "sensor" | "plant";
type Item = { id: string; kind: Kind; name: string; x: number; y: number; rotation: number; scale: number; color: string };
type Link = { id: string; from: string; to: string; type: "pipe" | "wire" };
type Point = { x: number; y: number };
type Design = { items: Item[]; links: Link[]; route: Point[] };

const initial: Design = {
  items: [
    { id:"tank",kind:"tank",name:"Water tank",x:105,y:110,rotation:0,scale:1,color:"#2787ad" },
    { id:"pump",kind:"pump",name:"Pump motor",x:215,y:110,rotation:0,scale:1,color:"#e27a35" },
    { id:"controller",kind:"controller",name:"ESP32 controller",x:105,y:220,rotation:0,scale:1,color:"#667d6a" },
    { id:"rover",kind:"rover",name:"AGRIBOT rover",x:520,y:360,rotation:0,scale:1,color:"#e3a72f" },
    ...[0,1,2,3].map((n)=>({id:`row-${n+1}`,kind:"row" as Kind,name:`Crop row ${n+1}`,x:390+n*100,y:135,rotation:0,scale:1,color:"#63934c"})),
    ...[0,1,2,3].map((n)=>({id:`valve-${n+1}`,kind:"valve" as Kind,name:`Valve ${n+1}`,x:390+n*100,y:205,rotation:0,scale:1,color:"#647b85"})),
    ...[0,1,2,3].map((n)=>({id:`sensor-${n+1}`,kind:"sensor" as Kind,name:`Moisture sensor ${n+1}`,x:390+n*100,y:270,rotation:0,scale:1,color:"#d3ad48"})),
  ],
  links: [{id:"pipe-main",from:"tank",to:"pump",type:"pipe"},{id:"wire-main",from:"controller",to:"pump",type:"wire"}],
  route: [{x:520,y:360},{x:520,y:320},{x:520,y:235},{x:520,y:180},{x:520,y:320}]
};

const palette: {kind:Kind;label:string;color:string}[] = [
  {kind:"rover",label:"Rover",color:"#e3a72f"},{kind:"tank",label:"Water tank",color:"#2787ad"},
  {kind:"pump",label:"Pump motor",color:"#e27a35"},{kind:"controller",label:"Controller",color:"#667d6a"},
  {kind:"row",label:"Crop row",color:"#63934c"},{kind:"valve",label:"Valve",color:"#647b85"},
  {kind:"sensor",label:"Sensor",color:"#d3ad48"},{kind:"plant",label:"Plant",color:"#4f9b42"}
];

function glyph(kind:Kind) {
  return ({rover:"▣",tank:"▤",pump:"◉",controller:"▦",row:"▥",valve:"◇",sensor:"⌁",plant:"♣"} as Record<Kind,string>)[kind];
}

export default function FieldEditor() {
  const [design,setDesign] = useState<Design>(initial);
  const [selected,setSelected] = useState<string|null>("rover");
  const [tool,setTool] = useState<"select"|"pipe"|"wire"|"route">("select");
  const [pending,setPending] = useState<string|null>(null);
  const [saved,setSaved] = useState(false);
  const [history,setHistory] = useState<Design[]>([]);
  const [future,setFuture] = useState<Design[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{id:string;dx:number;dy:number}|null>(null);
  const active = design.items.find(item=>item.id===selected) ?? null;
  const byId = useMemo(()=>new Map(design.items.map(item=>[item.id,item])),[design.items]);

  useEffect(()=>{ try { const raw=localStorage.getItem("agribot-field-layout-v1"); if(raw){const parsed=JSON.parse(raw) as Design;if(parsed.items&&parsed.links&&parsed.route)setDesign(parsed);} } catch {} },[]);

  function commit(next:Design) { setHistory(old=>[...old.slice(-29),design]);setFuture([]);setDesign(next);setSaved(false); }
  function save() { localStorage.setItem("agribot-field-layout-v1",JSON.stringify(design));setSaved(true); }
  function undo() { const prev=history.at(-1);if(!prev)return;setFuture(old=>[design,...old]);setHistory(old=>old.slice(0,-1));setDesign(prev);setSaved(false); }
  function redo() { const next=future[0];if(!next)return;setHistory(old=>[...old,design]);setFuture(old=>old.slice(1));setDesign(next);setSaved(false); }
  function point(event:React.PointerEvent<SVGSVGElement>) { const rect=svgRef.current!.getBoundingClientRect();return {x:(event.clientX-rect.left)*900/rect.width,y:(event.clientY-rect.top)*540/rect.height}; }
  function add(kind:Kind) { const n=design.items.filter(i=>i.kind===kind).length+1;const item:Item={id:`${kind}-${Date.now()}`,kind,name:`${palette.find(p=>p.kind===kind)?.label??kind} ${n}`,x:330+Math.random()*250,y:320+Math.random()*120,rotation:0,scale:1,color:palette.find(p=>p.kind===kind)?.color??"#63934c"};commit({...design,items:[...design.items,item]});setSelected(item.id);setTool("select"); }
  function pointerDown(e:React.PointerEvent<SVGSVGElement>,id:string) { if(tool==="pipe"||tool==="wire"){if(!pending){setPending(id);}else if(pending!==id){commit({...design,links:[...design.links,{id:`link-${Date.now()}`,from:pending,to:id,type:tool}]});setPending(null);setTool("select");}return;} if(tool==="route"){const p=point(e);commit({...design,route:[...design.route,p]});return;}const p=point(e);const item=byId.get(id);if(!item)return;setSelected(id);drag.current={id,dx:p.x-item.x,dy:p.y-item.y};e.currentTarget.setPointerCapture(e.pointerId); }
  function pointerMove(e:React.PointerEvent<SVGSVGElement>) { if(!drag.current)return;const p=point(e);const d=drag.current;setDesign(old=>({...old,items:old.items.map(i=>i.id===d.id?{...i,x:Math.max(25,Math.min(875,p.x-d.dx)),y:Math.max(25,Math.min(515,p.y-d.dy))}:i)}));setSaved(false); }
  function pointerUp(){if(drag.current){setHistory(old=>[...old.slice(-29),design]);setFuture([]);drag.current=null;}}
  function patch(changes:Partial<Item>) { if(!active)return;commit({...design,items:design.items.map(i=>i.id===active.id?{...i,...changes}:i)}); }
  function removeSelected(){if(!selected)return;commit({...design,items:design.items.filter(i=>i.id!==selected),links:design.links.filter(l=>l.from!==selected&&l.to!==selected)});setSelected(null);}
  function exportDesign(){const blob=new Blob([JSON.stringify(design,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="agribot-field-layout.json";a.click();URL.revokeObjectURL(url);}
  function clearRoute(){commit({...design,route:[]});}
  const button=(active:boolean)=>({border:"1px solid #dce6d8",borderRadius:9,padding:"9px 11px",background:active?"#285b3a":"#fff",color:active?"#fff":"#38543c",fontSize:11,fontWeight:800 as const,cursor:"pointer"});

  return <main className="field-editor-page" style={{minHeight:"100svh",background:"#edf3e9",color:"#203b28",fontFamily:"Arial, sans-serif",padding:"16px",display:"flex",flexDirection:"column",gap:12}}>
    <header className="field-editor-header" style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",maxWidth:1500,width:"100%",margin:"0 auto"}}>
      <div><a href="/" style={{color:"#285b3a",fontWeight:900,fontSize:12,letterSpacing:".16em",textDecoration:"none"}}>← AGRIBOT</a><h1 style={{fontSize:25,margin:"8px 0 3px"}}>Field layout editor</h1><p style={{margin:0,color:"#718773",fontSize:12}}>Move objects, create pipe and wire connections, and draw the rover route.</p></div>
      <div className="field-editor-actions" style={{display:"flex",gap:7,flexWrap:"wrap"}}><button style={button(false)} onClick={undo} disabled={!history.length}>↶ Undo</button><button style={button(false)} onClick={redo} disabled={!future.length}>↷ Redo</button><button style={button(false)} onClick={exportDesign}>Export JSON</button><button style={button(saved)} onClick={save}>{saved?"✓ Saved":"Save layout"}</button></div>
    </header>
    <div className="editor-layout" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) 270px",gap:12,maxWidth:1500,width:"100%",margin:"0 auto",alignItems:"start"}}>
      <section className="editor-canvas-panel" style={{background:"#f9fcf6",border:"1px solid #d3e0cf",borderRadius:16,padding:12,boxShadow:"0 12px 30px #35533012",minWidth:0}}>
        <div className="field-editor-toolbar" style={{display:"flex",gap:7,flexWrap:"wrap",marginBottom:10}}>
          <button style={button(tool==="select")} onClick={()=>{setTool("select");setPending(null)}}>↖ Select / Move</button>
          <button style={button(tool==="pipe")} onClick={()=>{setTool("pipe");setPending(null)}}>＋ Pipe link</button>
          <button style={button(tool==="wire")} onClick={()=>{setTool("wire");setPending(null)}}>⌁ Wire link</button>
          <button style={button(tool==="route")} onClick={()=>{setTool("route");setPending(null)}}>⌖ Draw rover route</button>
          <button style={button(false)} onClick={clearRoute}>Clear route</button>
        </div>
        <div className="editor-hint-row" style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap",margin:"0 2px 9px",fontSize:10,color:"#718773"}}><span>{tool==="select"?"Drag objects to reposition them":tool==="route"?"Tap or click the field to add route points":`Choose two objects to create a ${tool} connection`}</span><span>{design.items.length} objects · {design.links.length} connections</span></div>
        <div className="editor-canvas-scroll"><svg className="editor-canvas" ref={svgRef} viewBox="0 0 900 540" role="img" aria-label="Editable top-down agricultural field layout" onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onClick={e=>{if(tool==="route"&&!(e.target as Element).closest("[data-object]")){const p=point({clientX:e.clientX,clientY:e.clientY} as React.PointerEvent<SVGSVGElement>);commit({...design,route:[...design.route,p]});}}} style={{width:"100%",display:"block",borderRadius:12,background:"#dfead8",touchAction:"none",border:"1px solid #c8d9c2"}}>
          <defs><pattern id="fieldgrid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M 30 0 L 0 0 0 30" fill="none" stroke="#b9cdb0" strokeWidth="1"/></pattern><pattern id="soil" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#b58c63"/><circle cx="3" cy="5" r="1" fill="#9c744f"/><circle cx="10" cy="11" r=".8" fill="#d2aa7c"/></pattern></defs>
          <rect width="900" height="540" fill="url(#fieldgrid)"/><rect x="295" y="45" width="575" height="450" rx="18" fill="#c5d9b9" stroke="#8eaf81" strokeWidth="2"/>
          {design.items.filter(i=>i.kind==="row").map(i=><g key={i.id} data-object="true" onPointerDown={e=>pointerDown(e as unknown as React.PointerEvent<SVGSVGElement>,i.id)} transform={`translate(${i.x} ${i.y}) rotate(${i.rotation}) scale(${i.scale})`} style={{cursor:tool==="select"?"grab":"crosshair",touchAction:"none"}}><rect x="-22" y="-105" width="44" height="210" rx="16" fill="url(#soil)" stroke="#9b744e" strokeWidth="1.5"/>{Array.from({length:7},(_,n)=><g key={n} transform={`translate(0 ${-82+n*27})`}><path d="M0 5 Q-17 -18 -19 -4 Q-10 1 0 5 Q16 -20 20 -5 Q10 1 0 5" fill="#4f9347"/><path d="M0 5V-5" stroke="#396e37" strokeWidth="2"/></g>)}</g>)}
          {design.links.map(link=>{const a=byId.get(link.from),b=byId.get(link.to);if(!a||!b)return null;return <g key={link.id}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={link.type==="pipe"?"#188ac0":"#596b77"} strokeWidth={link.type==="pipe"?9:3} strokeLinecap="round"/><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={link.type==="pipe"?"#75d4f1":"#dce5e8"} strokeWidth={link.type==="pipe"?3:1} strokeDasharray={link.type==="wire"?"5 5":"none"}/></g>})}
          {design.route.length>1&&<polyline points={design.route.map(p=>`${p.x},${p.y}`).join(" ")} fill="none" stroke="#d78d1f" strokeWidth="5" strokeDasharray="10 7" strokeLinecap="round" strokeLinejoin="round"/>}
          {design.route.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="5" fill="#fff" stroke="#c47a13" strokeWidth="3"/>)}
          {design.items.filter(i=>i.kind!=="row").map(i=><g key={i.id} onPointerDown={e=>pointerDown(e as unknown as React.PointerEvent<SVGSVGElement>,i.id)} transform={`translate(${i.x} ${i.y}) rotate(${i.rotation}) scale(${i.scale})`} style={{cursor:tool==="select"?"grab":"crosshair",touchAction:"none"}}>
            <circle r={selected===i.id?31:27} fill={selected===i.id?"#ffffff":"#f8fbf5"} stroke={selected===i.id?"#285b3a":"#a9bea2"} strokeWidth={selected===i.id?3:1.5}/>
            {i.kind==="tank"?<rect x="-14" y="-17" width="28" height="34" rx="7" fill={i.color}/>:i.kind==="pump"?<circle r="15" fill={i.color}/>:i.kind==="rover"?<><rect x="-19" y="-12" width="38" height="24" rx="7" fill={i.color}/><circle cx="-12" cy="14" r="5" fill="#38443b"/><circle cx="12" cy="14" r="5" fill="#38443b"/></>:<rect x="-15" y="-14" width="30" height="28" rx="5" fill={i.color}/>}
            <text textAnchor="middle" y="5" fontSize="15" fontWeight="bold" fill="#fff">{glyph(i.kind)}</text><text textAnchor="middle" y="43" fontSize="10" fontWeight="700" fill="#294b32">{i.name}</text>
            <rect x="-31" y="-31" width="62" height="62" fill="transparent" onPointerDown={e=>{e.stopPropagation();pointerDown(e as unknown as React.PointerEvent<SVGSVGElement>,i.id)}}/>
          </g>)}
          <text x="30" y="505" fontSize="11" fontWeight="700" fill="#557254">UTILITY / CONTROL ZONE</text><text x="315" y="30" fontSize="11" fontWeight="700" fill="#557254">CROP FIELD · TOP VIEW</text>
        </svg></div>
        <p className="editor-canvas-note" style={{margin:"9px 2px 0",fontSize:10,color:"#819180"}}>Layout editor coordinates are stored in this browser. Export JSON to keep a portable copy of your design.</p>
      </section>
      <aside className="editor-sidebar" style={{display:"flex",flexDirection:"column",gap:12}}>
        <section className="editor-card" style={{padding:14,border:"1px solid #d3e0cf",borderRadius:14,background:"#f9fcf6"}}>
          <h2 style={{fontSize:13,margin:"0 0 10px"}}>Object library</h2><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}}>{palette.map(p=><button key={p.kind} onClick={()=>add(p.kind)} style={{...button(false),textAlign:"left",display:"flex",alignItems:"center",gap:7}}><i style={{width:10,height:10,borderRadius:3,background:p.color,display:"inline-block"}}/>{p.label}</button>)}</div>
        </section>
        <section className="editor-card" style={{padding:14,border:"1px solid #d3e0cf",borderRadius:14,background:"#f9fcf6"}}>
          <h2 style={{fontSize:13,margin:"0 0 10px"}}>Object properties</h2>{active?<div style={{display:"grid",gap:9}}>
            <label style={{fontSize:10,color:"#718773"}}>Name<input value={active.name} onChange={e=>patch({name:e.target.value})} style={fieldStyle}/></label>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}}><label style={smallLabel}>X position<input type="number" value={Math.round(active.x)} onChange={e=>patch({x:Number(e.target.value)})} style={fieldStyle}/></label><label style={smallLabel}>Y position<input type="number" value={Math.round(active.y)} onChange={e=>patch({y:Number(e.target.value)})} style={fieldStyle}/></label></div>
            <label style={smallLabel}>Rotation · degrees<input type="number" value={active.rotation} onChange={e=>patch({rotation:Number(e.target.value)})} style={fieldStyle}/></label>
            <label style={smallLabel}>Size · {active.scale.toFixed(1)}×<input type="range" min=".5" max="2" step=".1" value={active.scale} onChange={e=>patch({scale:Number(e.target.value)})} style={{width:"100%"}}/></label>
            <label style={smallLabel}>Object colour<input type="color" value={active.color} onChange={e=>patch({color:e.target.value})} style={{...fieldStyle,height:38,padding:3}}/></label>
            <button onClick={removeSelected} style={{...button(false),color:"#a33b34",borderColor:"#e7c9c5"}}>Delete selected object</button>
          </div>:<p style={{fontSize:11,color:"#718773",lineHeight:1.5}}>Select an object on the field to edit its properties.</p>}
        </section>
        <section className="editor-card" style={{padding:14,border:"1px solid #d3e0cf",borderRadius:14,background:"#f9fcf6"}}>
          <h2 style={{fontSize:13,margin:"0 0 8px"}}>Connections</h2>{design.links.length?design.links.map(l=><div key={l.id} style={{display:"flex",justifyContent:"space-between",gap:6,alignItems:"center",padding:"7px 0",borderBottom:"1px solid #e8eee5",fontSize:10}}><span>{byId.get(l.from)?.name??"?"} → {byId.get(l.to)?.name??"?"}<small style={{display:"block",color:"#819180"}}>{l.type==="pipe"?"Water pipe":"Electrical wire"}</small></span><button onClick={()=>commit({...design,links:design.links.filter(x=>x.id!==l.id)})} style={{border:0,background:"transparent",color:"#a33b34",fontSize:15}}>×</button></div>):<p style={{fontSize:10,color:"#819180"}}>No connections yet.</p>}
        </section>
      </aside>
    </div>
  </main>;
}

const fieldStyle:React.CSSProperties={display:"block",width:"100%",marginTop:4,padding:"8px 9px",border:"1px solid #dce6d8",borderRadius:7,background:"#fff",color:"#294b32",fontSize:12};
const smallLabel:React.CSSProperties={fontSize:10,color:"#718773"};
