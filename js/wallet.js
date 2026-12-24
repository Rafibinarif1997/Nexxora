// EIP-1193 wallet connection. No transaction or network-switch requests are made here.
export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("No EVM wallet detected. Install MetaMask or another compatible wallet.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  const account = accounts?.[0];
  if (!account) throw new Error("Wallet did not return an account.");
  return account;
}

export function shortenAddress(address) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "Connect wallet";
}

export function watchWallet(onAccountsChanged) {
  if (!window.ethereum?.on) return;
  window.ethereum.on("accountsChanged", (accounts) => {
    onAccountsChanged(accounts?.[0] || null);
  });
  window.ethereum.on("chainChanged", () => {
    // Refresh the displayed connection state without assuming an unverified chain ID.
    window.dispatchEvent(new Event("nexora:chain-changed"));
  });
}
