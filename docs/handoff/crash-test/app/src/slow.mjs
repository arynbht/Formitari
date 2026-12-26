// A long wait on purpose: it keeps a builder and a child process alive while the runner is killed.
const seconds = Number(process.argv[2] ?? 90);
console.log(`waiting ${seconds}s, pid ${process.pid}`);
await new Promise((r) => setTimeout(r, seconds * 1000));
console.log("done waiting");
