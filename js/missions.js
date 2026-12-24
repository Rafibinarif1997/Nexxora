import {connectWallet,shortenAddress,watchWallet} from "./wallet.js";
import {CONFIG} from "./config.js";
const API="https://sncucqxtjkyzwndjkujj.supabase.co/functions/v1/nexxora-missions";
const KEY="sb_publishable_T7dMpeBYqV5ajAGDBcIh3g_StKEc_A-";
const OWNER="0xe5cae2eaedd01f392c141d381a36ed1dbcfe1d8b";
const $=s=>document.querySelector(s);let account=null,missions=[],ownedTokenIds=[];let toastTimer;
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),4500);}
async function call(body){const r=await fetch(API,{method:body?"POST":"GET",headers:{apikey:KEY,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||"Mission service unavailable");return d;}
async function auth(intent,payload){const c=await call({action:"challenge",intent,wallet:account,payload});const signature=await window.ethereum.request({method:"personal_sign",params:[c.message,account]});return{message:c.message,signature,payload};}
function escape(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function walletUI(){$("#mission-wallet-state").textContent=account?shortenAddress(account).toUpperCase():"WALLET NOT CONNECTED";$("#mission-wallet-help").textContent=account?"Wallet connected. NFT ownership is checked on Robinhood Chain.":"Connect the wallet that currently owns your Genesis NFT.";$("#mission-connect").textContent=account?"CHANGE WALLET":"CONNECT WALLET";$("#admin-panel").hidden=account?.toLowerCase()!==OWNER;}
async function detectGenesisNFTs(wallet){
  const select=$("#token-id");
  select.disabled=true;
  select.innerHTML='<option value="">Scanning Robinhood Chain…</option>';
  ownedTokenIds=[];
  try{
    const base=`https://robinhoodchain.blockscout.com/api/v2/tokens/${CONFIG.nft.contractAddress}/instances`;
    let url=`${base}?holder_address_hash=${encodeURIComponent(wallet)}&items_count=100`;
    const found=new Set();
    for(let page=0;url&&page<10;page++){
      let response;
      try{response=await fetch(url,{headers:{accept:"application/json"},cache:"no-store"});}
      catch(e){throw new Error("Cannot reach Robinhood Chain explorer. Check connection or retry.");}
      if(!response.ok)throw new Error(`Explorer API error (HTTP ${response.status}).`);
      let data;
      try{data=await response.json();}catch{throw new Error("Explorer returned an invalid response.");}
      if(!Array.isArray(data.items))throw new Error(data.message||data.error||"Explorer response did not include NFT holdings.");
      for(const item of data.items){
        const id=Number(item.id||item.token_id);
        if(Number.isInteger(id)&&id>=1&&id<=CONFIG.nft.maxSupply)found.add(id);
      }
      const cursor=data.next_page_params;
      url=cursor?`${base}?${new URLSearchParams({holder_address_hash:wallet,items_count:"100",...Object.fromEntries(Object.entries(cursor).map(([k,v])=>[k,String(v)]))})}`:null;
    }
    ownedTokenIds=[...found].sort((a,b)=>a-b);
    select.innerHTML=ownedTokenIds.length?ownedTokenIds.map(id=>`<option value="${id}">NEXXORA Genesis #${String(id).padStart(3,"0")}</option>`).join(""):'<option value="">NO NEXXORA NFT FOUND IN THIS WALLET</option>';
    select.disabled=!ownedTokenIds.length;
    if(ownedTokenIds.length)await refreshProgress();else showProgress(null);
  }catch(e){
    select.innerHTML='<option value="">NFT scan failed — tap refresh</option>';
    select.disabled=true;
    showProgress(null);
    toast("NFT scan error: "+e.message);
  }
}
function showProgress(p){$("#points-balance").textContent=p?String(p.points):"—";$("#evolution-level").textContent=p?"LEVEL "+p.evolution_level:"—";const level=Number(p?.evolution_level||1),cost=[100,250,500,1000][level-1];$("#upgrade-cost").textContent=cost?cost.toLocaleString()+" POINTS":"MAX LEVEL";$("#upgrade-nft").disabled=!account||!p||!cost||Number(p.points)<cost;$("#upgrade-help").textContent=!p?"Connect a wallet and select a Genesis NFT.":!cost?"This NFT reached its final Evolution Level.":Number(p.points)<cost?`You need ${cost-Number(p.points)} more Points for the next Evolution.`:"Your NFT is ready to evolve. Points will be deducted when you upgrade.";}
async function refreshProgress(){if(!account||!ownedTokenIds.includes(Number($("#token-id").value)))return;const tokenId=Number($("#token-id").value),signed=await auth("upgrade",{tokenId}),d=await call({action:"balance",...signed});showProgress(d.progress);}
async function upgradeNFT(){const tokenId=Number($("#token-id").value);if(!ownedTokenIds.includes(tokenId))throw Error("Select an NFT owned by this wallet.");$("#upgrade-nft").disabled=true;toast("Preparing Evolution transaction…");const signed=await auth("upgrade",{tokenId});const d=await call({action:"upgrade",...signed});showProgress({points:d.result?.pointsBalance??0,evolution_level:d.level});toast(`NFT #${tokenId} evolved to Level ${d.level}. Transaction: ${d.transactionHash}`);}
function render(){const f=$("#mission-filter").value,rows=missions.filter(m=>f==="all"||m.category===f);$("#mission-count").textContent=String(missions.length).padStart(2,"0");$("#mission-grid").innerHTML=rows.map((m,i)=>`<article class="mission-card live-mission"><div class="mission-number">${String(i+1).padStart(2,"0")}</div><p class="eyebrow">${m.category.toUpperCase()} / MANUAL REVIEW</p><h2>${escape(m.title)}</h2><p>${escape(m.description)}</p><div class="mission-bottom"><span>REWARD</span><b>${Number(m.reward_points||10)} POINTS</b></div><details class="mission-submit"><summary>SUBMIT MISSION PROOF</summary><textarea data-evidence placeholder="Public proof URL or describe your evidence…"></textarea><button class="gold submit-mission" data-id="${m.id}">SUBMIT PROOF</button></details></article>`).join("")||'<p class="mission-loading">No missions in this path yet.</p>';}
async function load(){try{const d=await call();missions=d.missions||[];render();$("#mission-status").textContent="LIVE · "+missions.length+" MISSIONS";}catch(e){$("#mission-grid").innerHTML='<p class="mission-loading">Mission service unavailable. Refresh to retry.</p>';toast(e.message);}}
$("#mission-connect").onclick=async()=>{try{account=await connectWallet();walletUI();await detectGenesisNFTs(account);toast("Wallet connected.");}catch(e){toast(e.message);}};
$("#token-id").onchange=()=>refreshProgress().catch(e=>toast(e.message));
$("#upgrade-nft").onclick=()=>upgradeNFT().catch(e=>{toast(e.message);refreshProgress().catch(()=>{});});
$("#mission-grid").addEventListener("click",async e=>{const b=e.target.closest(".submit-mission");if(!b)return;try{const tokenId=Number($("#token-id").value),evidence=b.closest("article").querySelector("textarea").value.trim();if(!ownedTokenIds.includes(tokenId))throw Error("No detected Genesis NFT found.");if(!evidence)throw Error("Add proof before submitting.");b.disabled=true;const payload={tokenId,missionId:b.dataset.id,evidenceUrl:/^https?:\/\//i.test(evidence)?evidence:null,evidence:{text:evidence}},signed=await auth("submit",payload),d=await call({action:"submit",...signed});toast(d.message||"Submission received.");b.textContent="SUBMITTED";}catch(e){toast(e.message);b.disabled=false;}});
$("#mission-filter").onchange=render;$("#refresh-missions").onclick=load;
async function pending(){if(account?.toLowerCase()!==OWNER)throw Error("Contract owner wallet required.");const signed=await auth("review",{listPending:true}),d=await call({action:"review",...signed});const groups=new Map();for(const x of d.pending||[]){const id=Number(x.token_id);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(x);}$("#review-queue").innerHTML=[...groups.entries()].sort((a,b)=>a[0]-b[0]).map(([tokenId,items])=>`<section class="review-group"><h3>NEXXORA GENESIS #${tokenId} <small>· ${items.length} PENDING</small></h3>${items.map(x=>`<article class="review-item" data-token-id="${tokenId}"><div><b>${escape(x.mission?.title||x.mission?.slug||x.mission_id)}</b><p>${escape(x.wallet_address)}</p><small>${escape(x.evidence?.text||x.evidence_url||"No evidence")} · Reward: ${Number(x.mission?.reward_points||10)} Points</small></div><div class="review-actions"><button data-status="verified" data-id="${x.id}">APPROVE</button><button data-status="rejected" data-id="${x.id}">REJECT</button></div></article>`).join("")}</section>`).join("")||'<p class="mission-loading">No pending submissions.</p>';}
$("#check-signer").onclick=async()=>{try{if(account?.toLowerCase()!==OWNER)throw Error("Connect the Contract Owner wallet first.");const b=$("#check-signer");b.disabled=true;$("#signer-status").textContent="Checking secure backend signer…";const signed=await auth("review",{verifySigner:true}),d=await call({action:"check_signer",...signed});$("#signer-status").textContent=d.message+" Wallet: "+shortenAddress(d.backendSigner);toast("Backend signer verified. No transaction sent.");}catch(e){$("#signer-status").textContent=e.message;toast(e.message);}finally{$("#check-signer").disabled=false;}};
$("#load-review").onclick=()=>pending().catch(e=>toast(e.message));
$("#review-queue").onclick=async e=>{const b=e.target.closest("[data-status]");if(!b)return;try{b.disabled=true;const payload={submissionId:b.dataset.id,status:b.dataset.status,note:""},signed=await auth("review",payload),d=await call({action:"review",...signed});toast(payload.status==="verified"?`Approved · +${d.pointsAwarded} Points · NFT #${d.tokenId} balance ${d.pointsBalance}`:"Submission rejected.");await pending();}catch(e){toast(e.message);b.disabled=false;}};
watchWallet(a=>{account=a;walletUI();if(a)detectGenesisNFTs(a);else{ownedTokenIds=[];$("#token-id").innerHTML='<option value="">Connect wallet to detect NFTs</option>';$("#token-id").disabled=true;showProgress(null);}});
window.addEventListener("nexora:wallet",e=>{account=e.detail?.account||null;walletUI();if(account)detectGenesisNFTs(account);});
if(window.ethereum?.request)window.ethereum.request({method:"eth_accounts"}).then(a=>{if(a?.[0]){account=a[0];walletUI();detectGenesisNFTs(account);}}).catch(()=>{});
$("#year").textContent=new Date().getFullYear();walletUI();showProgress(null);load();
