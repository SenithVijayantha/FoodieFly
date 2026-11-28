import type { Request, Response, RequestHandler } from "express";

type InputRequest = Pick<Request, "file" | "user">;

// Bind the parser to its controller so their input types cannot drift apart.
export function validated<Input, Output>(
  parse: (body: unknown, req: InputRequest) => Input,
  controller: (input: Input, req: InputRequest, res: Response<Output>) => unknown,
): RequestHandler<Record<string, string>, Output, unknown> {
  return (req, res) => controller(parse(req.body, req), req, res);
}
