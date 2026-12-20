/** Single success envelope. Errors are produced only by the error middleware. */
export const sendSuccess = (res, statusCode, data, { message, meta } = {}) =>
  res.status(statusCode).json({ data, ...(meta && { meta }), ...(message && { message }) });

export const pageMeta = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});
