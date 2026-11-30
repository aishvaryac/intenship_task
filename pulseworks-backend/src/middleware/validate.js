// Zod request validation. Parsed (cleaned, defaulted, unknown-keys-rejected) data is exposed
// as req.valid.{body,query,params}; handlers must use that, never the raw req.* objects.
export const validate = (schemas) => (req, _res, next) => {
  try {
    req.valid = req.valid || {};
    for (const part of ["params", "query", "body"]) {
      if (schemas[part]) req.valid[part] = schemas[part].parse(req[part] ?? {});
    }
    next();
  } catch (err) {
    next(err); // ZodError -> errorHandler -> 400
  }
};
