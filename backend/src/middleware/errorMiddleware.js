export function errorMiddleware(err, req, res, next) {
  console.error(err);
  const status = err.status || 500;
  // Database and library messages can reveal internals: only client errors keep their message.
  res.status(status).json({
    message: status < 500 && err.message ? err.message : 'Internal server error'
  });
}
