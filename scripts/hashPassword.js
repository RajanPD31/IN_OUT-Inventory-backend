// Set ADMIN_PASSWORD_HASH in .env without the password touching shell history.
// Usage: npm run hash-password            (updates .env)
//        npm run hash-password -- --print (only prints the line)
import bcrypt from "bcrypt";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const SALT_ROUNDS = 12;
const MIN_LENGTH = 8;

const promptHidden = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    // Echo nothing while the password is typed.
    rl._writeToOutput = (text) => {
      if (text.includes(question)) rl.output.write(text);
    };

    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });

const password = await promptHidden("New admin password: ");
const confirmation = await promptHidden("Confirm password: ");

if (password !== confirmation) {
  console.error("Passwords do not match.");
  process.exit(1);
}

if (password.length < MIN_LENGTH) {
  console.error(`Password must be at least ${MIN_LENGTH} characters.`);
  process.exit(1);
}

if (Buffer.byteLength(password, "utf8") > 72) {
  console.error("Password must be at most 72 bytes (bcrypt limit).");
  process.exit(1);
}

const hash = await bcrypt.hash(password, SALT_ROUNDS);
// Single quotes keep the $ characters literal for dotenv and shells.
const line = `ADMIN_PASSWORD_HASH='${hash}'`;

// --print: show the line instead of editing .env (e.g. for a secrets manager).
if (process.argv.includes("--print")) {
  console.log(`\n${line}`);
  process.exit(0);
}

const envPath = fileURLToPath(new URL("../.env", import.meta.url));

if (!existsSync(envPath)) {
  console.error("No .env file found. Copy .env.example to .env first, or use --print.");
  process.exit(1);
}

const content = readFileSync(envPath, "utf8");
const pattern = /^ADMIN_PASSWORD_HASH=.*$/m;
const updated = pattern.test(content)
  ? content.replace(pattern, () => line)
  : `${content.replace(/\s*$/, "")}\n${line}\n`;

writeFileSync(envPath, updated);

console.log("\nADMIN_PASSWORD_HASH saved to .env.");
console.log("Restart the server; existing admin sessions are now invalid.");
