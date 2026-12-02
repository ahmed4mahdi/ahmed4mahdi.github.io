const PL={android:"أندرويد",ios:"آيفون",windows:"ويندوز",mac:"ماك",linux:"لينكس"};
const ORDER=["android","ios","windows","mac","linux"];
const H={apikey:CFG.key};
const get=p=>fetch(CFG.url+"/rest/v1/"+p,{headers:H}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
const ok=u=>typeof u==="string"&&u.startsWith("https://");
const mb=b=>b?(b/1048576>=1?(b/1048576).toFixed(b/1048576>=100?0:1)+" ميغا":Math.ceil(b/1024)+" كيلو"):"";
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
(async()=>{
  const box=document.getElementById("apps");
  try{
    const [pr,apps]=await Promise.all([get("store_profile?id=eq.1"),get("store_apps?select=*,store_downloads(*)&published=eq.true&order=sort_order.asc")]);
    const p=pr[0]||{name:"متجر التطبيقات",bio:""};
    document.getElementById("name").textContent=p.name;
    document.getElementById("bio").textContent=p.bio||"";
    document.title=p.name+" | تطبيقاتي";
    if(ok(p.contact_url)){const a=el("a",null,"تواصل معي");a.href=p.contact_url;a.rel="noopener";document.getElementById("contact").append(a)}
    document.getElementById("foot").textContent="© "+p.name;
    box.textContent="";
    if(!apps.length)box.append(el("p","msg","لا توجد تطبيقات بعد."));
    apps.forEach(a=>{
      const art=el("article","app");
      const ic=el("div","ic");
      if(ok(a.icon_url)){const i=new Image();i.src=a.icon_url;i.alt="";ic.append(i)}else ic.textContent=(a.name||"?").trim().charAt(0);
      const b=el("div");
      b.append(el("h3",null,a.name));
      if(a.tagline)b.append(el("div","tag",a.tagline));
      if(a.description)b.append(el("p",null,a.description));
      const dl=el("div","dl");
      const by={};(a.store_downloads||[]).forEach(d=>by[d.platform]=d);
      ORDER.forEach(k=>{
        const d=by[k];
        if(d&&ok(d.url)){const l=el("a");l.href=d.url;l.rel="noopener";l.textContent=PL[k];
          const m=[d.version?("v"+d.version):"",mb(d.size_bytes)].filter(Boolean).join(" • ");
          if(m){l.append(" ");l.append(el("small",null,m))}dl.append(l)}
        else if(k==="android"||k==="windows"||k==="ios")dl.append(el("span",null,PL[k]+": قريبًا"));
      });
      b.append(dl);art.append(ic,b);box.append(art);
    });
  }catch(e){box.textContent="";box.append(el("p","msg","تعذّر تحميل البيانات. أعد المحاولة بعد قليل."))}
})();
