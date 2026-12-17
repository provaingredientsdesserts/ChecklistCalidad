/* Qualitat · Producció — Vanilla JS
   Dades locals: localStorage. Per a ús real multiusuari caldrà un backend autenticat. */
(() => {
  "use strict";
  const KEY = "qualitat-produccio-v1";
  const PARAMETERS = [
    "Registres i fulls de producció completats adequadament",
    "Lots de MP correctament apuntats?",
    "Pes comptador d’aigua correcte",
    "Programa forn correcte",
    "Cintes i malles en bon estat i ben col·locades",
    "Bossa mànega flexible en bon estat",
    "La temperatura de l’abatidor és l’adequada",
    "Paràmetres màquines (CIM, dosificadora, detector, etc.) correctes",
    "Pes de les caixes/bosses correcte",
    "Etiqueta correcta",
    "Impressió correcta (llegible)",
    "Caixes etiquetades",
    "Precinte col·locat correctament",
    "Requisits de client correctes? (tipus palet, caixes)",
    "Mida de les planxes (peu de rei) / granulometria correcta?",
    "Absència de pols en les zones altes (per sobre la línia de producció)",
    "Absència d’acumulacions d’aigua al terra",
    "Condicions higièniques adequades de la manipulació i del personal",
    "Palanca brosses funciona correctament? Brosses tancades? i Cartells correctes?",
    "Nivell de tinta adequat",
    "Bosses ben segellades",
    "Bosses amb brides col·locades adequadament",
    "En l’elaboració de postres, la temperatura de l’obrador ≤14ºC"
  ];
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const today = () => new Date().toISOString().slice(0,10);
  const nowTime = () => new Date().toTimeString().slice(0,5);
  let state = loadState();
  state.products = Array.isArray(state.products) ? state.products : [];
  let editingId = null, viewingId = null, pendingAction = null, lastConfettiFor = new Set();

  function loadState(){ try { const s=JSON.parse(localStorage.getItem(KEY)) || {}; return {controls:Array.isArray(s.controls)?s.controls:[],audit:Array.isArray(s.audit)?s.audit:[],products:Array.isArray(s.products)?s.products:[],theme:s.theme||"light"}; } catch { return {controls:[],audit:[],products:[],theme:"light"}; } }
  function save(){ localStorage.setItem(KEY, JSON.stringify(state)); }
  function audit(control, action, detail=""){ state.audit.unshift({id:uid(),controlId:control?.id||null,action,detail,at:new Date().toISOString()}); save(); }
  function esc(value=""){ return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function toast(message){ const el=$("#toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),2600); }
  function go(page){ $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`)); $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page)); $("#sidebar").classList.remove("open"); const titles={home:"Bon dia",products:"Productes",history:"Controls",audit:"Activitat",editor:editingId?"Editar control":"Fer un control",detail:"Consultar control"}; $("#pageTitle").textContent=titles[page]||"Qualitat"; $("#crumb").textContent=page==="home"?"ESPAI DE TREBALL":page.toUpperCase(); if(page==="home")renderHome(); if(page==="products")renderCatalogProducts(); if(page==="history")renderHistory(); if(page==="audit")renderAudit(); window.scrollTo({top:0,behavior:"smooth"}); }
  function newControl(){ editingId=null; $("#controlForm").reset(); $("#controlForm [name=date]").value=today(); $("#controlForm [name=controlId]").value=`RQAL-${String(state.controls.length+1).padStart(3,"0")}`; $("#productsContainer").innerHTML=""; addProduct(); $("#editorEyebrow").textContent="NOU REGISTRE"; $("#editorTitle").textContent="Crear control"; go("editor"); }
  function addProduct(data={}){ const node=$("#productTemplate").content.firstElementChild.cloneNode(true); node.dataset.productId=data.id||uid(); const select=$(".product-catalog-select",node); select.innerHTML='<option value="">Tria del catàleg o escriu-lo</option>'+state.products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.code?` · ${esc(p.code)}`:""}</option>`).join(""); $(".product-name",node).value=data.name||""; if(data.catalogId)select.value=data.catalogId; $("#productsContainer").append(node); (data.reviews||[{}]).forEach(r=>addReview(node,r)); renumberProducts(); }
  function addReview(productNode,data={}){ const node=$("#reviewTemplate").content.firstElementChild.cloneNode(true); node.dataset.reviewId=data.id||uid(); $(".review-owner",node).value=data.owner||""; $(".review-time",node).value=data.time||nowTime(); $(".review-sublot",node).value=data.sublot||""; const params=$(".parameters",node); const order=data.order?.length===23?data.order:PARAMETERS.map((_,i)=>i); order.forEach(index=>{ const label=PARAMETERS[index]; const answer=data.answers?.[index]||""; const item=document.createElement("div"); item.className="parameter"; item.dataset.paramIndex=index; item.innerHTML=`<span class="drag-handle" aria-label="Arrossega per reordenar" title="Arrossega per reordenar">⠿</span><span class="parameter-name">${index+1}. ${esc(label)}</span><div class="answer-set" role="group" aria-label="Resposta ${index+1}">${["SI","NO","N/A","–"].map(v=>`<button type="button" class="answer" data-value="${v}" aria-pressed="${answer===v}">${v}</button>`).join("")}</div>${answer==="NO"?`<input class="reason-input" placeholder="Explica el motiu (obligatori)" value="${esc(data.reasons?.[index]||"")}" aria-label="Motiu de la resposta no">`:""}`; if(answer)item.classList.add("done"); params.append(item); }); productNode.querySelector(".reviews").append(node); if(window.Sortable){ new Sortable(params,{animation:160,handle:".drag-handle",ghostClass:"sortable-ghost",chosenClass:"sortable-chosen",touchStartThreshold:4}); } updateReviewProgress(node); updateOverallProgress(); renumberReviews(productNode); }
  function renumberProducts(){ $$(".product-card").forEach((p,i)=>$(".product-index",p).textContent=`PRODUCTE ${String(i+1).padStart(2,"0")}`); }
  function renumberReviews(product){ $$(".review-card",product).forEach((r,i)=>$("h4",r).textContent=`Revisió ${i+1}`); }
  function readForm(){ const products=$$(".product-card").map(p=>({id:p.dataset.productId,catalogId:$(".product-catalog-select",p)?.value||"",name:$(".product-name",p).value.trim(),reviews:$$(".review-card",p).map(r=>({id:r.dataset.reviewId,owner:$(".review-owner",r).value.trim(),time:$(".review-time",r).value,sublot:$(".review-sublot",r).value.trim(),answers:(()=>{const a=Array(23).fill("");$$(".parameter",r).forEach(x=>{a[Number(x.dataset.paramIndex)]=$(".answer[aria-pressed=true]",x)?.dataset.value||"";});return a;})(),reasons:(()=>{const a=Array(23).fill("");$$(".parameter",r).forEach(x=>{a[Number(x.dataset.paramIndex)]=$(".reason-input",x)?.value.trim()||"";});return a;})(),order:$$ (".parameter",r).map(x=>Number(x.dataset.paramIndex))}))})); return {date:$('[name="date"]').value,product:$('[name="product"]').value.trim(),controlId:$('[name="controlId"]').value.trim(),lot:$('[name="lot"]').value.trim(),products}; }
  function validate(data){ if(!data.products.length)return "Afegeix almenys un producte."; for(const p of data.products){if(!p.name)return "Escriu el nom de tots els productes.";if(!p.reviews.length)return "Cada producte ha de tenir almenys una revisió.";for(const r of p.reviews){if(!r.owner)return "Indica el responsable de cada revisió.";if(!r.time)return "Indica l'hora de cada revisió.";for(let i=0;i<23;i++){if(r.answers[i]==="NO"&&!r.reasons[i])return `Falta explicar el motiu del NO: ${PARAMETERS[i]}`;}}}return ""; }
  function ensureCatalogProducts(products){
    products.forEach(p=>{
      const name=(p.name||"").trim(); if(!name)return;
      let found=state.products.find(x=>(p.catalogId&&x.id===p.catalogId)||x.name.toLocaleLowerCase()===name.toLocaleLowerCase());
      if(!found){found={id:uid(),name,code:"",createdAt:new Date().toISOString()};state.products.unshift(found);}
      p.catalogId=found.id;
    });
  }
  function saveControl(event){
    event.preventDefault();
    const data=readForm(),error=validate(data);
    if(error){toast(error);return;}
    ensureCatalogProducts(data.products);
    const existing=state.controls.find(c=>c.id===editingId);
    if(existing){Object.assign(existing,data,{updatedAt:new Date().toISOString()});audit(existing,"Control modificat","S'han actualitzat les dades o revisions.");}
    else{const control={id:uid(),...data,status:"active",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),deletedAt:null};state.controls.unshift(control);audit(control,"Control creat",data.controlId||data.product);}
    try{save();renderCatalogProducts();if(window.confetti)window.confetti({particleCount:95,spread:72,startVelocity:34,origin:{y:.72},scalar:.95});toast("Control desat correctament. Els productes nous s'han afegit al catàleg.");go("history");}
    catch(err){console.error(err);toast("No s'ha pogut desar. Comprova l'espai disponible del navegador.");}
  }
  function editControl(id){const c=state.controls.find(x=>x.id===id);if(!c||c.deletedAt)return;editingId=id;$("#controlForm").reset();$('[name="date"]').value=c.date;$('[name="product"]').value=c.product;$('[name="controlId"]').value=c.controlId;$('[name="lot"]').value=c.lot;$("#productsContainer").innerHTML="";c.products.forEach(p=>addProduct(p));$("#editorEyebrow").textContent="EDICIÓ";$("#editorTitle").textContent="Editar control";go("editor");}
  function addReviewToControl(id){editControl(id);const product=$$(".product-card").at(-1);addReview(product);toast("Nova revisió afegida. Indica el responsable i l'hora.");setTimeout(()=>product.scrollIntoView({behavior:"smooth",block:"center"}),80);}
  function openDetail(id){viewingId=id;renderDetail();go("detail");}
  function renderDetail(){const c=state.controls.find(x=>x.id===viewingId);if(!c)return;$("#detailTitle").textContent=c.product;$("#detailSubtitle").textContent=`${c.controlId||"Sense ID"} · ${c.date} · ${c.status==="done"?"Finalitzat":c.deletedAt?"Eliminat":"En curs"}`;$("#addReviewDetailBtn").style.display=c.deletedAt||c.status==="done"?"none":"";$("#finishedTools").classList.add("visible");$("#detailContent").innerHTML=`<div class="detail-meta">${[["Data",c.date],["ID",c.controlId||"—"],["Lot i caducitat",c.lot||"—"],["Estat",c.deletedAt?"Eliminat":c.status==="done"?"Finalitzat":"En curs"]].map(([a,b])=>`<div class="meta-cell"><small>${a}</small><b>${esc(b)}</b></div>`).join("")}</div>${c.products.map(p=>`<article class="detail-product"><h3>${esc(p.name)}</h3>${p.reviews.map((r,i)=>`<div class="detail-review"><div class="detail-review-head"><div><b>Revisió ${i+1} · ${esc(r.owner)}</b><br><small>${esc(r.time)} · ${esc(r.sublot||"Sense sublot/caixa")}</small></div><span class="status-pill">${r.answers.filter(Boolean).length}/23 respostes</span></div><div class="detail-answers">${(r.order?.length===23?r.order:PARAMETERS.map((_,n)=>n)).map(n=>`<div class="detail-answer"><span>${n+1}. ${esc(PARAMETERS[n])}</span><strong>${esc(r.answers[n]||"—")}${r.answers[n]==="NO"&&r.reasons[n]?` · ${esc(r.reasons[n])}`:""}</strong></div>`).join("")}</div></div>`).join("")}</article>`).join("")}`;}
  function recordRow(c){const deleted=!!c.deletedAt;return `<article class="record-row"><div class="record-symbol">▤</div><div class="record-info"><b>${esc(c.product)}</b><small>${esc(c.controlId||"Sense ID")} · ${esc(c.date)} · ${c.products.reduce((n,p)=>n+p.reviews.length,0)} revisions</small></div><span class="status-pill ${deleted?"deleted":c.status==="done"?"done":""}">${deleted?"Eliminat":c.status==="done"?"Finalitzat":"En curs"}</span><div class="record-actions"><button class="small-btn record-export-pdf" data-action="pdf" data-id="${c.id}" type="button" title="Descarregar o imprimir en PDF">PDF</button><button class="small-btn record-export-excel" data-action="excel" data-id="${c.id}" type="button" title="Descarregar per a Excel">Excel</button><button class="small-btn" data-action="view" data-id="${c.id}" type="button">Consultar</button>${deleted?`<button class="small-btn" data-action="restore" data-id="${c.id}" type="button">Restaurar</button>`:`<button class="small-btn" data-action="edit" data-id="${c.id}" type="button">Editar</button>${c.status!=="done"?`<button class="small-btn" data-action="finish" data-id="${c.id}" type="button">Finalitzar</button>`:""}<button class="small-btn" data-action="delete" data-id="${c.id}" type="button">Eliminar</button>`}</div></article>`;}
  function renderCatalogProducts(){
    const list=$("#catalogProductsList"); if(!list)return;
    list.innerHTML=state.products.length?state.products.map(p=>`<article class="record-row"><div class="record-symbol">◇</div><div class="record-info"><b>${esc(p.name)}</b><small>${esc(p.code||"Sense referència")}</small></div><button class="small-btn" data-catalog-delete="${esc(p.id)}">Eliminar</button></article>`).join(""):`<div class="empty-state">Encara no hi ha productes. Crea el primer producte a dalt.</div>`;
  }
  function createCatalogProduct(event){
    event.preventDefault();
    const name=$("#catalogProductName").value.trim(),code=$("#catalogProductCode").value.trim();
    if(!name){toast("Escriu el nom del producte.");return;}
    if(state.products.some(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase())){toast("Aquest producte ja existeix al catàleg.");return;}
    state.products.unshift({id:uid(),name,code,createdAt:new Date().toISOString()});
    audit(null,"Producte creat",name);save();$("#productCatalogForm").reset();renderCatalogProducts();toast("Producte afegit al catàleg.");
  }
  function renderHistory(){const q=$("#searchControls").value.toLowerCase(),filter=$("#statusFilter").value;const items=state.controls.filter(c=>(filter==="all"||(filter==="deleted"?!!c.deletedAt:!c.deletedAt&&c.status===filter))&&[c.product,c.controlId,c.lot,...c.products.flatMap(p=>p.reviews.map(r=>r.owner))].join(" ").toLowerCase().includes(q));$("#historyList").innerHTML=items.length?items.map(recordRow).join(""):`<div class="empty-state">No hi ha controls per mostrar. Crea un control nou per començar.</div>`;}
  function renderHome(){const active=state.controls.filter(c=>!c.deletedAt&&c.status==="active"),done=state.controls.filter(c=>!c.deletedAt&&c.status==="done");$("#activeCount").textContent=active.length;$("#doneCount").textContent=done.length;$("#todayCount").textContent=state.audit.filter(a=>a.at.slice(0,10)===today()&&a.action==="Revisió creada").length;const recent=state.controls.filter(c=>!c.deletedAt).slice(0,4);$("#recentList").innerHTML=recent.length?recent.map(recordRow).join(""):`<div class="empty-state">Encara no hi ha cap control. Crea el primer registre.</div>`;}
  function renderAudit(){const rows=state.audit.slice(0,100);$("#auditList").innerHTML=rows.length?rows.map(a=>{const c=state.controls.find(x=>x.id===a.controlId);return `<article class="audit-row"><span class="audit-dot"></span><div><b>${esc(a.action)} · ${esc(c?.product||"Control")}</b><p>${esc(a.detail)} · ${new Date(a.at).toLocaleString("ca-ES")}</p></div></article>`;}).join(""):`<div class="empty-state">Encara no hi ha activitat registrada.</div>`;}
  function confirmAction(title,message,callback){$("#dialogTitle").textContent=title;$("#dialogMessage").textContent=message;pendingAction=callback;$("#confirmDialog").showModal();}
  function handleRecordAction(action,id){const c=state.controls.find(x=>x.id===id);if(!c)return;if(action==="pdf")return exportPdf(c);if(action==="excel")return exportExcel(c);if(action==="view")return openDetail(id);if(action==="edit")return editControl(id);if(action==="finish")return confirmAction("Finalitzar control","Vols marcar aquest control com a finalitzat?",()=>{c.status="done";c.updatedAt=new Date().toISOString();audit(c,"Control finalitzat");save();renderHistory();renderHome();toast("Control finalitzat.");});if(action==="delete")return confirmAction("Eliminar control","El control quedarà ocult, però es conservarà a l'historial.",()=>{c.deletedAt=new Date().toISOString();audit(c,"Control eliminat","Eliminació lògica; el registre es conserva.");save();renderHistory();renderHome();toast("Control eliminat.");});if(action==="restore"){c.deletedAt=null;audit(c,"Control restaurat");save();renderHistory();toast("Control restaurat.");}}
  function downloadBlob(blob, filename){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);}
  function safeFilename(text){return (text||"control").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9-_]+/g,"-").replace(/^-|-$/g,"").toLowerCase()||"control";}
  function exportJson(){const payload={format:"qualitat-produccio-backup",version:2,exportedAt:new Date().toISOString(),controls:state.controls,audit:state.audit,products:state.products};downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),`copia-qualitat-${today()}.json`);toast("Còpia JSON exportada.");}
  function normalizeImportedControl(c){
    if(!c||typeof c!=="object"||!Array.isArray(c.products))throw new Error("El fitxer no conté un control vàlid.");
    const normalized={...c,id:String(c.id||uid()),product:String(c.product||"Control importat"),controlId:String(c.controlId||""),date:String(c.date||today()),lot:String(c.lot||""),status:c.status==="done"?"done":"active",deletedAt:c.deletedAt||null,createdAt:c.createdAt||new Date().toISOString(),updatedAt:c.updatedAt||new Date().toISOString()};
    normalized.products=c.products.map(p=>{
      if(!p||typeof p!=="object")throw new Error("Hi ha un producte amb dades incorrectes.");
      const reviews=Array.isArray(p.reviews)?p.reviews:[];
      return {id:String(p.id||uid()),catalogId:String(p.catalogId||""),name:String(p.name||"Producte importat"),reviews:reviews.map(r=>{
        const answers=Array.isArray(r.answers)?r.answers.slice(0,23):Array(23).fill("");
        const reasons=Array.isArray(r.reasons)?r.reasons.slice(0,23):Array(23).fill("");
        while(answers.length<23)answers.push("");
        while(reasons.length<23)reasons.push("");
        const validOrder=Array.isArray(r.order)&&r.order.length===23&&r.order.every(n=>Number.isInteger(n)&&n>=0&&n<23);
        return {id:String(r.id||uid()),owner:String(r.owner||""),time:String(r.time||""),sublot:String(r.sublot||""),answers,reasons,order:validOrder?r.order:PARAMETERS.map((_,i)=>i)};
      })};
    });
    return normalized;
  }
  function importJsonFile(file){
    if(!file){toast("Selecciona un fitxer JSON.");return;}
    const reader=new FileReader();
    reader.onerror=()=>toast("No s'ha pogut llegir el fitxer. Torna-ho a provar.");
    reader.onload=()=>{
      let incomingControls=[],incomingProducts=[],incomingAudit=[];
      try{
        const data=JSON.parse(String(reader.result||""));
        if(Array.isArray(data)){
          if(data.every(item=>item&&item.name&&!Array.isArray(item.products)&&!Array.isArray(item.reviews)))incomingProducts=data;
          else incomingControls=data;
        }
        else if(data&&Array.isArray(data.controls))incomingControls=data.controls;
        else if(data&&data.control)incomingControls=[data.control];
        else if(data&&Array.isArray(data.products)&&data.date)incomingControls=[data];
        else if(data&&Array.isArray(data.products)&&data.products.every(p=>p&&p.name&&!Array.isArray(p.reviews)))incomingProducts=data.products;
        else throw new Error("Aquest JSON no és una còpia compatible de Qualitat · Producció.");
        incomingControls=incomingControls.map(normalizeImportedControl);
        if(data&&Array.isArray(data.products)&&data.products.every(p=>p&&p.name&&!Array.isArray(p.reviews)))incomingProducts=data.products;
        if(data&&Array.isArray(data.audit))incomingAudit=data.audit.filter(x=>x&&typeof x==="object");
        if(data&&data.control&&Array.isArray(data.products)&&data.products.every(p=>p&&p.name&&!Array.isArray(p.reviews)))incomingProducts=data.products;
        // A control exported on its own may not carry a separate catalogue: derive products from its records.
        const catalogByName=new Map(incomingProducts.filter(p=>p&&p.name).map(p=>[String(p.name).toLocaleLowerCase(),p]));
        incomingControls.forEach(c=>c.products.forEach(p=>{
          const key=p.name.toLocaleLowerCase();
          if(!catalogByName.has(key))catalogByName.set(key,{id:p.catalogId||uid(),name:p.name,code:""});
          p.catalogId=catalogByName.get(key).id;
        }));
        incomingProducts=[...catalogByName.values()].map(p=>({id:String(p.id||uid()),name:String(p.name),code:String(p.code||"")}));
      }catch(err){toast(err.message||"El JSON no és vàlid.");return;}
      if(!incomingControls.length&&!incomingProducts.length){toast("El fitxer no conté controls ni productes per importar.");return;}
      const summary=`S'han trobat ${incomingControls.length} control(s) i ${incomingProducts.length} producte(s).\\n\\nEls registres amb el mateix ID s'actualitzaran. Els nous s'afegiran. Vols continuar?`;
      if(!window.confirm(summary))return;
      const byId=new Map(state.controls.map(c=>[c.id,c]));
      incomingControls.forEach(c=>byId.set(c.id,c));
      state.controls=[...byId.values()];
      const productMap=new Map(state.products.map(p=>[p.id,p]));
      const names=new Map(state.products.map(p=>[p.name.toLocaleLowerCase(),p]));
      incomingProducts.forEach(p=>{
        const sameId=productMap.get(p.id),sameName=names.get(p.name.toLocaleLowerCase());
        const target=sameId||sameName||p;
        if(!sameId&&!sameName)productMap.set(p.id,p);
        else if(sameName&&!sameId){target.code=target.code||p.code;}
      });
      state.products=[...productMap.values()];
      // Re-link imported controls to the catalogue IDs that exist after the merge.
      state.controls.forEach(c=>c.products?.forEach(p=>{
        const found=state.products.find(x=>x.id===p.catalogId)||state.products.find(x=>x.name.toLocaleLowerCase()===p.name.toLocaleLowerCase());
        if(found)p.catalogId=found.id;
      }));
      if(incomingAudit.length)state.audit=[...incomingAudit,...state.audit];
      state.audit.unshift({id:uid(),controlId:null,action:"Importació JSON",detail:`${incomingControls.length} control(s) i ${incomingProducts.length} producte(s) importats`,at:new Date().toISOString()});
      try{save();renderHistory();renderHome();renderCatalogProducts();toast(`Importació completada: ${incomingControls.length} control(s) i ${incomingProducts.length} producte(s).`);}
      catch(err){console.error(err);toast("No s'han pogut desar les dades importades. Pot ser que l'emmagatzematge estigui ple.");}
    };
    reader.readAsText(file,"UTF-8");
  }
  function exportCurrentJson(control){const payload={format:"qualitat-produccio-control",version:2,exportedAt:new Date().toISOString(),control,products:state.products};downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),`${safeFilename(control.controlId||control.product)}.json`);}
  function exportPdf(control){
    const printable=window.open("","_blank");
    if(!printable){toast("El navegador ha bloquejat la finestra. Permet les finestres emergents i torna-ho a provar.");return;}
    const sections=control.products.map((p,pi)=>{
      const reviews=p.reviews.map((r,ri)=>{
        const rows=(r.order?.length===23?r.order:PARAMETERS.map((_,n)=>n)).map(n=>`<tr><td>${n+1}. ${esc(PARAMETERS[n])}</td><td class="answer">${esc(r.answers[n]||"—")}</td><td>${esc(r.reasons[n]||"")}</td></tr>`).join("");
        return `<section class="review"><h3>Revisió ${ri+1}</h3><p><b>Responsable:</b> ${esc(r.owner)} &nbsp; <b>Hora:</b> ${esc(r.time)} &nbsp; <b>Sublot/caixa:</b> ${esc(r.sublot||"—")}</p><table><thead><tr><th>Comprovació</th><th>Resultat</th><th>Observacions / motiu del NO</th></tr></thead><tbody>${rows}</tbody></table></section>`;
      }).join("");
      return `<section class="product"><h2>Producte ${pi+1}: ${esc(p.name)}</h2>${reviews}</section>`;
    }).join("");
    const documentHtml=`<!doctype html><html lang="ca"><head><meta charset="utf-8"><title>${esc(control.controlId||control.product)} - Control de qualitat</title><style>
      @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#172821;margin:0}header{border-bottom:3px solid #285b40;padding-bottom:10px;margin-bottom:14px}h1{font-size:21px;color:#24563c;margin:0 0 8px}h2{font-size:15px;color:#24563c;margin:18px 0 8px;border-bottom:1px solid #cbd9ce;padding-bottom:5px}h3{font-size:12px;margin:12px 0 4px}.meta{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.meta div{background:#f0f4f0;padding:7px;border-radius:4px}.meta b{display:block;color:#56705e;font-size:8px;text-transform:uppercase;margin-bottom:3px}p{margin:5px 0 8px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:6px 0 13px}th,td{border:1px solid #cbd3cc;padding:5px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#e8efe9;color:#244b35}th:first-child{width:55%}th:nth-child(2){width:12%}.answer{font-weight:bold;text-align:center}.review{break-inside:avoid}.product{break-inside:auto}footer{margin-top:16px;border-top:1px solid #ccc;padding-top:6px;color:#68756b;font-size:8px}@media screen{body{padding:18px;max-width:1200px;margin:auto}header{margin-bottom:20px}} 
      </style></head><body><header><h1>CONTROL DE QUALITAT · PRODUCCIÓ</h1><div class="meta"><div><b>Producte / línia</b>${esc(control.product)}</div><div><b>ID del control</b>${esc(control.controlId||"—")}</div><div><b>Data</b>${esc(control.date)}</div><div><b>Lot i caducitat</b>${esc(control.lot||"—")}</div></div></header>${sections}<footer>Document generat des de Qualitat · Producció · ${new Date().toLocaleString("ca-ES")}</footer></body></html>`;
    printable.document.open();printable.document.write(documentHtml);printable.document.close();
    setTimeout(()=>{try{printable.focus();printable.print();}catch(err){console.error(err);toast("No s'ha pogut obrir la impressió. Torna-ho a provar.");}},450);
    toast("S'ha preparat el document. A la finestra d'impressió, selecciona «Desa com a PDF».");
  }
  function exportExcel(control){
    const rows=[];
    control.products.forEach(p=>p.reviews.forEach((r,ri)=>{
      const row={"Data":control.date,"ID control":control.controlId||"","Producte / línia":control.product,"Lot i caducitat":control.lot||"","Producte":p.name,"Revisió":ri+1,"Responsable":r.owner,"Hora":r.time,"Sublot i nº caixa":r.sublot||""};
      PARAMETERS.forEach((q,n)=>{row[q]=r.answers[n]||"";if(r.answers[n]==="NO"&&r.reasons[n])row[`Motiu NO · ${q}`]=r.reasons[n];});
      rows.push(row);
    }));
    if(!rows.length){toast("Aquest control encara no té revisions per exportar.");return;}
    const filename=safeFilename(control.controlId||control.product);
    try{
      if(window.XLSX&&window.XLSX.utils){
        const wb=XLSX.utils.book_new(),ws=XLSX.utils.json_to_sheet(rows);
        ws["!cols"]=Object.keys(rows[0]).map(k=>({wch:Math.min(46,Math.max(14,k.length+3))}));
        XLSX.utils.book_append_sheet(wb,ws,"Checklist");
        XLSX.writeFile(wb,`${filename}.xlsx`);
        toast("Fitxer Excel (.xlsx) generat.");return;
      }
    }catch(err){console.warn("XLSX unavailable; exporting CSV",err);}
    const headers=Object.keys(rows[0]);
    const csvCell=value=>`"${String(value??"").replace(/"/g,'""')}"`;
    const csv=[headers.map(csvCell).join(";"),...rows.map(row=>headers.map(h=>csvCell(row[h])).join(";"))].join("\\r\\n");
    downloadBlob(new Blob(["\\ufeff",csv],{type:"text/csv;charset=utf-8;"}),`${filename}.csv`);
    toast("Excel compatible generat en CSV. Obre'l amb Excel.");
  }
  function sharepointPlaceholder(){toast("La connexió amb SharePoint es configurarà més endavant amb l'autorització de l'empresa.");}
  function initSortable(root){if(!window.Sortable)return;$$(".parameters",root).forEach(list=>{if(list.dataset.sortableReady)return;list.dataset.sortableReady="1";new Sortable(list,{animation:160,delay:120,delayOnTouchOnly:true,touchStartThreshold:5,ghostClass:"sortable-ghost",chosenClass:"dragging",filter:".answer,.reason-input",preventOnFilter:false,onEnd:()=>{const review=list.closest(".review-card");const order=$$(".parameter",list).map(x=>Number(x.dataset.paramIndex));review.dataset.order=JSON.stringify(order);}});});}
  document.addEventListener("click",e=>{const page=e.target.closest("[data-page]");if(page){e.preventDefault();go(page.dataset.page);return;}const action=e.target.closest("[data-action]");if(action){handleRecordAction(action.dataset.action,action.dataset.id);return;}if(e.target.id==="newControlBtn"||e.target.id==="historyNewBtn"||e.target.id==="homeNewControl"){newControl();return;}if(e.target.id==="addProductBtn"){addProduct();return;}if(e.target.matches("[data-catalog-delete]")){const id=e.target.dataset.catalogDelete;if(confirm("Eliminar aquest producte del catàleg? Els controls ja creats no s'esborraran.")){state.products=state.products.filter(p=>p.id!==id);save();renderCatalogProducts();toast("Producte eliminat del catàleg.");}return;}if(e.target.classList.contains("add-review-button")){const p=e.target.closest(".product-card");addReview(p);audit(null,"Revisió creada","Nova revisió afegida al formulari.");return;}if(e.target.classList.contains("remove-product")){const p=e.target.closest(".product-card");p.classList.add("removing");setTimeout(()=>{p.remove();renumberProducts();},220);return;}if(e.target.classList.contains("remove-review")){const r=e.target.closest(".review-card"),p=r.closest(".product-card");r.classList.add("removing");setTimeout(()=>{r.remove();renumberReviews(p);},220);return;}if(e.target.classList.contains("answer")){const b=e.target,item=b.closest(".parameter"),review=b.closest(".review-card"),v=b.dataset.value;$$(".answer",item).forEach(x=>x.setAttribute("aria-pressed",String(x===b)));item.classList.toggle("done",!!v);let reason=$(".reason-input",item);if(v==="NO"&&!reason){reason=document.createElement("input");reason.className="reason-input";reason.placeholder="Explica el motiu (obligatori)";reason.setAttribute("aria-label","Motiu de la resposta no");item.append(reason);}else if(v!=="NO"&&reason)reason.remove();updateReviewProgress(review);return;}});
  function updateOverallProgress(){const items=$$(".parameter");const total=items.length;const done=items.filter(p=>$(".answer[aria-pressed=true]",p)).length;const percent=total?Math.round(done/total*100):0;const label=$("#overallProgressLabel"),bar=$("#overallProgressBar");if(label)label.textContent=`${percent}% completat`;if(bar)bar.style.width=`${percent}%`; }
  function updateReviewProgress(review){const answers=$$(".parameter",review).filter(p=>$(".answer[aria-pressed=true]",p));const count=answers.length;$(".review-progress-label",review).textContent=`${count} de 23 respostes`;$(".review-progress-track i",review).style.width=`${count/23*100}%`;updateOverallProgress();}
  document.addEventListener("change",e=>{if(e.target.matches(".product-catalog-select")){const p=e.target.closest(".product-card"),item=state.products.find(x=>x.id===e.target.value);if(item){$(".product-name",p).value=item.name;p.dataset.productId=item.id;}}});
  $("#controlForm").addEventListener("submit",saveControl);
  $("#productCatalogForm").addEventListener("submit",createCatalogProduct);
  $("#focusNewProduct").addEventListener("click",()=>$("#catalogProductName").focus());
  $("#exportDataBtn").addEventListener("click",exportJson);
  $("#importDataBtn").addEventListener("click",()=>$("#importFile").click());
  $("#importFile").addEventListener("change",e=>{if(e.target.files?.[0])importJsonFile(e.target.files[0]);e.target.value="";});
  $("#sharepointBtn").addEventListener("click",sharepointPlaceholder);
  $("#detailSharepointBtn").addEventListener("click",sharepointPlaceholder);
  $("#detailExportBtn").addEventListener("click",()=>{const c=state.controls.find(x=>x.id===viewingId);if(c)exportCurrentJson(c);});
  $("#detailImportBtn").addEventListener("click",()=>$("#importFile").click());
  $("#exportPdfBtn").addEventListener("click",()=>{const c=state.controls.find(x=>x.id===viewingId);if(c)exportPdf(c);});
  $("#exportExcelBtn").addEventListener("click",()=>{const c=state.controls.find(x=>x.id===viewingId);if(c)exportExcel(c);});$("#searchControls").addEventListener("input",renderHistory);$("#statusFilter").addEventListener("change",renderHistory);$("#dialogConfirm").addEventListener("click",e=>{e.preventDefault();$("#confirmDialog").close();if(pendingAction)pendingAction();pendingAction=null;});$("#mobileMenu").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));$("#themeToggle").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";applyTheme();save();});$("#addReviewDetailBtn").addEventListener("click",()=>addReviewToControl(viewingId));
  function applyTheme(){document.documentElement.dataset.theme=state.theme||"light";$("#themeIcon").textContent=state.theme==="dark"?"☀":"☾";$("#themeText").textContent=state.theme==="dark"?"Mode clar":"Mode fosc";}
  $("#todayLabel").textContent=new Date().toLocaleDateString("ca-ES",{weekday:"long",day:"numeric",month:"long"});applyTheme();go("home");
})();