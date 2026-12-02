const sb=supabase.createClient(CFG.url,CFG.key);
const root=document.getElementById("root");
const PL={android:"أندرويد (APK)",ios:"آيفون (رابط TestFlight/App Store أو ملف)",windows:"ويندوز",mac:"ماك",linux:"لينكس"};
const PUB=p=>CFG.url+"/storage/v1/object/public/store-files/"+p;
const MAX=500*1024*1024;
let apps=[],profile={},busy=false;
function h(t,p,...k){const e=document.createElement(t);for(const x in p||{}){if(x==="on")for(const y in p.on)e.addEventListener(y,p.on[y]);else if(x==="class")e.className=p[x];else if(x in e)e[x]=p[x];else e.setAttribute(x,p[x])}k.flat().forEach(c=>e.append(c));return e}
const safeName=n=>n.replace(/[^A-Za-z0-9._-]/g,"_");
const mb=b=>(b/1048576).toFixed(1)+" ميغا";
function show(...n){root.textContent="";n.forEach(x=>root.append(x))}
function inp(lbl,val,on,o={}){const i=h(o.ta?"textarea":"input",{value:val||"",rows:o.ta?3:undefined,type:o.type||"text",placeholder:o.ph||"",dir:o.dir||"auto"});i.addEventListener("input",()=>on(i.value));return h("div",{},h("label",{},lbl),i)}

/* ---------- auth ---------- */
async function boot(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return loginView();
  const {data:isAdmin,error}=await sb.rpc("is_store_admin");
  if(error)return show(h("p",{class:"err"},"تعذّر الاتصال: "+error.message));
  if(!isAdmin)return claimView();
  await load();dash();
}
function loginView(note){
  let email="",pass="",mode="in";
  const msg=h("p",{class:"err"},note||"");
  const go=h("button",{on:{click:async()=>{
    go.disabled=true;msg.textContent="";
    const r=mode==="in"?await sb.auth.signInWithPassword({email,password:pass}):await sb.auth.signUp({email,password:pass});
    go.disabled=false;
    if(r.error)return msg.textContent=r.error.message;
    if(!r.data.session)return msg.textContent="تم إنشاء الحساب. إن طُلب تأكيد البريد فأكّده ثم سجّل الدخول.";
    boot();
  }}},"دخول");
  const sw=h("button",{class:"g",on:{click:()=>{mode=mode==="in"?"up":"in";go.textContent=mode==="in"?"دخول":"إنشاء حساب";sw.textContent=mode==="in"?"حساب جديد؟":"لديّ حساب"}}},"حساب جديد؟");
  show(h("h1",{},"لوحة التحكم"),h("div",{class:"box"},inp("البريد الإلكتروني","",v=>email=v,{type:"email",dir:"ltr"}),inp("كلمة المرور","",v=>pass=v,{type:"password",dir:"ltr"}),h("div",{class:"btns"},go,sw),msg));
}
function claimView(){
  let code="";const msg=h("p",{class:"err"});
  show(h("h1",{},"تفعيل المدير"),h("p",{class:"bio"},"أدخل رمز التفعيل لمرة واحدة لتصبح مدير المتجر."),
    h("div",{class:"box"},inp("الرمز","",v=>code=v.trim(),{dir:"ltr"}),
      h("div",{class:"btns"},h("button",{on:{click:async()=>{
        const {data,error}=await sb.rpc("claim_store_admin",{code});
        if(error||!data)return msg.textContent="الرمز غير صحيح أو استُخدم من قبل.";
        boot();}}},"تفعيل"),h("button",{class:"g",on:{click:async()=>{await sb.auth.signOut();boot()}}},"خروج")),msg));
}

/* ---------- data ---------- */
async function load(){
  const [p,a]=await Promise.all([sb.from("store_profile").select("*").eq("id",1).maybeSingle(),
    sb.from("store_apps").select("*,store_downloads(*)").order("sort_order",{ascending:true})]);
  profile=p.data||{id:1,name:"",bio:"",contact_url:""};apps=a.data||[];
}
async function reload(){await load();dash()}
const fail=(e)=>alert("حدث خطأ: "+(e&&e.message||e));

