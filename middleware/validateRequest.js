import { ApiError } from "../utils/apiError.js";

// Convert Zod issues to the documented { field: message } shape, keeping the
// first message for each field.
export const formatZodErrors = (zodError) => {
  const errors = {};

  for (const issue of zodError.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        errors[[...issue.path, key].join(".")] ??= "Unknown field";
      }
      continue;
    }

    const field = issue.path.length ? issue.path.join(".") : "body";
    errors[field] ??= issue.message;
  }

  return errors;
};

/**
 * Validate req.body / req.query / req.params against Zod schemas.
 * Parsed, normalised values are exposed on req.validated; handlers must read
 * from there and never from the raw request.
 */
const validateRequest = (schemas) => (req, _res, next) => {
  const validated = {};
  let errors = {};

  for (const source of ["params", "query", "body"]) {
    const schema = schemas[source];
    if (!schema) continue;

    // express.json() leaves req.body undefined for non-JSON requests.
    const input = req[source] ?? {};
    const result = schema.safeParse(input);

    if (result.success) {
      validated[source] = result.data;
    } else {
      errors = { ...formatZodErrors(result.error), ...errors };
    }
  }

  if (Object.keys(errors).length > 0) {
    return next(new ApiError(400, "Validation failed", errors));
  }

  req.validated = validated;
  next();
};

export default validateRequest;
