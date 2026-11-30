import type { FastifyReply } from "fastify";

/** Erro de negócio com o status e o corpo que a rota devolve (compras, tributos diretos). */
export class DomainError extends Error {
  constructor(
    readonly status: number,
    readonly body: Record<string, unknown>,
  ) {
    super(String(body.error));
  }

  /** 400 com as mensagens pt-BR por campo. */
  static validation(fields: Record<string, string | undefined>): DomainError {
    return new DomainError(400, { error: "validation", fields });
  }
}

/** Violação de índice único do Postgres (23505), direto ou embrulhada pelo Drizzle em `cause`. */
export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return (e?.code ?? e?.cause?.code) === "23505";
}

export const NOT_FOUND = new DomainError(404, { error: "not_found" });

/** Devolve o erro de negócio na resposta; qualquer outro erro segue para o Fastify (500). */
export function sendDomainError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof DomainError) {
    return reply.code(err.status).send(err.body);
  }
  throw err;
}
