const { ApiError } = require('../lib/errors');

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message }));
    throw new ApiError(400, 'VALIDATION_ERROR', details[0].message, details);
  }
  // req.query est en lecture seule sous Express 5 : les données validées sont exposées à part.
  req.valid = { ...req.valid, [source]: result.data };
  next();
};

module.exports = validate;
