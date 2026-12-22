// Use the available rectangle inside the safe area. The WebView needs actual
// landscape bounds so CSS media queries and 3D canvas sizing agree with touch.
function gameFrame(width, height) {
  if (width >= height) return { width, height };
  const offset = (height - width) / 2;
  return {
    width: height, height: width,
    left: -offset, top: offset,
    transform: [{ rotate: '90deg' }],
  };
}

module.exports = { gameFrame };
