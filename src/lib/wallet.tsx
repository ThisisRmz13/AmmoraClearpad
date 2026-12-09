import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { encodeFunctionData, erc20Abi, type Address } from "viem";
import { chain, publicClient, type Tx } from "./chain";

type Eip1193 = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };

type WalletState = {
  address?: Address;
  chainId?: number;
  available: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  send: (tx: Tx) => Promise<`0x${string}`>;
  /** Exact approval, only when the current allowance is short. */
  approve: (token: Address, spender: Address, amount: bigint) => Promise<`0x${string}` | undefined>;
};

const Ctx = createContext<WalletState>(null as unknown as WalletState);
const provider = () => (globalThis as { ethereum?: Eip1193 }).ethereum;

export const WalletProvider = ({ children }: { children: ReactNode }) => {
  const [address, setAddress] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const eth = provider();

  const connect = useCallback(async () => {
    if (!eth) throw new Error("No browser wallet found. Reads still work; install MetaMask or open in a wallet browser to sign.");
    const accounts = (await eth.request({ method: "eth_requestAccounts" })) as Address[];
    setAddress(accounts[0]);
    setChainId(Number(await eth.request({ method: "eth_chainId" })));
  }, [eth]);

  const disconnect = useCallback(() => {
    setAddress(undefined);
    setChainId(undefined);
  }, []);

  useEffect(() => {
    if (!eth) return;
    void (async () => {
      const accounts = (await eth.request({ method: "eth_accounts" }).catch(() => [])) as Address[];
      if (accounts[0]) setAddress(accounts[0]);
      setChainId(Number(await eth.request({ method: "eth_chainId" }).catch(() => 0)));
    })();
    const onAccounts = (...args: unknown[]) => {
      const accounts = args[0] as Address[];
      setAddress(accounts[0]);
    };
    const onChain = (...args: unknown[]) => setChainId(Number(args[0]));
    const target = eth as Eip1193 & { on?: (e: string, f: (...a: unknown[]) => void) => void };
    target.on?.("accountsChanged", onAccounts);
    target.on?.("chainChanged", onChain);
  }, [eth]);

  const ensureChain = useCallback(async () => {
    if (!eth) throw new Error("No browser wallet found");
    const hexId = `0x${chain.id.toString(16)}`;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexId }] });
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code !== 4902) throw error;
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: hexId,
          chainName: chain.name,
          nativeCurrency: chain.nativeCurrency,
          rpcUrls: chain.rpcUrls.default.http,
          blockExplorerUrls: [chain.blockExplorers!.default.url],
        }],
      });
    }
    setChainId(chain.id);
  }, [eth]);

  const send = useCallback(async (tx: Tx) => {
    if (!eth || !address) throw new Error("Connect a wallet first");
    await ensureChain();
    const hash = (await eth.request({
      method: "eth_sendTransaction",
      params: [{ from: address, to: tx.to, data: tx.data, value: tx.value ? `0x${tx.value.toString(16)}` : undefined }],
    })) as `0x${string}`;
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`Transaction reverted: ${hash}`);
    return hash;
  }, [address, ensureChain, eth]);

  const approve = useCallback(async (token: Address, spender: Address, amount: bigint) => {
    if (!address) throw new Error("Connect a wallet first");
    const allowance = (await publicClient.readContract({
      address: token, abi: erc20Abi, functionName: "allowance", args: [address, spender],
    })) as bigint;
    if (allowance >= amount) return undefined;
    return send({
      to: token,
      data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [spender, amount] }),
    });
  }, [address, send]);

  const value = useMemo(
    () => ({ address, chainId, available: !!eth, connect, disconnect, send, approve }),
    [address, chainId, connect, disconnect, send, approve, eth],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useWallet = () => useContext(Ctx);
