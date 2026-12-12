#!/usr/bin/env node
// Hash the existing NIZAMY admin password for the Cloudflare D1 migration.
// Run on your own Mac:  node ~/Desktop/hash-admin-password.mjs
// Type your current admin password (input is hidden). The script prints
// only a PBKDF2 hash string. Paste that hash back to Ibamusunil; the
// password itself never leaves this machine.
//
// Format matches the API Worker verifyPassword():
//   pbkdf2$100000$<salt base64>$<hash base64>   (PBKDF2-HMAC-SHA256, 32 bytes)
// 100,000 iterations is the Cloudflare Workers WebCrypto ceiling.

import { pbkdf2Sync, randomBytes } from "node:crypto";
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin, output: process.stdout });
let muted = false;
const originalWrite = rl._writeToOutput.bind(rl);
rl._writeToOutput = (str) => {
  if (!muted) originalWrite(str);
};

rl.question("Password admin NIZAMY saat ini: ", (password) => {
  muted = false;
  rl.close();
  process.stdout.write("\n");
  if (!password) {
    console.error("Password kosong, tidak ada hash yang dibuat.");
    process.exit(1);
  }
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 100000, 32, "sha256");
  console.log(
    `pbkdf2$100000$${salt.toString("base64")}$${hash.toString("base64")}`
  );
});
muted = true;
