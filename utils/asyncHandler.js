// Forward rejected promises from async route handlers to the error middleware.
// (Express 5 also does this natively; the wrapper keeps the intent explicit.)
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export default asyncHandler;
