import {connectWallet,shortenAddress,watchWallet} from "./wallet.js";
import {CONFIG} from "./config.js";
const API="https://sncucqxtjkyzwndjkujj.supabase.co/functions/v1/nexxora-missions";
const KEY="sb_publishable_T7dMpeBYqV5ajAGDBcIh3g_StKEc_A-";
const OWNER="0xe5cae2eaedd01f392c141d381a36ed1dbcfe1d8b";
const $=s=>document.querySelector(s);let account=null,missions=[],ownedTokenIds=[];let toastTimer;
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),3500);}
async function call(body){const r=await fetch(API,{method:body?"POST":"GET",headers:{apikey:KEY,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||"Mission service unavailable");return d;}
async function auth(intent,payload){const c=await call({action:"challenge",intent,wallet:account,payload});const signature=await window.ethereum.request({method:"personal_sign",params:[c.message,account]});return{message:c.message,signature,payload};}
async function executeEvolution(tokenId,currentLevel,targetLevel){
 if(!window.ethereum)throw Error("Connect the contract-owner wallet to execute evolution.");
 const chainId=await window.ethereum.request({method:"eth_chainId"});
 if(Number(BigInt(chainId))!==4663)throw Error("Switch your wallet to Robinhood Chain (Chain ID 4663) first.");
 const {createWalletClient,createPublicClient,custom,http,defineChain,parseAbi,getAddress}=await import("https://esm.sh/viem@2.21.54");
 const chain=defineChain({id:4663,name:"Robinhood Chain",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:{default:{http:["https://rpc.mainnet.chain.robinhood.com"]}}});
 const abi=parseAbi(["function setTokenLevel(uint256 tokenId,uint8 newLevel)"]);
 const walletClient=createWalletClient({account:getAddress(account),chain,transport:custom(window.ethereum)});
 const publicClient=createPublicClient({chain,transport:http("https://rpc.mainnet.chain.robinhood.com")});
 let lastHash="";
 for(let level=currentLevel+1;level<=targetLevel;level++){
  toast("Confirm Evolution Level "+level+" in your wallet…");
  const hash=await walletClient.writeContract({address:CONFIG.nft.contractAddress,abi,functionName:"setTokenLevel",args:[BigInt(tokenId),level]});
  toast("Level "+level+" transaction sent. Waiting for confirmation…");
  const receipt=await publicClient.waitForTransactionReceipt({hash});
  if(receipt.status!=="success")throw Error("Evolution Level "+level+" transaction reverted on-chain.");
  const payload={tokenId,newLevel:level,transactionHash:hash};
  const signed=await auth("review",payload);
  await call({action:"record_evolution",...signed});
  lastHash=hash;
 }
 return lastHash;
}
async function completeEvolution(result,tokenId){
 if(result.targetLevel&&result.currentLevel&&result.targetLevel>result.currentLevel){
  const hash=await executeEvolution(tokenId,result.currentLevel,result.targetLevel);
  toast("NFT evolved to Level "+result.targetLevel+" · "+hash.slice(0,10)+"…");
  return true;
 }
 toast("Mission verified. No new Evolution Level is due yet.");
 return false;
}
function escape(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function walletUI(){$("#mission-wallet-state").textContent=account?shortenAddress(account).toUpperCase():"WALLET NOT CONNECTED";$("#mission-wallet-help").textContent=account?"Wallet connected. Ownership is checked on Robinhood Chain.":"Connect the wallet that currently owns your Genesis NFT.";$("#mission-connect").textContent=account?"CHANGE WALLET":"CONNECT WALLET";$("#admin-panel").hidden=account?.toLowerCase()!==OWNER;}

async function detectGenesisNFTs(wallet){
 const select=$("#token-id");select.disabled=true;select.innerHTML='<option value="">Scanning Robinhood Chain…</option>';ownedTokenIds=[];
 try{
  const url=`https://robinhoodchain.blockscout.com/api/v2/tokens/${CONFIG.nft.contractAddress}/instances?holder_address_hash=${encodeURIComponent(wallet)}&items_count=100`;
  const response=await fetch(url,{headers:{accept:"application/json"},cache:"no-store"});if(!response.ok){const detail=(await response.text()).slice(0,180);throw Error(`Blockscout HTTP ${response.status}${detail?": "+detail:""}`);}
  const data=await response.json();if(!Array.isArray(data.items))throw Error("Unexpected Blockscout response format");ownedTokenIds=(data.items||[]).map(x=>Number(x.id||x.token_id)).filter(id=>Number.isInteger(id)&&id>=1&&id<=CONFIG.nft.maxSupply).sort((a,b)=>a-b);
  select.innerHTML=ownedTokenIds.length?ownedTokenIds.map(id=>`<option value="${id}">NEXXORA Genesis #${String(id).padStart(3,"0")}</option>`).join(""):'<option value="">NO NEXXORA NFT FOUND</option>';
  select.disabled=ownedTokenIds.length===0;
 }catch(e){select.innerHTML='<option value="">Could not detect NFTs — refresh</option>';toast("NFT scan failed: "+e.message);}
}
function render(){const f=$("#mission-filter").value;const rows=missions.filter(m=>f==="all"||m.category===f);$("#mission-count").textContent=String(missions.length).padStart(2,"0");$("#mission-grid").innerHTML=rows.map((m,i)=>`<article class="mission-card live-mission"><div class="mission-number">${String(i+1).padStart(2,"0")}</div><p class="eyebrow">${m.category.toUpperCase()} / MANUAL REVIEW</p><h2>${escape(m.title)}</h2><p>${escape(m.description)}</p><div class="mission-bottom"><span>SUBMIT FOR REVIEW</span><b>VERIFIED ONLY</b></div><details class="mission-submit"><summary>SUBMIT MISSION PROOF</summary><textarea data-evidence placeholder="Public proof URL or describe your evidence…"></textarea><button class="gold submit-mission" data-id="${m.id}">SUBMIT PROOF</button></details></article>`).join("")||'<p class="mission-loading">No missions in this path yet.</p>';}
async function load(){try{const d=await call();missions=d.missions||[];render();$("#mission-status").textContent="LIVE · "+missions.length+" MISSIONS";}catch(e){$("#mission-grid").innerHTML='<p class="mission-loading">Mission service unavailable. Refresh to retry.</p>';toast(e.message);}}
$("#mission-connect").onclick=async()=>{try{account=await connectWallet();walletUI();await detectGenesisNFTs(account);toast("Wallet connected. No transaction requested.");}catch(e){toast(e.message);}};
$("#mission-grid").addEventListener("click",async e=>{const b=e.target.closest(".submit-mission");if(!b)return;try{const tokenId=Number($("#token-id").value),evidence=b.closest("article").querySelector("textarea").value.trim();if(!ownedTokenIds.includes(tokenId))throw Error("No detected NEXXORA Genesis NFT found in this wallet.");if(!evidence)throw Error("Add proof before submitting.");b.disabled=true;const payload={tokenId,missionId:b.dataset.id,evidenceUrl:/^https?:\/\//i.test(evidence)?evidence:null,evidence:{text:evidence}};const signed=await auth("submit",payload);const d=await call({action:"submit",...signed});toast(d.message||"Submission received.");b.textContent="SUBMITTED";}catch(e){toast(e.message);b.disabled=false;}});
$("#mission-filter").onchange=render;$("#refresh-missions").onclick=load;
async function pending(){if(account?.toLowerCase()!==OWNER)throw Error("Contract owner wallet required.");const payload={listPending:true},signed=await auth("review",payload),d=await call({action:"review",...signed});$("#review-queue").innerHTML=(d.pending||[]).map(x=>`<article class="review-item" data-token-id="${x.token_id}"><div><b>${escape(x.wallet_address)} · NFT #${x.token_id}</b><p>Mission ${escape(x.mission?.title||x.mission?.slug||x.mission_id)}</p><small>${escape(x.evidence?.text||x.evidence_url||"No evidence")}</small></div><div class="review-actions"><button data-status="verified" data-id="${x.id}">VERIFY</button><button data-status="rejected" data-id="${x.id}">REJECT</button></div></article>`).join("")||'<p class="mission-loading">No pending submissions.</p>';}
$("#load-review").onclick=()=>pending().catch(e=>toast(e.message));
$("#review-queue").onclick=async e=>{const b=e.target.closest("[data-status]");if(!b)return;try{const payload={submissionId:b.dataset.id,status:b.dataset.status,note:""},signed=await auth("review",payload),d=await call({action:"review",...signed});if(payload.status==="verified"&&d.targetLevel>d.currentLevel){await completeEvolution(d,Number(b.closest(".review-item").dataset.tokenId));}else toast("Submission "+payload.status+".");await pending();}catch(e){toast(e.message);}};
$("#sync-evolution").onclick=async()=>{try{const tokenId=Number($("#sync-token-id").value);if(!Number.isInteger(tokenId)||tokenId<1||tokenId>333)throw Error("Enter a valid token ID.");const payload={tokenId},signed=await auth("review",payload),d=await call({action:"sync_evolution",...signed});if(d.targetLevel>d.currentLevel)await completeEvolution(d,tokenId);else toast(d.error||"No new Evolution Level due. Verified missions: "+d.verifiedMissions);}catch(e){toast(e.message);}};
watchWallet(a=>{account=a;walletUI();if(a)detectGenesisNFTs(a);else{$("#token-id").innerHTML='<option value="">Connect wallet to detect NFTs</option>';$("#token-id").disabled=true;ownedTokenIds=[];}});window.addEventListener("nexora:wallet",e=>{account=e.detail?.account||null;walletUI();if(account)detectGenesisNFTs(account);});if(window.ethereum?.request)window.ethereum.request({method:"eth_accounts"}).then(a=>{if(a?.[0]){account=a[0];walletUI();detectGenesisNFTs(account);}}).catch(()=>{});$("#year").textContent=new Date().getFullYear();walletUI();load();