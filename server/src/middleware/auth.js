const jwt = require('jsonwebtoken');
const config = require('../config');
const { ApiError } = require('../utils/errors');

/** Requires `Authorization: Bearer <token>`. Puts `req.user = { id }` on the request. */
function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(ApiError.unauthorized());
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: Number(payload.sub) };
    return next();
  } catch {
    return next(ApiError.unauthorized('Your session has expired. Please log in again.'));
  }
}

module.exports = { requireAuth };
