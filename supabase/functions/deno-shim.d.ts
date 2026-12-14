// Só para o `tsc` do projeto entender a Edge Function. O Deno tem esses tipos de verdade e ignora este arquivo.
declare namespace Deno {
  function serve(handler: (req: Request) => Response | Promise<Response>): unknown;
  const env: { get(key: string): string | undefined };
}
