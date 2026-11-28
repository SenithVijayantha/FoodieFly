import type { Request } from "express";
import validator from "validator";
import { AppError } from "../../common/app-error.js";
import { isRecord, stringField } from "../../common/validation.js";

export function foodInput(body: unknown, req: Pick<Request, "file">) {
  const fields = isRecord(body) ? body : {};
  const message = "Please provide all required fields";
  const { price } = fields;
  if (!req.file || !price || (typeof price !== "string" && typeof price !== "number")
    || !Number.isFinite(Number(price))) throw new AppError(400, message);
  return {
    name: stringField(fields.name, message),
    description: stringField(fields.description, message),
    category: stringField(fields.category, message),
    price: Number(price),
    image: req.file.filename,
  };
}

export function foodId(body: unknown) {
  const id = stringField(isRecord(body) && body.id, "Please provide an id");
  if (!validator.isMongoId(id)) throw new AppError(400, "Invalid food id");
  return id;
}
