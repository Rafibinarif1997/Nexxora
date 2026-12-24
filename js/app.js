import { connectWallet, shortenAddress, watchWallet } from "./wallet.js";

const nav = document.querySelector("#nav");
const menu = document.querySelector(".menu");
const connectButton = document.querySelector("#connect");
const toast = document.querySelector("#toast");
let connectedAccount = null;
let toastTimer;

function notify(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function renderWallet() {
  if (!connectButton) return;
  connectButton.textContent = shortenAddress(connectedAccount);
  connectButton.setAttribute("aria-label", connectedAccount ? `Connected wallet ${connectedAccount}` : "Connect wallet");
  connectButton.title = connectedAccount || "Connect wallet";
}

menu?.addEventListener("click", () => {
  nav?.classList.toggle("open");
  menu.setAttribute("aria-expanded", nav?.classList.contains("open") ? "true" : "false");
});

nav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => nav.classList.remove("open"));
});

document.querySelector("#year")?.replaceChildren(String(new Date().getFullYear()));

connectButton?.addEventListener("click", async () => {
  if (connectedAccount) {
    await navigator.clipboard?.writeText(connectedAccount).then(
      () => notify("Wallet address copied."),
      () => notify(connectedAccount)
    );
    return;
  }
  connectButton.disabled = true;
  connectButton.textContent = "Connecting…";
  try {
    connectedAccount = await connectWallet();
    renderWallet();
    window.dispatchEvent(new CustomEvent("nexora:wallet", { detail: { account: connectedAccount } }));
    notify("Wallet connected. No transactions have been requested.");
  } catch (error) {
    notify(error?.message || "Wallet connection was cancelled.");
    renderWallet();
  } finally {
    connectButton.disabled = false;
  }
});

watchWallet((account) => {
  connectedAccount = account;
  renderWallet();
  window.dispatchEvent(new CustomEvent("nexora:wallet", { detail: { account } }));
  notify(account ? "Wallet account changed." : "Wallet disconnected.");
});

renderWallet();
