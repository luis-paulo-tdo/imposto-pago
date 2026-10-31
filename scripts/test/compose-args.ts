import { resolve } from "node:path";

export const projectRoot = resolve(import.meta.dirname, "..", "..");

/** Argumentos de `docker compose` para um projeto isolado, apontando sempre para a raiz do repositório. */
export function composeArgs(envFile: string, projectName: string, args: string[]): string[] {
  return [
    "compose",
    "--project-directory",
    projectRoot,
    "-f",
    resolve(projectRoot, "docker-compose.yml"),
    "--env-file",
    envFile,
    "-p",
    projectName,
    ...args,
  ];
}
