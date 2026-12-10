// Speed statistics of a response that started at `start` (ms).
export const responseStats = (response, start) => {
  const elapsed = Math.max((Date.now() - start) / 1000, 0.001);
  const charPerSec = (response.length / elapsed).toFixed(1);
  const message = `${response.length} chars (${charPerSec} / sec) | ${elapsed.toFixed(1)} sec`;
  return { elapsed, charPerSec, message };
};
