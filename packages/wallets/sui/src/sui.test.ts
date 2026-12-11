import { describe, expect, test } from "bun:test";
import { isTransaction, Transaction } from "@mysten/sui/transactions";
import type {
  Wallet as StandardWallet,
  WalletAccount,
} from "@mysten/wallet-standard";
import { FeatureName, SuiWallet } from "./sui";

const ACCOUNT = {
  address: `0x${"11".repeat(32)}`,
  chains: ["sui:mainnet"],
} as unknown as WalletAccount;

class RecordingStandardWallet {
  readonly name = "Recording Wallet";
  received: unknown[] = [];

  readonly features = {
    [FeatureName.STANDARD__CONNECT]: {
      connect: async () => ({ accounts: [ACCOUNT] }),
    },
    [FeatureName.SUI__SIGN_TRANSACTION]: {
      signTransaction: async ({ transaction }: { transaction: unknown }) => {
        this.received.push(transaction);
        return { bytes: "", signature: "" };
      },
    },
    [FeatureName.SUI__SIGN_AND_EXECUTE_TRANSACTION]: {
      signAndExecuteTransaction: async ({
        transaction,
      }: {
        transaction: unknown;
      }) => {
        this.received.push(transaction);
        return { digest: "digest", bytes: "", signature: "", effects: "" };
      },
    },
  };
}

async function connectedWallet() {
  const standardWallet = new RecordingStandardWallet();
  const wallet = new SuiWallet(standardWallet as unknown as StandardWallet);
  await wallet.connect();
  return { wallet, standardWallet };
}

function transaction() {
  const tx = new Transaction();
  tx.moveCall({ target: "0x2::clock::noop", arguments: [tx.pure.u64(1)] });
  return tx;
}

async function expectJsonOnly(received: unknown, tx: Transaction) {
  expect(isTransaction(received)).toBe(false);
  expect(await (received as Transaction).toJSON()).toBe(await tx.toJSON());
}

describe("SuiWallet", () => {
  test("signTransaction hands the wallet the transaction JSON, not the instance", async () => {
    const { wallet, standardWallet } = await connectedWallet();
    const tx = transaction();

    await wallet.signTransaction(tx);

    await expectJsonOnly(standardWallet.received[0], tx);
  });

  test("signAndSendTransaction hands the wallet the transaction JSON, not the instance", async () => {
    const { wallet, standardWallet } = await connectedWallet();
    const tx = transaction();

    await wallet.signAndSendTransaction({ transaction: tx });

    await expectJsonOnly(standardWallet.received[0], tx);
  });
});
