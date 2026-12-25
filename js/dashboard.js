import { connectWallet, shortenAddress, watchWallet } from "./wallet.js";
import { CONFIG } from "./config.js";

const button=document.querySelector("#hub-connect");
const state=document.querySelector("#wallet-state");
const help=document.querySelector("#wallet-help");
const toast=document.querySelector("#toast");
const scanStatus=document.querySelector("#nft-scan-status");
const nftList=document.querySelector("#owned-nft-list");
const identityTitle=document.querySelector("#identity-title");
const identityCopy=document.querySelector("#identity-copy");
const identitySymbol=document.querySelector(".identity-symbol");
let account=null;
let timer;
let scanSequence=0;

function notify(message){if(!toast)return;toast.textContent=message;toast.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove("show"),2600);}
function render(){
  state.textContent=account?shortenAddress(account).toUpperCase():"WALLET NOT CONNECTED";
  help.textContent=account?"Wallet connected. Scanning Robinhood Chain for your Nixoora Genesis NFTs…":"Connect an EVM wallet to automatically discover your collection.";
  button.textContent=account?"COPY WALLET ADDRESS":"CONNECT WALLET";
}
function factionFor(id){return id<=111?"SOLARIS":id<=222?"UMBRA":"VORTEX";}
function padded(id){return String(id).padStart(3,"0");}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function imageFor(item,id){
  const metadata=item.metadata||{};
  return item.image_url||item.image||metadata.image||metadata.image_url||`https://rafibinarif1997.github.io/Nexxora/assets/nfts/${padded(id)}.svg`;
}
function renderNFTs(items){
  if(!items.length){
    nftList.innerHTML='<p class="nft-empty">NO Nixoora NFT FOUND<br><small>This wallet does not currently hold a Genesis NFT on Robinhood Chain.</small></p>';
    identityTitle.textContent="NO GENESIS NFT";
    identityCopy.textContent="No Nixoora Genesis token was found in this wallet.";
    return;
  }
  identityTitle.textContent=`${items.length} GENESIS NFT${items.length===1?"":"S"} FOUND`;
  identityCopy.textContent="Your Nixoora collection was detected on Robinhood Chain.";
  identitySymbol.innerHTML=`<img src="${escapeHtml(imageFor(items[0],Number(items[0].id||items[0].token_id)))}" alt="Your first Nixoora NFT">`;
  nftList.innerHTML=items.map(item=>{
    const id=Number(item.id||item.token_id);
    const metadata=item.metadata||{};
    const name=item.name||metadata.name||`Nixoora Genesis #${padded(id)}`;
    const img=imageFor(item,id);
    const level=(metadata.attributes||[]).find(a=>/level/i.test(a.trait_type||""))?.value||"Genesis";
    return `<article class="owned-nft"><a href="https://robinhoodchain.blockscout.com/token/${CONFIG.nft.contractAddress}/instance/${id}" target="_blank" rel="noopener"><img src="${escapeHtml(img)}" alt="${escapeHtml(name)}" loading="lazy"></a><div><b>#${padded(id)} · ${escapeHtml(name)}</b><span>${factionFor(id)} · ${escapeHtml(level)}</span><a class="nft-explorer-link" href="https://robinhoodchain.blockscout.com/token/${CONFIG.nft.contractAddress}/instance/${id}" target="_blank" rel="noopener">VIEW ON EXPLORER ↗</a></div></article>`;
  }).join("");
}
async function discoverNFTs(wallet,sequence){
  scanStatus.textContent="SCANNING ROBINHOOD CHAIN…";
  nftList.innerHTML='<p class="nft-empty">Searching your wallet for Nixoora Genesis NFTs…</p>';
  const base=`https://robinhoodchain.blockscout.com/api/v2/tokens/${CONFIG.nft.contractAddress}/instances`;
  let url=`${base}?holder_address_hash=${encodeURIComponent(wallet)}&items_count=100`;
  const found=[];
  try{
    for(let page=0;url&&page<10;page++){
      const response=await fetch(url,{headers:{accept:"application/json"}});
      if(!response.ok)throw new Error(`Explorer returned HTTP ${response.status}`);
      const data=await response.json();
      for(const item of data.items||[]){
        const id=Number(item.id||item.token_id);
        if(Number.isInteger(id)&&id>=1&&id<=CONFIG.nft.maxSupply)found.push({...item,id});
      }
      const cursor=data.next_page_params;
      url=cursor?`${base}?${new URLSearchParams({holder_address_hash:wallet,...Object.fromEntries(Object.entries(cursor).map(([k,v])=>[k,String(v)]))})}`:null;
    }
    if(sequence!==scanSequence||wallet.toLowerCase()!==account?.toLowerCase())return;
    found.sort((a,b)=>a.id-b.id);
    renderNFTs(found);
    scanStatus.textContent=found.length?`${found.length} NFT${found.length===1?"":"S"} FOUND`:"NO NFT FOUND";
  }catch(error){
    if(sequence!==scanSequence)return;
    scanStatus.textContent="SCAN FAILED";
    nftList.innerHTML=`<p class="nft-empty">Could not retrieve NFT holdings right now.<br><small>${escapeHtml(error.message)}. Please retry in a moment.</small></p>`;
  }
}
async function setAccount(next){
  account=next;
  scanSequence++;
  render();
  if(account){await discoverNFTs(account,scanSequence);}
  else{
    scanStatus.textContent="WAITING FOR WALLET";
    nftList.innerHTML='<p class="nft-empty">Connect your wallet to automatically find Nixoora Genesis NFTs.</p>';
    identityTitle.textContent="IDENTITY LOCKED";
    identityCopy.textContent="Your Genesis NFT ownership will appear here after on-chain verification.";
    identitySymbol.innerHTML='<img src="../../assets/nfts/001.svg" alt="Genesis identity artwork preview">';
  }
}
button.addEventListener("click",async()=>{
  if(account){try{await navigator.clipboard.writeText(account);notify("Wallet address copied.");}catch{notify(account);}return;}
  button.disabled=true;button.textContent="CONNECTING…";
  try{await setAccount(await connectWallet());notify("Wallet connected. NFT scan started.");}
  catch(error){notify(error?.message||"Wallet connection cancelled.");render();}
  finally{button.disabled=false;}
});
window.addEventListener("nexora:wallet",event=>{setAccount(event.detail?.account||null);});
watchWallet(next=>{setAccount(next);notify(next?"Wallet account changed. Scanning NFTs…":"Wallet disconnected.");});
if(window.ethereum?.request){
  window.ethereum.request({method:"eth_accounts"}).then(accounts=>{
    if(accounts?.[0]&&!account)setAccount(accounts[0]);
  }).catch(()=>{});
}
document.querySelector("#year").textContent=String(new Date().getFullYear());
render();
