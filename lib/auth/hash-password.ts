/**
 * `npm run hash-password`: asks for the edit password twice, with nothing echoed, and prints the EDIT_PASSWORD_HASH
 * line. The password stays in this process's memory and is never written anywhere. Runs straight in Node, so only
 * builtin imports and erasable syntax.
 */
export {}; // a module, for top-level await
const { hashPassword }: typeof import("./password") = await import(new URL("./password.ts", import.meta.url).href);

/** Reads one line from the terminal in raw mode, so no character is echoed. */
function ask(prompt: string): Promise<string> {
  const { stdin, stderr } = process;
  stderr.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  let typed = "";
  return new Promise((resolve) => {
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\u0003" || char === "\u0004") process.exit(130); // Ctrl-C, Ctrl-D
        if (char === "\r" || char === "\n") {
          stdin.off("data", onData);
          stdin.setRawMode(false);
          stdin.pause();
          stderr.write("\n");
          return resolve(typed);
        }
        typed = char === "\u007f" || char === "\b" ? typed.slice(0, -1) : typed + char;
      }
    };
    stdin.on("data", onData);
  });
}

if (!process.stdin.isTTY) {
  console.error("Run this in a terminal: it reads the password with hidden input.");
  process.exit(1);
}
const password = await ask("Edit password: ");
if (password.length < 12) {
  console.error("Use at least 12 characters.");
  process.exit(1);
}
if ((await ask("Again: ")) !== password) {
  console.error("Those didn't match.");
  process.exit(1);
}
console.log(`EDIT_PASSWORD_HASH=${await hashPassword(password)}`);
