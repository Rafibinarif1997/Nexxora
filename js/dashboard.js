import { connectWallet, shortenAddress, watchWallet } from "./wallet.js";
const button=document.querySelector("#hub-connect");
const state=document.querySelector("#wallet-state");
const help=document.querySelector("#wallet-help");
const toast=document.querySelector("#toast");
let account=null;
let timer;
function notify(message){if(!toast)return;toast.textContent=message;toast.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove("show"),2600);}
function render(){state.textContent=account?shortenAddress(account).toUpperCase():"WALLET NOT CONNECTED";help.textContent=account?"Wallet connected. Genesis ownership has not yet been verified.":"Connect an EVM wallet to view your session address.";button.textContent=account?"COPY WALLET ADDRESS":"CONNECT WALLET";}
button.addEventListener("click",async()=>{if(account){try{await navigator.clipboard.writeText(account);notify("Wallet address copied.");}catch{notify(account);}return;}button.disabled=true;button.textContent="CONNECTING…";try{account=await connectWallet();render();notify("Wallet connected. No transaction requested.");}catch(error){notify(error?.message||"Wallet connection cancelled.");render();}finally{button.disabled=false;}});
watchWallet((next)=>{account=next;render();notify(account?"Wallet account changed.":"Wallet disconnected.");});
document.querySelector("#year").textContent=String(new Date().getFullYear());
render();