/* ---------- upload (resumable, up to 500 MB) ---------- */
async function uploadBig(file,path,onProg){
  const {data:{session}}=await sb.auth.getSession();
  return new Promise((res,rej)=>{
    const u=new tus.Upload(file,{
      endpoint:CFG.url+"/storage/v1/upload/resumable",
      retryDelays:[0,2000,5000,10000,20000],
      headers:{authorization:"Bearer "+session.access_token,apikey:CFG.key,"x-upsert":"true"},
      uploadDataDuringCreation:true,removeFingerprintOnSuccess:true,
      metadata:{bucketName:"store-files",objectName:path,contentType:file.type||"application/octet-stream",cacheControl:"3600"},
      chunkSize:6*1024*1024,
      onError:rej,onProgress:(a,b)=>onProg(a/b),onSuccess:()=>res()});
    u.findPreviousUploads().then(p=>{if(p.length)u.resumeFromPreviousUpload(p[0]);u.start()});
  });
}

/* ---------- dashboard ---------- */
function dash(){
  const top=h("div",{class:"top"},h("h1",{},"لوحة التحكم"),
    h("div",{class:"btns"},h("a",{href:"/",target:"_blank"},"عرض الموقع"),h("button",{class:"g",on:{click:async()=>{await sb.auth.signOut();boot()}}},"خروج")));
  const nodes=[top,profileBox(),h("h2",{},"التطبيقات")];
  apps.forEach((a,i)=>nodes.push(appBox(a,i)));
  nodes.push(h("button",{on:{click:async()=>{
    const {error}=await sb.from("store_apps").insert({name:"تطبيق جديد",sort_order:(apps.length?Math.max(...apps.map(x=>x.sort_order)):0)+1});
    error?fail(error):reload()}}},"+ إضافة تطبيق"));
  show(...nodes);
}
function profileBox(){
  const st=h("span",{class:"st"});
  return h("div",{class:"box"},h("h2",{style:"margin-top:0"},"بياناتي"),
    inp("الاسم",profile.name,v=>profile.name=v),inp("نبذة",profile.bio,v=>profile.bio=v,{ta:1}),
    inp("رابط التواصل (https://…)",profile.contact_url,v=>profile.contact_url=v,{dir:"ltr"}),
    h("div",{class:"btns"},h("button",{on:{click:async()=>{
      const {error}=await sb.from("store_profile").upsert({id:1,name:profile.name,bio:profile.bio,contact_url:profile.contact_url||null,updated_at:new Date().toISOString()});
      st.textContent=error?"فشل الحفظ: "+error.message:"تم الحفظ ✓"}}},"حفظ"),st));
}
function appBox(a,i){
  const by={};(a.store_downloads||[]).forEach(d=>by[d.platform]=d);
  const st=h("span",{class:"st"});
  const box=h("div",{class:"box"});
  const sw=async(j)=>{const b=apps[j];if(!b)return;
    const r1=await sb.from("store_apps").update({sort_order:b.sort_order}).eq("id",a.id);
    const r2=await sb.from("store_apps").update({sort_order:a.sort_order}).eq("id",b.id);
    (r1.error||r2.error)?fail(r1.error||r2.error):reload()};
  box.append(
    h("div",{class:"top"},h("b",{},a.name),h("div",{class:"btns"},
      h("button",{class:"g",disabled:i===0,on:{click:()=>sw(i-1)}},"↑"),
      h("button",{class:"g",disabled:i===apps.length-1,on:{click:()=>sw(i+1)}},"↓"),
      h("label",{style:"display:flex;gap:6px;align-items:center;margin:0"},h("input",{type:"checkbox",checked:a.published,style:"width:auto;margin:0",on:{change:async e=>{
        const {error}=await sb.from("store_apps").update({published:e.target.checked}).eq("id",a.id);if(error)fail(error)}}}),"منشور"))),
    h("div",{class:"row"},inp("اسم التطبيق",a.name,v=>a.name=v),inp("وصف قصير",a.tagline,v=>a.tagline=v)),
    inp("الوصف",a.description,v=>a.description=v,{ta:1}));
  /* icon */
  const iconSt=h("div",{class:"st"},a.icon_url?"الأيقونة مضافة ✓":"لا توجد أيقونة");
  box.append(h("div",{class:"pl"},h("label",{},"أيقونة التطبيق (صورة)"),
    h("input",{type:"file",accept:"image/*",on:{change:async e=>{
      const f=e.target.files[0];if(!f)return;iconSt.textContent="جارٍ الرفع…";
      const p=a.id+"/icon-"+Date.now()+"-"+safeName(f.name);
      const up=await sb.storage.from("store-files").upload(p,f,{upsert:true});
      if(up.error)return iconSt.textContent="فشل: "+up.error.message;
      a.icon_url=PUB(p);iconSt.textContent="تم الرفع ✓ — اضغط حفظ التطبيق"}}}),iconSt));
  /* platforms */
  Object.keys(PL).forEach(k=>{
    const d=by[k];
    const s=h("div",{class:"st"},d?("مضاف ✓ "+(d.size_bytes?mb(d.size_bytes):"رابط خارجي")):"لا يوجد");
    const pg=h("progress",{max:1,value:0,hidden:true});
    const ver=inp("الإصدار",d&&d.version,v=>{if(d)d.version=v;else ver._v=v});
    const link=inp("رابط خارجي (https://…) — بدل رفع ملف",d&&!d.file_path?d.url:"",v=>link._v=v,{dir:"ltr"});
    const file=h("input",{type:"file",on:{change:async e=>{
      const f=e.target.files[0];if(!f)return;
      if(f.size>MAX)return s.textContent="الملف أكبر من 500 ميغا. استخدم رابطًا خارجيًا.";
      pg.hidden=false;s.textContent="جارٍ رفع "+f.name+" ("+mb(f.size)+")… لا تغلق الصفحة";
      const p=a.id+"/"+k+"/"+Date.now()+"-"+safeName(f.name);
      try{
        await uploadBig(f,p,x=>pg.value=x);
        const v=(d&&d.version)||ver._v||"";
        const r=await sb.from("store_downloads").upsert({app_id:a.id,platform:k,url:PUB(p),file_path:p,size_bytes:f.size,version:v},{onConflict:"app_id,platform"});
        if(r.error)throw r.error;
        if(d&&d.file_path)await sb.storage.from("store-files").remove([d.file_path]);
        s.textContent="تم الرفع ✓";reload();
      }catch(x){s.textContent="فشل الرفع: "+(x.message||x)+" — إن كان الحجم فوق 50 ميغا فتأكد من رفع حد التخزين في Supabase."}
    }}});
    const saveLink=h("button",{class:"g",on:{click:async()=>{
      const u=(link._v||"").trim();if(!u.startsWith("https://"))return s.textContent="الرابط يجب أن يبدأ بـ https://";
      const r=await sb.from("store_downloads").upsert({app_id:a.id,platform:k,url:u,file_path:null,size_bytes:null,version:(d&&d.version)||ver._v||""},{onConflict:"app_id,platform"});
      r.error?fail(r.error):reload()}}},"حفظ الرابط");
    const del=d?h("button",{class:"r",on:{click:async()=>{
      if(!confirm("حذف ملف "+PL[k]+"؟"))return;
      if(d.file_path)await sb.storage.from("store-files").remove([d.file_path]);
      const r=await sb.from("store_downloads").delete().eq("id",d.id);r.error?fail(r.error):reload()}}},"حذف"):"";
    box.append(h("div",{class:"pl"},h("b",{},PL[k]),ver,file,pg,link,h("div",{class:"btns"},saveLink,del),s));
  });
  box.append(h("div",{class:"btns",style:"margin-top:12px"},
    h("button",{on:{click:async()=>{
      const {error}=await sb.from("store_apps").update({name:a.name,tagline:a.tagline,description:a.description,icon_url:a.icon_url}).eq("id",a.id);
      if(error)return st.textContent="فشل: "+error.message;
      for(const d of (a.store_downloads||[]))await sb.from("store_downloads").update({version:d.version||""}).eq("id",d.id);
      st.textContent="تم الحفظ ✓"}}},"حفظ التطبيق"),
    h("button",{class:"r",on:{click:async()=>{
      if(!confirm("حذف "+a.name+" وكل ملفاته نهائيًا؟"))return;
      const paths=(a.store_downloads||[]).map(d=>d.file_path).filter(Boolean);
      if(paths.length)await sb.storage.from("store-files").remove(paths);
      const r=await sb.from("store_apps").delete().eq("id",a.id);r.error?fail(r.error):reload()}}},"حذف التطبيق"),st));
  return box;
}
boot();
