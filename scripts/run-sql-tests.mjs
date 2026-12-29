import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

const [option, binDirectory, ...extra] = process.argv.slice(2);
if (option !== undefined && (option !== "--pg-bin" || !binDirectory || extra.length)) {
  console.error("Uso: npm run test:sql -- [--pg-bin <directorio de binarios de PostgreSQL>]");
  process.exit(1);
}

const loopback = "127.0.0.1";
const owner = "casebook_test";
const tempRoot = realpathSync(tmpdir());
const dir = mkdtempSync(join(tempRoot, "casebook-sql-"));
const data = join(dir, "data");
const log = join(dir, "postgres.log");
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^PG/i.test(name)));

function run(name, args, input) {
  const file = name + (process.platform === "win32" ? ".exe" : "");
  const command = binDirectory ? resolve(binDirectory, file) : file;
  const result = spawnSync(command, args, {
    env, input, windowsHide: true, stdio: [input ? "pipe" : "ignore", "inherit", "inherit"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(name + " terminó con código " + (result.status ?? result.signal));
}

async function localPort() {
  const server = createServer();
  return new Promise((resolvePort, reject) => {
    server.once("error", reject);
    server.listen(0, loopback, () => {
      const { port } = server.address();
      server.close((error) => error ? reject(error) : resolvePort(port));
    });
  });
}

let started = false;
let stopped = true;
try {
  const port = await localPort();
  run("initdb", ["-D", data, "--auth=trust", "--encoding=UTF8", "--locale=C", "-U", owner]);
  run("pg_ctl", ["-D", data, "-l", log, "-o", "-h " + loopback + " -p " + port, "-w", "start"]);
  started = true;
  stopped = false;
  const connection = ["-X", "-w", "-q", "-h", loopback, "-p", String(port), "-U", owner, "-v", "ON_ERROR_STOP=1"];
  const sql = (db, ...args) => run("psql", [...connection, "-d", db, ...args]);
  const admin = (...args) => sql("postgres", ...args);
  const aiDatabase = "casebook_ai_security_test";

  admin("-c", "create database lexdesk_search_test");
  sql("lexdesk_search_test", "-f", "scripts/test-global-search.sql");
  admin("-c", "create database " + aiDatabase);
  sql(aiDatabase, "-v", "fresh_install=1", "-f", "scripts/test-ai-security.sql");

  // El bootstrap de demo se prueba contra las migraciones ya instaladas y una cuenta ficticia de Auth.
  const demoUserId = "00000000-0000-4000-8000-000000000001";
  sql(aiDatabase, "-c", "insert into auth.users (id) values ('" + demoUserId + "')");
  const bootstrap = readFileSync("setup/demo-workspace.sql", "utf8").replace("<UUID_DE_AUTH>", demoUserId);
  run("psql", [...connection, "-d", aiDatabase, "-f", "-"], bootstrap + `
do $$
begin
  assert (
    select count(*) = 1 from public.memberships m
    join public.profiles p on p.user_id = m.user_id
    join public.organizations o on o.id = m.org_id
    where m.user_id = '${demoUserId}' and m.active and m.role = 'admin'
  );
end
$$;
`);
  console.log("Bootstrap de perfil y despacho en instancia vacía OK.");

  admin("-c", "alter database " + aiDatabase + " rename to casebook_fresh_fixture");
  admin("-c", "create database " + aiDatabase);
  sql(aiDatabase, "-f", "scripts/test-ai-security.sql");
  sql(aiDatabase, "-f", "scripts/test-functional-integrity.sql");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (started) {
    try {
      run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
      stopped = true;
    } catch (error) {
      console.error("No se pudo detener PostgreSQL en " + dir + ". " + error.message);
      process.exitCode = 1;
    }
  }
  if (stopped) {
    const target = realpathSync(dir);
    if (dirname(target) === tempRoot && basename(target).startsWith("casebook-sql-")) {
      rmSync(target, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}
