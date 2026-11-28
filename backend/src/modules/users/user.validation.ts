import { isRecord, stringField } from "../../common/validation.js";

export function credentials(body: unknown) {
  const fields = isRecord(body) ? body : {};
  return {
    email: stringField(fields.email, "Email is not valid"),
    password: stringField(fields.password, "Password is required"),
  };
}

export function registration(body: unknown) {
  return {
    ...credentials(body),
    name: stringField(isRecord(body) && body.name, "Name is required"),
  };
}
