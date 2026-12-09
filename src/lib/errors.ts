/**
 * One plain-language line for a failed write. Never a stack trace: the wallet's
 * rejection has no message worth showing, and every other error keeps one line.
 */
export const describeError = (error: unknown, action: string) => {
  const err = error as { code?: number; shortMessage?: string; message?: string };
  const text = [err?.shortMessage, err?.message].filter(Boolean).join(" ");
  if (err?.code === 4001 || /user rejected|rejected the request|denied|declined|cancell?ed/i.test(text)) {
    return "Transaction cancelled.";
  }
  const reason = (err?.shortMessage || err?.message || String(error)).split("\n")[0].trim().slice(0, 180);
  return `${action} failed: ${reason || "unknown error"}`;
};
